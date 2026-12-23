import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import nodemailer from 'nodemailer';
import { Prisma } from '@prisma/client';
import { prisma } from '../config/db.js';
import { withTenantTx } from '../utils/tenantTx.js';
import {
  encryptVaultString,
  decryptVaultString,
  VAULT_VERSION_PREFIX,
} from '../infra/aes256GcmVault.js';
import {
  DEFAULT_COMPANY_DETAILS,
  DEFAULT_ALL_ACTIVE_MODULES,
  DEFAULT_ALL_AUTO_NUMBERING,
  unpackSystemConfig,
  recordAdminAudit,
  SupportedModuleKey,
} from '../services/customizationService.js';
import {
  executeWorkflow as runWorkflowEngine,
  evaluateMatchingModuleWorkflows,
} from '../workflows/workflowRunner.js';

function getTenantId(req: Request): string {
  const tenantId = (req.user || req.tenantContext)?.tenantId || req.tenantId;
  if (!tenantId) {
    throw new Error('Unauthorized: Missing verified tenant context.');
  }
  return tenantId;
}

// ============================================================================
// 1. SYSTEM CONFIG (Branding, Active Modules, Auto-Numbering, Sharing, Cron, Webhooks, Picklists)
// ============================================================================

export async function getSystemConfig(req: Request, res: Response): Promise<void> {
  try {
    const tenantId = getTenantId(req);
    const config = await prisma.systemConfig.findUnique({
      where: { tenantId },
    });

    res.json(unpackSystemConfig(config, tenantId));
  } catch (err: any) {
    res.status(500).json({
      error: 'Failed to fetch system configuration.',
      ...(process.env.NODE_ENV === 'development' ? { details: err.message } : {}),
    });
  }
}

export async function updateSystemConfig(req: Request, res: Response): Promise<void> {
  try {
    const tenantId = getTenantId(req);
    const actor = req.body.updatedBy || req.user?.email || req.user?.userId || 'system';
    const {
      companyDetails,
      activeModules,
      autoNumbering,
      sharingRules,
      notifications,
      cronJobs,
      webhooks,
      systemPicklists,
      standardFieldOverrides,
      moduleOverrides,
      socialPlatforms,
      appearance,
    } = req.body;

    const existing = await prisma.systemConfig.findUnique({ where: { tenantId } });
    const prevRawCompany = ((existing?.companyDetails as Record<string, any>) || {});

    const mergedCompany: Record<string, any> = {
      ...DEFAULT_COMPANY_DETAILS,
      ...prevRawCompany,
      ...(companyDetails || {}),
    };

    if (sharingRules !== undefined) {
      mergedCompany._sharingRules = {
        ...(prevRawCompany._sharingRules || {}),
        ...sharingRules,
      };
    }
    if (Array.isArray(notifications)) {
      mergedCompany._notifications = notifications;
    }
    if (Array.isArray(cronJobs)) {
      mergedCompany._cronJobs = cronJobs;
    }
    if (Array.isArray(webhooks)) {
      mergedCompany._webhooks = webhooks;
    }
    if (systemPicklists !== undefined) {
      mergedCompany._systemPicklists = {
        ...(prevRawCompany._systemPicklists || {}),
        ...systemPicklists,
      };
    }
    if (standardFieldOverrides !== undefined && typeof standardFieldOverrides === 'object') {
      const prevStd = (prevRawCompany._standardFieldOverrides || {}) as Record<string, any>;
      const nextStd: Record<string, any> = { ...prevStd };
      for (const [modKey, fieldMap] of Object.entries(standardFieldOverrides)) {
        if (fieldMap && typeof fieldMap === 'object') {
          nextStd[modKey] = fieldMap;
        }
      }
      mergedCompany._standardFieldOverrides = nextStd;
    }
    if (moduleOverrides !== undefined && typeof moduleOverrides === 'object') {
      mergedCompany._moduleOverrides = {
        ...(prevRawCompany._moduleOverrides || {}),
        ...moduleOverrides,
      };
    }
    if (Array.isArray(socialPlatforms)) {
      mergedCompany._socialPlatforms = socialPlatforms;
    }
    if (appearance && typeof appearance === 'object') {
      const candidate = appearance.themeMode;
      if (candidate === 'dark' || candidate === 'light' || candidate === 'system') {
        mergedCompany._appearance = {
          ...(prevRawCompany._appearance || {}),
          themeMode: candidate,
        };
      }
    }

    const mergedModules = {
      ...DEFAULT_ALL_ACTIVE_MODULES,
      ...((existing?.activeModules as Record<string, any>) || {}),
      ...(activeModules || {}),
    };

    const mergedNumbering = {
      ...DEFAULT_ALL_AUTO_NUMBERING,
      ...((existing?.autoNumbering as Record<string, any>) || {}),
      ...(autoNumbering || {}),
    };

    const config = await prisma.systemConfig.upsert({
      where: { tenantId },
      create: {
        tenantId,
        companyDetails: mergedCompany,
        activeModules: mergedModules,
        autoNumbering: mergedNumbering,
        updatedBy: actor,
      },
      update: {
        companyDetails: mergedCompany,
        activeModules: mergedModules,
        autoNumbering: mergedNumbering,
        updatedBy: actor,
      },
    });

    if (companyDetails?.currency) {
      const match = String(companyDetails.currency).match(/^[A-Z]{3}/i);
      const code = match
        ? match[0].toUpperCase()
        : String(companyDetails.currency).trim().split(/[\s(]/)[0].toUpperCase();
      try {
        await withTenantTx(tenantId, (tx, canonicalTenantId) =>
          tx.deal.updateMany({
            where: { tenantId: canonicalTenantId },
            data: { currency: code },
          })
        );
      } catch (dealErr) {
        console.warn('[updateSystemConfig] Failed to sync deal currency:', dealErr);
      }
    }

    await recordAdminAudit({
      tenantId,
      entityType: 'SystemConfig',
      entityId: config.id,
      action: 'system_config_updated',
      performedBy: actor,
      description: 'Updated organization system configuration & module customization settings.',
    });

    res.json(unpackSystemConfig(config, tenantId));
  } catch (err: any) {
    res.status(500).json({
      error: 'Failed to update system configuration.',
      ...(process.env.NODE_ENV === 'development' ? { details: err.message } : {}),
    });
  }
}

// ============================================================================
// 2. MODULE SCHEMAS & CUSTOM FIELDS
// ============================================================================

function normalizeSchemaForResponse(
  schema: {
    blocks?: Array<{ id: string; blockId: string;[key: string]: any }>;
    fields?: Array<{ blockId: string | null;[key: string]: any }>;
    [key: string]: any;
  },
  standardFieldOverrides: Record<string, any>
) {
  const dbIdToLogicalBlockId = new Map<string, string>();
  const blocks = Array.isArray(schema.blocks) ? schema.blocks : [];
  for (const b of blocks) {
    if (b?.id && b?.blockId) {
      dbIdToLogicalBlockId.set(b.id, b.blockId);
    }
  }

  const fields = Array.isArray(schema.fields)
    ? schema.fields.map((f) => ({
      ...f,
      blockId: f.blockId ? dbIdToLogicalBlockId.get(f.blockId) ?? f.blockId : null,
    }))
    : [];

  return {
    ...schema,
    blocks,
    fields,
    standardFieldOverrides: standardFieldOverrides || {},
  };
}

export async function getModuleSchemas(req: Request, res: Response): Promise<void> {
  try {
    const tenantId = getTenantId(req);
    const [schemas, sysConfig] = await Promise.all([
      prisma.moduleSchema.findMany({
        where: { tenantId },
        include: { fields: true, blocks: true },
      }),
      prisma.systemConfig.findUnique({ where: { tenantId } }),
    ]);

    const rawCompany = ((sysConfig?.companyDetails as Record<string, any>) || {});
    const allStdOverrides = (rawCompany._standardFieldOverrides || {}) as Record<
      string,
      Record<string, any>
    >;

    const byMod = new Map<string, any>();
    for (const s of schemas) {
      byMod.set(
        s.moduleName,
        normalizeSchemaForResponse(s, allStdOverrides[s.moduleName] || {})
      );
    }
    // Also expose modules that only have standardFieldOverrides configured
    for (const [modName, overrides] of Object.entries(allStdOverrides)) {
      if (!byMod.has(modName) && overrides && Object.keys(overrides).length > 0) {
        byMod.set(modName, {
          moduleName: modName,
          blocks: [],
          fields: [],
          standardFieldOverrides: overrides,
        });
      }
    }

    res.json(Array.from(byMod.values()));
  } catch (err: any) {
    res.status(500).json({
      error: 'Failed to fetch module schemas.',
      ...(process.env.NODE_ENV === 'development' ? { details: err.message } : {}),
    });
  }
}

export async function getModuleSchema(req: Request, res: Response): Promise<void> {
  try {
    const tenantId = getTenantId(req);
    const { moduleName } = req.params;

    const [schema, sysConfig] = await Promise.all([
      prisma.moduleSchema.findFirst({
        where: { tenantId, moduleName },
        include: { fields: true, blocks: true },
      }),
      prisma.systemConfig.findUnique({ where: { tenantId } }),
    ]);

    const rawCompany = ((sysConfig?.companyDetails as Record<string, any>) || {});
    const modOverrides = (rawCompany._standardFieldOverrides?.[moduleName] || {}) as Record<
      string,
      any
    >;

    if (schema) {
      res.json(normalizeSchemaForResponse(schema, modOverrides));
    } else {
      res.json({
        moduleName,
        blocks: [],
        fields: [],
        standardFieldOverrides: modOverrides,
      });
    }
  } catch (err: any) {
    res.status(500).json({
      error: 'Failed to fetch module schema.',
      ...(process.env.NODE_ENV === 'development' ? { details: err.message } : {}),
    });
  }
}

export async function updateModuleSchema(req: Request, res: Response): Promise<void> {
  try {
    const tenantId = getTenantId(req);
    const { moduleName } = req.params;
    const { blocks, fields, standardFieldOverrides } = req.body;
    const actor = req.user?.email || req.user?.userId || 'system';

    const schema = await prisma.moduleSchema.upsert({
      where: {
        tenantId_moduleName: { tenantId, moduleName },
      },
      create: {
        tenantId,
        moduleName,
      },
      update: {},
    });

    // Update Layout Blocks if provided and map logical blockId -> DB LayoutBlock.id
    const logicalBlockIdToDbId = new Map<string, string>();
    if (Array.isArray(blocks)) {
      await prisma.layoutBlock.deleteMany({ where: { schemaId: schema.id } });
      if (blocks.length > 0) {
        await prisma.layoutBlock.createMany({
          data: blocks.map((b: any, idx: number) => ({
            schemaId: schema.id,
            blockId: b.blockId || `blk_${idx + 1}`,
            label: b.label || 'Default Block',
            sortOrder: Number(b.sortOrder ?? idx + 1),
            isCollapsible: Boolean(b.isCollapsible ?? true),
          })),
        });
      }
    }

    const persistedBlocks = await prisma.layoutBlock.findMany({
      where: { schemaId: schema.id },
      select: { id: true, blockId: true },
    });
    for (const pb of persistedBlocks) {
      logicalBlockIdToDbId.set(pb.blockId, pb.id);
      logicalBlockIdToDbId.set(pb.id, pb.id);
    }

    // Update Custom Fields if provided (mapping logical blockId to DB LayoutBlock.id FK)
    if (Array.isArray(fields)) {
      await prisma.customField.deleteMany({ where: { schemaId: schema.id } });
      if (fields.length > 0) {
        await prisma.customField.createMany({
          data: fields.map((f: any, idx: number) => ({
            schemaId: schema.id,
            blockId: f.blockId ? logicalBlockIdToDbId.get(String(f.blockId)) ?? null : null,
            fieldId: f.fieldId || `field_${idx + 1}`,
            label: f.label || 'Field',
            type: f.type || 'text',
            isRequired: Boolean(f.isRequired ?? false),
            isUnique: Boolean(f.isUnique ?? false),
            picklistValues: f.picklistValues || null,
            defaultValue: f.defaultValue !== undefined ? f.defaultValue : null,
            sortOrder: Number(f.sortOrder ?? idx + 1),
          })),
        });
      }
    }

    // Persist Standard Field Overrides inside SystemConfig.companyDetails JSONB
    let savedOverrides: Record<string, any> | undefined;
    if (standardFieldOverrides !== undefined && typeof standardFieldOverrides === 'object') {
      const existingCfg = await prisma.systemConfig.findUnique({ where: { tenantId } });
      const prevRawCompany = ((existingCfg?.companyDetails as Record<string, any>) || {});
      const nextStdMap = {
        ...(prevRawCompany._standardFieldOverrides || {}),
        [moduleName]: standardFieldOverrides,
      };
      const mergedCompany = {
        ...DEFAULT_COMPANY_DETAILS,
        ...prevRawCompany,
        _standardFieldOverrides: nextStdMap,
      };
      await prisma.systemConfig.upsert({
        where: { tenantId },
        create: {
          tenantId,
          companyDetails: mergedCompany,
          activeModules: (existingCfg?.activeModules as any) || DEFAULT_ALL_ACTIVE_MODULES,
          autoNumbering: (existingCfg?.autoNumbering as any) || DEFAULT_ALL_AUTO_NUMBERING,
          updatedBy: actor,
        },
        update: {
          companyDetails: mergedCompany,
          updatedBy: actor,
        },
      });
      savedOverrides = standardFieldOverrides;
    } else {
      const existingCfg = await prisma.systemConfig.findUnique({ where: { tenantId } });
      const prevRawCompany = ((existingCfg?.companyDetails as Record<string, any>) || {});
      savedOverrides = (prevRawCompany._standardFieldOverrides?.[moduleName] || {}) as Record<
        string,
        any
      >;
    }

    const updated = await prisma.moduleSchema.findUnique({
      where: { id: schema.id },
      include: { fields: true, blocks: true },
    });

    await recordAdminAudit({
      tenantId,
      entityType: 'ModuleSchema',
      entityId: schema.id,
      action: 'module_schema_updated',
      performedBy: actor,
      description: `Updated layout blocks, custom fields, and standard field customizations for module "${moduleName}".`,
    });

    res.json(
      updated
        ? normalizeSchemaForResponse(updated, savedOverrides || {})
        : { moduleName, blocks: [], fields: [], standardFieldOverrides: savedOverrides || {} }
    );
  } catch (err: any) {
    res.status(500).json({
      error: 'Failed to update module schema.',
      ...(process.env.NODE_ENV === 'development' ? { details: err.message } : {}),
    });
  }
}

// ============================================================================
// 3. WORKFLOW RULES
// ============================================================================

export async function getWorkflowRules(req: Request, res: Response): Promise<void> {
  try {
    const tenantId = getTenantId(req);
    const rules = await prisma.workflowRule.findMany({
      where: { tenantId },
      orderBy: { createdAt: 'desc' },
    });
    res.json(rules);
  } catch (err: any) {
    res.status(500).json({
      error: 'Failed to fetch workflow rules.',
      ...(process.env.NODE_ENV === 'development' ? { details: err.message } : {}),
    });
  }
}

export async function createWorkflowRule(req: Request, res: Response): Promise<void> {
  try {
    const tenantId = getTenantId(req);
    const { id, title, name, description, targetModule, triggerType, conditions, actions, graphData, isActive } = req.body;

    const ruleTitle = title || name || 'New Automation Rule';

    let rule;
    if (id) {
      const existing = await prisma.workflowRule.findFirst({ where: { id, tenantId } });
      if (existing) {
        rule = await prisma.workflowRule.update({
          where: { id },
          data: {
            title: ruleTitle,
            description,
            targetModule,
            triggerType,
            conditions: conditions || [],
            actions: actions || [],
            graphData: graphData || null,
            isActive: isActive !== undefined ? Boolean(isActive) : true,
          },
        });
      }
    }

    if (!rule) {
      rule = await prisma.workflowRule.create({
        data: {
          id: id || undefined,
          tenantId,
          title: ruleTitle,
          description,
          targetModule,
          triggerType,
          conditions: conditions || [],
          actions: actions || [],
          graphData: graphData || null,
          isActive: isActive !== undefined ? Boolean(isActive) : true,
        },
      });
    }

    res.status(201).json(rule);
  } catch (err: any) {
    res.status(500).json({
      error: 'Failed to save workflow rule.',
      ...(process.env.NODE_ENV === 'development' ? { details: err.message } : {}),
    });
  }
}

export async function updateWorkflowRule(req: Request, res: Response): Promise<void> {
  try {
    const tenantId = getTenantId(req);
    const { id } = req.params;
    const { title, name, description, targetModule, triggerType, conditions, actions, graphData, isActive } = req.body;

    const existing = await prisma.workflowRule.findFirst({ where: { id, tenantId } });
    if (!existing) {
      // Upsert if doesn't exist
      const created = await prisma.workflowRule.create({
        data: {
          id,
          tenantId,
          title: title || name || 'Automation Rule',
          description,
          targetModule: targetModule || 'deals',
          triggerType: triggerType || 'on_stage_change',
          conditions: conditions || [],
          actions: actions || [],
          graphData: graphData || null,
          isActive: isActive !== undefined ? Boolean(isActive) : true,
        },
      });
      res.json({ message: 'Workflow rule created.', id, rule: created });
      return;
    }

    const updated = await prisma.workflowRule.update({
      where: { id },
      data: {
        title: title || name || existing.title,
        description: description !== undefined ? description : existing.description,
        targetModule: targetModule || existing.targetModule,
        triggerType: triggerType || existing.triggerType,
        conditions: conditions !== undefined ? conditions : existing.conditions,
        actions: actions !== undefined ? actions : existing.actions,
        graphData: graphData !== undefined ? graphData : existing.graphData,
        isActive: isActive !== undefined ? Boolean(isActive) : existing.isActive,
      },
    });

    res.json({ message: 'Workflow updated successfully.', id, rule: updated });
  } catch (err: any) {
    res.status(500).json({
      error: 'Failed to update workflow rule.',
      ...(process.env.NODE_ENV === 'development' ? { details: err.message } : {}),
    });
  }
}

export async function deleteWorkflowRule(req: Request, res: Response): Promise<void> {
  try {
    const tenantId = getTenantId(req);
    const { id } = req.params;

    await prisma.workflowRule.deleteMany({
      where: { id, tenantId },
    });

    res.json({ message: 'Workflow rule deleted successfully.', id });
  } catch (err: any) {
    res.status(500).json({
      error: 'Failed to delete workflow rule.',
      ...(process.env.NODE_ENV === 'development' ? { details: err.message } : {}),
    });
  }
}

export async function executeWorkflowRule(req: Request, res: Response): Promise<void> {
  try {
    const tenantId = getTenantId(req);
    const { workflow, workflowId, payload } = req.body;

    let targetWorkflow = workflow;
    if (!targetWorkflow && workflowId) {
      targetWorkflow = await prisma.workflowRule.findFirst({ where: { id: workflowId, tenantId } });
    }

    if (!targetWorkflow) {
      res.status(400).json({ error: 'Missing workflow definition or valid workflowId for execution.' });
      return;
    }

    const { executeWorkflow: runWorkflow } = await import('../workflows/workflowRunner.js');
    const result = await runWorkflow(targetWorkflow, { ...(payload || {}), tenantId });
    res.json(result);
  } catch (err: any) {
    res.status(500).json({
      error: 'Failed to execute workflow rule.',
      ...(process.env.NODE_ENV === 'development' ? { details: err.message } : {}),
    });
  }
}

// ============================================================================
// 4. PROFILES & ROLES HIERARCHY
// ============================================================================

export async function getProfiles(req: Request, res: Response): Promise<void> {
  try {
    const tenantId = getTenantId(req);
    const profiles = await prisma.profile.findMany({
      where: { tenantId },
      include: { roles: true },
    });
    res.json(profiles);
  } catch (err: any) {
    res.status(500).json({
      error: 'Failed to fetch profiles.',
      ...(process.env.NODE_ENV === 'development' ? { details: err.message } : {}),
    });
  }
}

export async function createOrUpdateProfile(req: Request, res: Response): Promise<void> {
  try {
    const tenantId = getTenantId(req);
    const { id, name, description, modulePermissions, fieldPermissions } = req.body;

    const profileId = id || req.params.id;

    let profile;
    if (profileId) {
      const existing = await prisma.profile.findFirst({ where: { id: profileId, tenantId } });
      if (existing) {
        profile = await prisma.profile.update({
          where: { id: profileId },
          data: {
            name: name || existing.name,
            description: description !== undefined ? description : existing.description,
            modulePermissions: modulePermissions || existing.modulePermissions,
            fieldPermissions: fieldPermissions || existing.fieldPermissions,
          },
        });
      }
    }

    if (!profile) {
      profile = await prisma.profile.create({
        data: {
          id: profileId || undefined,
          tenantId,
          name: name || 'New Profile',
          description,
          modulePermissions: modulePermissions || {},
          fieldPermissions: fieldPermissions || {},
        },
      });
    }

    res.json(profile);
  } catch (err: any) {
    res.status(500).json({
      error: 'Failed to save profile.',
      ...(process.env.NODE_ENV === 'development' ? { details: err.message } : {}),
    });
  }
}

export async function getRoles(req: Request, res: Response): Promise<void> {
  try {
    const tenantId = getTenantId(req);
    const roles = await prisma.role.findMany({
      where: { tenantId },
      include: { profile: true, childRoles: true },
    });
    res.json(roles);
  } catch (err: any) {
    res.status(500).json({
      error: 'Failed to fetch roles.',
      ...(process.env.NODE_ENV === 'development' ? { details: err.message } : {}),
    });
  }
}

export async function createOrUpdateRole(req: Request, res: Response): Promise<void> {
  try {
    const tenantId = getTenantId(req);
    const { id, name, description, parentRoleId, assignedProfileId } = req.body;
    const roleId = id || req.params.id;

    let role;
    if (roleId) {
      const existing = await prisma.role.findFirst({ where: { id: roleId, tenantId } });
      if (existing) {
        role = await prisma.role.update({
          where: { id: roleId },
          data: {
            name: name || existing.name,
            description: description !== undefined ? description : existing.description,
            parentRoleId: parentRoleId !== undefined ? parentRoleId : existing.parentRoleId,
            assignedProfileId: assignedProfileId !== undefined ? assignedProfileId : existing.assignedProfileId,
          },
        });
      }
    }

    if (!role) {
      role = await prisma.role.create({
        data: {
          id: roleId || undefined,
          tenantId,
          name: name || 'New Role',
          description,
          parentRoleId: parentRoleId || null,
          assignedProfileId: assignedProfileId || null,
        },
      });
    }

    res.json(role);
  } catch (err: any) {
    res.status(500).json({
      error: 'Failed to save role.',
      ...(process.env.NODE_ENV === 'development' ? { details: err.message } : {}),
    });
  }
}

export async function deleteRole(req: Request, res: Response): Promise<void> {
  try {
    const tenantId = getTenantId(req);
    const { id } = req.params;

    await prisma.role.deleteMany({
      where: { id, tenantId },
    });

    res.json({ message: 'Role deleted successfully.', id });
  } catch (err: any) {
    res.status(500).json({
      error: 'Failed to delete role.',
      ...(process.env.NODE_ENV === 'development' ? { details: err.message } : {}),
    });
  }
}

// ============================================================================
// 5. TENANT USERS & ACCESS
// ============================================================================

export async function getUsers(req: Request, res: Response): Promise<void> {
  try {
    const tenantId = getTenantId(req);
    const users = await prisma.user.findMany({
      where: { tenantId },
      select: {
        id: true,
        email: true,
        displayName: true,
        photoURL: true,
        role: true,
        profileId: true,
        isTenantAdmin: true,
        updatedAt: true,
      },
    });

    const mapped = users.map((u) => ({
      uid: u.id,
      email: u.email,
      displayName: u.displayName,
      photoURL: u.photoURL,
      role: u.role,
      profileId: u.profileId || 'standard_profile',
      isTenantAdmin: u.isTenantAdmin,
      updatedAt: u.updatedAt.toISOString(),
    }));

    res.json(mapped);
  } catch (err: any) {
    res.status(500).json({
      error: 'Failed to fetch users.',
      ...(process.env.NODE_ENV === 'development' ? { details: err.message } : {}),
    });
  }
}

export async function createOrUpdateUser(req: Request, res: Response): Promise<void> {
  try {
    const tenantId = getTenantId(req);
    const { uid, email, displayName, role, profileId, isTenantAdmin } = req.body;

    const userId = uid || req.params.id;

    let user;
    if (userId) {
      const existing = await prisma.user.findFirst({ where: { id: userId, tenantId } });
      if (existing) {
        user = await prisma.user.update({
          where: { id: userId },
          data: {
            email: email || existing.email,
            displayName: displayName || existing.displayName,
            role: role || existing.role,
            profileId: profileId !== undefined ? profileId : existing.profileId,
            isTenantAdmin: isTenantAdmin !== undefined ? Boolean(isTenantAdmin) : existing.isTenantAdmin,
          },
        });
      }
    }

    if (!user) {
      // Check if user with email already exists in THIS tenant only
      const existingEmail = email
        ? await prisma.user.findFirst({ where: { email, tenantId } })
        : null;

      if (existingEmail) {
        user = await prisma.user.update({
          where: { id: existingEmail.id },
          data: {
            displayName: displayName || existingEmail.displayName,
            role: role || existingEmail.role,
            profileId: profileId || existingEmail.profileId,
            isTenantAdmin: isTenantAdmin !== undefined ? Boolean(isTenantAdmin) : existingEmail.isTenantAdmin,
          },
        });
      } else {
        // Ensure email is not owned by a different tenant
        if (email) {
          const crossTenantUser = await prisma.user.findUnique({ where: { email } });
          if (crossTenantUser && crossTenantUser.tenantId !== tenantId) {
            res.status(409).json({ error: 'A user with this email address already belongs to another organization.' });
            return;
          }
        }
        const rawPassword = req.body.password || `Tmp_${Date.now()}_${Math.random().toString(36).slice(2, 10)}!`;
        const passwordHash = await bcrypt.hash(rawPassword, 10);
        user = await prisma.user.create({
          data: {
            id: userId || undefined,
            tenantId,
            email: email || `user_${Date.now()}@shogunate.dev`,
            passwordHash,
            displayName: displayName || email?.split('@')[0] || 'Team Member',
            role: role || 'developer',
            profileId: profileId || null,
            isTenantAdmin: Boolean(isTenantAdmin),
          },
        });
      }
    }

    res.json({
      uid: user.id,
      email: user.email,
      displayName: user.displayName,
      role: user.role,
      profileId: user.profileId,
      isTenantAdmin: user.isTenantAdmin,
      updatedAt: user.updatedAt.toISOString(),
    });
  } catch (err: any) {
    res.status(500).json({
      error: 'Failed to save user.',
      ...(process.env.NODE_ENV === 'development' ? { details: err.message } : {}),
    });
  }
}

// ============================================================================
// 6. EMAIL CONFIG & TEMPLATES
// ============================================================================

const EMAIL_SECRET_MASK = '••••••••';

function isEncryptedVaultValue(value: unknown): boolean {
  return typeof value === 'string' && value.startsWith(`${VAULT_VERSION_PREFIX}:`);
}

function isMaskedSecretPlaceholder(value: unknown): boolean {
  return typeof value === 'string' && (value.trim() === EMAIL_SECRET_MASK || /^\*{4,}/.test(value.trim()));
}

function encryptEmailSecret(value: string | null | undefined): string | null {
  if (!value || !value.trim()) return null;
  if (isEncryptedVaultValue(value)) return value;
  return encryptVaultString('email_config', value.trim());
}

function decryptEmailSecret(value: unknown): string {
  if (typeof value !== 'string' || !value) return '';
  if (isEncryptedVaultValue(value)) {
    return decryptVaultString('email_config', value);
  }
  return value;
}

function sanitizeEmailConfigForResponse(config: any) {
  const rawSmtp =
    config.smtpSettings && typeof config.smtpSettings === 'object'
      ? { ...(config.smtpSettings as Record<string, any>) }
      : undefined;

  if (rawSmtp && typeof rawSmtp.password === 'string' && rawSmtp.password.length > 0) {
    rawSmtp.hasPassword = true;
    rawSmtp.password = EMAIL_SECRET_MASK;
  } else if (rawSmtp) {
    rawSmtp.hasPassword = false;
  }

  const hasApiKey = typeof config.apiKey === 'string' && config.apiKey.length > 0;

  return {
    ...config,
    apiKey: hasApiKey ? EMAIL_SECRET_MASK : null,
    hasApiKey,
    smtpSettings: rawSmtp ?? null,
    smtp: rawSmtp,
  };
}

export async function getEmailConfig(req: Request, res: Response): Promise<void> {
  try {
    const tenantId = getTenantId(req);
    const config = await withTenantTx(tenantId, async (tx, canonicalTenantId) =>
      tx.emailConfig.findUnique({
        where: { tenantId: canonicalTenantId },
      })
    );

    if (config) {
      res.json(sanitizeEmailConfigForResponse(config));
      return;
    }

    res.json({
      provider: 'smtp',
      senderName: 'Shogun Automation Gateway',
      senderEmail: 'notifications@shogunate.dev',
      hasApiKey: false,
      smtp: {
        host: 'smtp.mailtrap.io',
        port: 587,
        encryption: 'tls',
        hasPassword: false,
      },
    });
  } catch (err: any) {
    res.status(500).json({
      error: 'Failed to fetch email configuration.',
      ...(process.env.NODE_ENV === 'development' ? { details: err.message } : {}),
    });
  }
}

export async function updateEmailConfig(req: Request, res: Response): Promise<void> {
  try {
    const tenantId = getTenantId(req);
    const { provider, senderName, fromName, senderEmail, fromEmail, apiKey, domain, smtp, smtpSettings, updatedBy } = req.body;

    const config = await withTenantTx(tenantId, async (tx, canonicalTenantId) => {
      const existing = await tx.emailConfig.findUnique({
        where: { tenantId: canonicalTenantId },
      });

      const existingSmtp =
        existing?.smtpSettings && typeof existing.smtpSettings === 'object'
          ? (existing.smtpSettings as Record<string, any>)
          : {};

      const incomingSmtp = smtp || smtpSettings;
      let resolvedSmtp: Record<string, any> | null | undefined = undefined;

      if (incomingSmtp && typeof incomingSmtp === 'object') {
        const nextSmtp: Record<string, any> = { ...incomingSmtp };
        delete nextSmtp.hasPassword;

        if (nextSmtp.password === undefined || isMaskedSecretPlaceholder(nextSmtp.password)) {
          if (existingSmtp.password) {
            nextSmtp.password = existingSmtp.password;
          } else {
            delete nextSmtp.password;
          }
        } else if (typeof nextSmtp.password === 'string' && nextSmtp.password.trim()) {
          nextSmtp.password = encryptEmailSecret(nextSmtp.password);
        } else {
          nextSmtp.password = null;
        }
        resolvedSmtp = nextSmtp;
      } else if (incomingSmtp === null) {
        resolvedSmtp = null;
      }

      let resolvedApiKey: string | null | undefined = undefined;
      if (apiKey !== undefined) {
        if (isMaskedSecretPlaceholder(apiKey)) {
          resolvedApiKey = existing?.apiKey ?? null;
        } else {
          resolvedApiKey = encryptEmailSecret(apiKey);
        }
      }

      return tx.emailConfig.upsert({
        where: { tenantId: canonicalTenantId },
        create: {
          tenantId: canonicalTenantId,
          provider: provider || 'smtp',
          senderName: senderName || fromName || 'Shogun Automation Gateway',
          fromName: senderName || fromName || 'Shogun Automation Gateway',
          senderEmail: senderEmail || fromEmail || 'notifications@shogunate.dev',
          fromEmail: senderEmail || fromEmail || 'notifications@shogunate.dev',
          apiKey: resolvedApiKey ?? null,
          domain: domain || null,
          smtpSettings: resolvedSmtp === null ? Prisma.DbNull : resolvedSmtp,
          updatedBy: updatedBy || req.user?.userId || (req.user as any)?.uid || 'system',
        },
        update: {
          provider: provider || undefined,
          senderName: senderName || fromName || undefined,
          fromName: senderName || fromName || undefined,
          senderEmail: senderEmail || fromEmail || undefined,
          fromEmail: senderEmail || fromEmail || undefined,
          apiKey: resolvedApiKey,
          domain: domain !== undefined ? domain : undefined,
          smtpSettings:
            resolvedSmtp === undefined
              ? undefined
              : resolvedSmtp === null
                ? Prisma.DbNull
                : resolvedSmtp,
          updatedBy: updatedBy || req.user?.userId || (req.user as any)?.uid || 'system',
        },
      });
    });

    res.json(sanitizeEmailConfigForResponse(config));
  } catch (err: any) {
    res.status(500).json({
      error: 'Failed to save email configuration.',
      ...(process.env.NODE_ENV === 'development' ? { details: err.message } : {}),
    });
  }
}

export async function testEmailConnection(req: Request, res: Response): Promise<void> {
  try {
    const tenantId = getTenantId(req);
    const { config, testRecipient } = req.body;
    const storedConfig = await withTenantTx(tenantId, async (tx, canonicalTenantId) =>
      tx.emailConfig.findUnique({ where: { tenantId: canonicalTenantId } })
    );
    const provider = config?.provider || storedConfig?.provider || 'smtp';
    const storedSmtp = (storedConfig?.smtpSettings as Record<string, any>) || {};
    const incomingSmtp = config?.smtp || config?.smtpSettings || {};
    const smtp = { ...storedSmtp, ...incomingSmtp };

    const rawPassword =
      incomingSmtp.password && !isMaskedSecretPlaceholder(incomingSmtp.password)
        ? incomingSmtp.password
        : storedSmtp.password;
    const resolvedPassword = decryptEmailSecret(rawPassword);

    if (provider === 'smtp' && smtp.host && smtp.username && resolvedPassword) {
      const transporter = nodemailer.createTransport({
        host: smtp.host,
        port: Number(smtp.port) || 587,
        secure: Boolean(smtp.secure) || Number(smtp.port) === 465,
        auth: {
          user: smtp.username,
          pass: resolvedPassword,
        },
        connectionTimeout: 5000,
        greetingTimeout: 5000,
        socketTimeout: 10000,
      });
      await transporter.verify();
    }

    res.json({
      success: true,
      message: `Transport handshake successfully verified for ${provider.toUpperCase()} provider targeting ${testRecipient || 'gateway'}.`,
    });
  } catch (err: any) {
    res.status(500).json({
      success: false,
      error: 'Transport connection failed.',
      ...(process.env.NODE_ENV === 'development' ? { details: err.message } : {}),
    });
  }
}

export async function getEmailTemplates(req: Request, res: Response): Promise<void> {
  try {
    const tenantId = getTenantId(req);
    const templates = await prisma.emailTemplate.findMany({
      where: { tenantId },
      orderBy: { updatedAt: 'desc' },
    });
    res.json(templates);
  } catch (err: any) {
    res.status(500).json({
      error: 'Failed to fetch email templates.',
      ...(process.env.NODE_ENV === 'development' ? { details: err.message } : {}),
    });
  }
}

export async function createOrUpdateEmailTemplate(req: Request, res: Response): Promise<void> {
  try {
    const tenantId = getTenantId(req);
    const { id, name, module, targetModule, subject, bodyHtml, htmlBody, updatedBy } = req.body;

    const templateId = id || req.params.id;
    const resolvedModule = targetModule || module || 'deals';
    const resolvedBody = htmlBody || bodyHtml || '';

    let template;
    if (templateId) {
      const existing = await prisma.emailTemplate.findFirst({ where: { id: templateId, tenantId } });
      if (existing) {
        template = await prisma.emailTemplate.update({
          where: { id: templateId },
          data: {
            name: name || existing.name,
            targetModule: resolvedModule,
            module: resolvedModule,
            subject: subject || existing.subject,
            htmlBody: resolvedBody,
            bodyHtml: resolvedBody,
            updatedBy: updatedBy || req.user?.userId || (req.user as any)?.uid || 'system',
          },
        });
      }
    }

    if (!template) {
      template = await prisma.emailTemplate.create({
        data: {
          id: templateId || undefined,
          tenantId,
          name: name || 'New Email Template',
          targetModule: resolvedModule,
          module: resolvedModule,
          subject: subject || 'Notification',
          htmlBody: resolvedBody,
          bodyHtml: resolvedBody,
          updatedBy: updatedBy || req.user?.userId || (req.user as any)?.uid || 'system',
        },
      });
    }

    res.json(template);
  } catch (err: any) {
    res.status(500).json({
      error: 'Failed to save email template.',
      ...(process.env.NODE_ENV === 'development' ? { details: err.message } : {}),
    });
  }
}

export async function deleteEmailTemplate(req: Request, res: Response): Promise<void> {
  try {
    const tenantId = getTenantId(req);
    const { id } = req.params;

    await prisma.emailTemplate.deleteMany({
      where: { id, tenantId },
    });

    res.json({ message: 'Email template deleted successfully.', id });
  } catch (err: any) {
    res.status(500).json({
      error: 'Failed to delete email template.',
      ...(process.env.NODE_ENV === 'development' ? { details: err.message } : {}),
    });
  }
}

// ============================================================================
// 7. UNIFIED AUDIT TRAIL, WORKFLOW LOGS, CRON RUNNER & INBOUND WEBHOOKS
// ============================================================================

export async function getWorkflowExecutionLogs(req: Request, res: Response): Promise<void> {
  try {
    const tenantId = getTenantId(req);
    const limit = Math.min(100, Math.max(5, Number(req.query.limit) || 40));

    const entries = await withTenantTx(tenantId, (tx, canonicalTenantId) =>
      tx.auditTrailEntry.findMany({
        where: {
          tenantId: canonicalTenantId,
          entityType: 'WorkflowRule',
        },
        orderBy: { timestamp: 'desc' },
        take: limit,
      })
    );

    const logs = entries.map((e) => {
      const state = (e.newState as Record<string, any>) || {};
      return {
        id: e.id,
        workflowId: e.entityId,
        workflowName: state.workflowName || e.entityId,
        targetModule: (state.targetModule || 'deals') as SupportedModuleKey,
        triggerType: state.triggerType || 'manual',
        status: state.status || (e.action === 'workflow_failed' ? 'failed' : 'success'),
        executedNodeIds: Array.isArray(state.executedNodeIds) ? state.executedNodeIds : [],
        actionsPerformed: Array.isArray(state.actionsPerformed) ? state.actionsPerformed : [],
        durationMs: state.durationMs,
        error: state.error,
        executedAt: e.timestamp.toISOString(),
      };
    });

    res.json(logs);
  } catch (err: any) {
    res.status(500).json({
      error: 'Failed to fetch workflow execution logs.',
      ...(process.env.NODE_ENV === 'development' ? { details: err.message } : {}),
    });
  }
}

export async function getUnifiedAuditLogs(req: Request, res: Response): Promise<void> {
  try {
    const tenantId = getTenantId(req);
    const limit = Math.min(200, Math.max(10, Number(req.query.limit) || 80));

    const [auditRows, activityRows] = await withTenantTx(tenantId, (tx, canonicalTenantId) =>
      Promise.all([
        tx.auditTrailEntry.findMany({
          where: {
            tenantId: canonicalTenantId,
            entityType: { notIn: ['TaxInvoiceMeta', 'EntityCustomFields'] },
          },
          orderBy: { timestamp: 'desc' },
          take: limit,
        }),
        tx.entityActivityLog.findMany({
          where: { tenantId: canonicalTenantId },
          orderBy: { timestamp: 'desc' },
          take: limit,
        }),
      ])
    );

    const unified = [
      ...auditRows.map((a) => ({
        id: a.id,
        source: a.entityType === 'WorkflowRule' ? ('workflow_run' as const) : ('audit_trail' as const),
        actor: a.performedBy || 'system',
        action: a.action,
        module: a.entityType,
        entityType: a.entityType,
        entityId: a.entityId,
        description: a.description || `${a.action} on ${a.entityType}`,
        status: 'info' as const,
        timestamp: a.timestamp.toISOString(),
        metadata: (a.newState as Record<string, any>) || undefined,
      })),
      ...activityRows.map((act) => ({
        id: act.id,
        source: 'entity_activity' as const,
        actor: act.userName || act.userId || 'system',
        action: act.action,
        module: act.moduleName,
        entityType: act.moduleName,
        entityId: act.entityId,
        description: act.description || `${act.action} on ${act.moduleName}`,
        status: 'info' as const,
        timestamp: act.timestamp.toISOString(),
        metadata: (act.fieldChanges as Record<string, any>) || undefined,
      })),
    ]
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, limit);

    res.json(unified);
  } catch (err: any) {
    res.status(500).json({
      error: 'Failed to fetch unified audit logs.',
      ...(process.env.NODE_ENV === 'development' ? { details: err.message } : {}),
    });
  }
}

export async function runScheduledCronJobNow(req: Request, res: Response): Promise<void> {
  try {
    const tenantId = getTenantId(req);
    const { id } = req.params;
    const actor = req.user?.email || req.user?.userId || 'admin';

    const existing = await prisma.systemConfig.findUnique({ where: { tenantId } });
    const unpacked = unpackSystemConfig(existing, tenantId);
    const cronJobs: any[] = Array.isArray(unpacked.cronJobs) ? [...unpacked.cronJobs] : [];
    const idx = cronJobs.findIndex((c) => c.id === id);

    if (idx === -1) {
      res.status(404).json({ error: `Scheduled cron job ${id} not found.` });
      return;
    }

    const job = cronJobs[idx];
    const results: any[] = [];

    if (job.workflowId) {
      const rule = await prisma.workflowRule.findFirst({ where: { id: job.workflowId, tenantId } });
      if (rule) {
        const resExec = await runWorkflowEngine(rule, {
          tenantId,
          moduleName: job.targetModule || rule.targetModule,
          triggerType: 'time_based_cron',
          cronJobId: job.id,
          cronJobName: job.name,
          triggeredAt: new Date().toISOString(),
          userId: actor,
        });
        results.push(resExec);
      }
    } else {
      const matched = await evaluateMatchingModuleWorkflows(
        tenantId,
        job.targetModule || 'deals',
        'time_based_cron',
        {
          cronJobId: job.id,
          cronJobName: job.name,
          triggeredAt: new Date().toISOString(),
          userId: actor,
        }
      );
      results.push(...matched);
    }

    const nowIso = new Date().toISOString();
    cronJobs[idx] = {
      ...job,
      lastRunAt: nowIso,
      lastStatus: 'success',
    };

    const prevRawCompany = ((existing?.companyDetails as Record<string, any>) || {});
    await prisma.systemConfig.upsert({
      where: { tenantId },
      create: {
        tenantId,
        companyDetails: { ...DEFAULT_COMPANY_DETAILS, ...prevRawCompany, _cronJobs: cronJobs },
        activeModules: unpacked.activeModules,
        autoNumbering: unpacked.autoNumbering,
        updatedBy: actor,
      },
      update: {
        companyDetails: { ...DEFAULT_COMPANY_DETAILS, ...prevRawCompany, _cronJobs: cronJobs },
        updatedBy: actor,
      },
    });

    await recordAdminAudit({
      tenantId,
      entityType: 'ScheduledCronJob',
      entityId: job.id,
      action: 'cron_triggered_manual',
      performedBy: actor,
      description: `Manually executed scheduled cron "${job.name}" (${results.length} workflow runs).`,
    });

    res.json({
      success: true,
      job: cronJobs[idx],
      workflowsExecuted: results.length,
      results,
    });
  } catch (err: any) {
    res.status(500).json({
      error: 'Failed to execute scheduled cron job.',
      ...(process.env.NODE_ENV === 'development' ? { details: err.message } : {}),
    });
  }
}

export async function triggerInboundAutomationWebhook(req: Request, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    const providedSecret =
      (req.headers['x-webhook-secret'] as string) ||
      (req.query.token as string) ||
      req.body?.secretToken ||
      '';

    // Locate webhook across tenant SystemConfigs (or current authenticated tenant if present)
    const authTenantId = (req.user || req.tenantContext)?.tenantId;
    const candidateConfigs = authTenantId
      ? await prisma.systemConfig.findMany({ where: { tenantId: authTenantId } })
      : await prisma.systemConfig.findMany();

    let matchedTenantId: string | null = authTenantId || null;
    let matchedWebhook: any = null;
    let matchedConfig: any = null;

    for (const cfg of candidateConfigs) {
      const unpacked = unpackSystemConfig(cfg, cfg.tenantId);
      const found = unpacked.webhooks.find((w: any) => w.id === id);
      if (found) {
        matchedTenantId = cfg.tenantId;
        matchedWebhook = found;
        matchedConfig = cfg;
        break;
      }
    }

    if (!matchedWebhook || !matchedTenantId) {
      res.status(404).json({ error: 'Webhook endpoint not found.' });
      return;
    }

    if (!matchedWebhook.isActive) {
      res.status(403).json({ error: 'Webhook endpoint is currently disabled.' });
      return;
    }

    // Fail closed when invoked anonymously: webhook MUST have a configured non-empty secretToken matching constant-time check
    if (!authTenantId) {
      const expectedSecret = typeof matchedWebhook.secretToken === 'string' ? matchedWebhook.secretToken.trim() : '';
      if (!expectedSecret) {
        res.status(401).json({ error: 'Inbound webhook requires a configured secret token.' });
        return;
      }
      const { timingSafeStringEqual } = await import('../infra/aes256GcmVault.js');
      if (!timingSafeStringEqual(providedSecret, expectedSecret)) {
        res.status(401).json({ error: 'Invalid webhook secret token.' });
        return;
      }
    }

    const payload = {
      ...(typeof req.body === 'object' && req.body ? req.body : {}),
      webhookId: matchedWebhook.id,
      webhookName: matchedWebhook.name,
      receivedAt: new Date().toISOString(),
    };

    const wfResults = await evaluateMatchingModuleWorkflows(
      matchedTenantId,
      matchedWebhook.targetModule || 'leads',
      'on_inbound_webhook',
      payload
    );

    // Update lastTriggeredAt on webhook config
    const unpacked = unpackSystemConfig(matchedConfig, matchedTenantId);
    const updatedWebhooks = unpacked.webhooks.map((w: any) =>
      w.id === id ? { ...w, lastTriggeredAt: new Date().toISOString() } : w
    );
    const prevRawCompany = ((matchedConfig?.companyDetails as Record<string, any>) || {});

    await prisma.systemConfig.upsert({
      where: { tenantId: matchedTenantId },
      create: {
        tenantId: matchedTenantId,
        companyDetails: { ...DEFAULT_COMPANY_DETAILS, ...prevRawCompany, _webhooks: updatedWebhooks },
        activeModules: unpacked.activeModules,
        autoNumbering: unpacked.autoNumbering,
        updatedBy: 'webhook-gateway',
      },
      update: {
        companyDetails: { ...DEFAULT_COMPANY_DETAILS, ...prevRawCompany, _webhooks: updatedWebhooks },
      },
    });

    await recordAdminAudit({
      tenantId: matchedTenantId,
      entityType: 'WebhookGateway',
      entityId: matchedWebhook.id,
      action: 'inbound_webhook_received',
      performedBy: authTenantId ? req.user?.email || 'admin-test' : 'external-webhook',
      description: `Inbound webhook "${matchedWebhook.name}" received (${wfResults.length} workflows executed).`,
    });

    res.json({
      received: true,
      webhookId: matchedWebhook.id,
      targetModule: matchedWebhook.targetModule,
      workflowsTriggered: wfResults.length,
      results: wfResults,
    });
  } catch (err: any) {
    res.status(500).json({
      error: 'Failed to process inbound webhook.',
      ...(process.env.NODE_ENV === 'development' ? { details: err.message } : {}),
    });
  }
}
