import { prisma } from '../config/db.js';
import { getTenantCurrency } from '../utils/tenantConfig.js';
import { nextAutoNumber } from './customizationService.js';
import { syncDealLinkOnProjectChange } from './dealService.js';

export interface ProjectTemplateMilestoneInput {
  id: string;
  title: string;
  description?: string;
  dueOffsetDays?: number;
}

export interface ProjectTemplateTaskInput {
  id: string;
  title: string;
  description?: string;
  status?: string;
  priority?: 'low' | 'medium' | 'high' | 'urgent';
  issueType?: 'task' | 'bug' | 'feature' | 'improvement' | 'epic';
  estimatedHours?: number;
  dueOffsetDays?: number;
  milestoneRefId?: string;
  subtasks?: Array<{ title: string; priority?: string }>;
  tags?: string[];
}

export interface ProjectTemplateBudgetInput {
  capexBudget?: number;
  opexBudget?: number;
  laborBudget?: number;
  profitMarginPercent?: number;
}

export interface ProjectTemplateRecord {
  id: string;
  tenantId: string;
  name: string;
  description: string;
  category: string;
  defaultTitlePattern: string;
  defaultDescription: string;
  defaultBudget?: ProjectTemplateBudgetInput;
  columns?: Array<{ id: string; name: string; color?: string; order: number }>;
  milestones: ProjectTemplateMilestoneInput[];
  tasks: ProjectTemplateTaskInput[];
  isActive: boolean;
  createdById?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface InstantiateProjectTemplateOptions {
  title?: string;
  description?: string;
  ownerId?: string;
  members?: string[];
  accountId?: string | null;
  dealId?: string | null;
  primaryContactId?: string | null;
  portfolioId?: string | null;
  startDate?: Date;
}

function isMissingTableError(err: any): boolean {
  const code = err?.code;
  const msg = String(err?.message || '').toLowerCase();
  return (
    code === 'P2021' ||
    msg.includes('project_templates') && (msg.includes('does not exist') || msg.includes('not exist'))
  );
}

function normalizeTemplate(raw: any, tenantId: string): ProjectTemplateRecord {
  return {
    id: String(raw.id),
    tenantId: raw.tenantId || tenantId,
    name: String(raw.name || 'Untitled Template'),
    description: String(raw.description || ''),
    category: String(raw.category || 'General'),
    defaultTitlePattern: String(raw.defaultTitlePattern || raw.name || 'New Project'),
    defaultDescription: String(raw.defaultDescription || raw.description || ''),
    defaultBudget: raw.defaultBudget && typeof raw.defaultBudget === 'object' ? raw.defaultBudget : undefined,
    columns: Array.isArray(raw.columns) ? raw.columns : undefined,
    milestones: Array.isArray(raw.milestones) ? raw.milestones : [],
    tasks: Array.isArray(raw.tasks) ? raw.tasks : [],
    isActive: raw.isActive !== undefined ? Boolean(raw.isActive) : true,
    createdById: raw.createdById || null,
    createdAt: raw.createdAt ? new Date(raw.createdAt).toISOString() : new Date().toISOString(),
    updatedAt: raw.updatedAt ? new Date(raw.updatedAt).toISOString() : new Date().toISOString(),
  };
}

// Fallback storage inside SystemConfig.companyDetails._projectTemplates when table hasn't been pushed yet
async function readFallbackTemplates(tenantId: string): Promise<ProjectTemplateRecord[]> {
  const cfg = await prisma.systemConfig.findUnique({ where: { tenantId } });
  const company = (cfg?.companyDetails as Record<string, any>) || {};
  const list = Array.isArray(company._projectTemplates) ? company._projectTemplates : [];
  return list.map((item: any) => normalizeTemplate(item, tenantId));
}

async function writeFallbackTemplates(tenantId: string, templates: ProjectTemplateRecord[]): Promise<void> {
  const existing = await prisma.systemConfig.findUnique({ where: { tenantId } });
  const prevCompany = (existing?.companyDetails as Record<string, any>) || {};
  const nextCompany = { ...prevCompany, _projectTemplates: templates };

  await prisma.systemConfig.upsert({
    where: { tenantId },
    create: {
      tenantId,
      companyDetails: nextCompany as any,
      activeModules: (existing?.activeModules as any) || {},
      autoNumbering: (existing?.autoNumbering as any) || {},
      updatedBy: 'project-templates',
    },
    update: {
      companyDetails: nextCompany as any,
      updatedBy: 'project-templates',
    },
  });
}

export async function listProjectTemplates(tenantId: string): Promise<ProjectTemplateRecord[]> {
  try {
    const rows = await (prisma as any).projectTemplate.findMany({
      where: { tenantId },
      orderBy: { updatedAt: 'desc' },
    });
    return rows.map((r: any) => normalizeTemplate(r, tenantId));
  } catch (err: any) {
    if (isMissingTableError(err)) {
      return readFallbackTemplates(tenantId);
    }
    throw err;
  }
}

export async function getProjectTemplateById(
  tenantId: string,
  templateId: string
): Promise<ProjectTemplateRecord | null> {
  try {
    const row = await (prisma as any).projectTemplate.findFirst({
      where: { id: templateId, tenantId },
    });
    return row ? normalizeTemplate(row, tenantId) : null;
  } catch (err: any) {
    if (isMissingTableError(err)) {
      const list = await readFallbackTemplates(tenantId);
      return list.find((t) => t.id === templateId) || null;
    }
    throw err;
  }
}

export async function createProjectTemplate(
  tenantId: string,
  userId: string | undefined,
  payload: Partial<ProjectTemplateRecord>
): Promise<ProjectTemplateRecord> {
  const now = new Date().toISOString();
  const data = {
    tenantId,
    name: String(payload.name || 'Untitled Project Template').trim(),
    description: String(payload.description || '').trim(),
    category: String(payload.category || 'General').trim() || 'General',
    defaultTitlePattern: String(payload.defaultTitlePattern || payload.name || 'New Project').trim(),
    defaultDescription: String(payload.defaultDescription || payload.description || '').trim(),
    defaultBudget: payload.defaultBudget || null,
    columns: Array.isArray(payload.columns) ? payload.columns : null,
    milestones: Array.isArray(payload.milestones) ? payload.milestones : [],
    tasks: Array.isArray(payload.tasks) ? payload.tasks : [],
    isActive: payload.isActive !== undefined ? Boolean(payload.isActive) : true,
    createdById: userId || null,
  };

  try {
    const created = await (prisma as any).projectTemplate.create({ data });
    return normalizeTemplate(created, tenantId);
  } catch (err: any) {
    if (isMissingTableError(err)) {
      const list = await readFallbackTemplates(tenantId);
      const record = normalizeTemplate(
        {
          id: `ptmpl_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
          ...data,
          createdAt: now,
          updatedAt: now,
        },
        tenantId
      );
      await writeFallbackTemplates(tenantId, [record, ...list]);
      return record;
    }
    throw err;
  }
}

export async function updateProjectTemplate(
  tenantId: string,
  templateId: string,
  payload: Partial<ProjectTemplateRecord>
): Promise<ProjectTemplateRecord | null> {
  try {
    const existing = await (prisma as any).projectTemplate.findFirst({
      where: { id: templateId, tenantId },
    });
    if (!existing) return null;

    const updated = await (prisma as any).projectTemplate.update({
      where: { id: templateId },
      data: {
        ...(payload.name !== undefined ? { name: String(payload.name).trim() } : {}),
        ...(payload.description !== undefined ? { description: String(payload.description).trim() } : {}),
        ...(payload.category !== undefined ? { category: String(payload.category).trim() || 'General' } : {}),
        ...(payload.defaultTitlePattern !== undefined
          ? { defaultTitlePattern: String(payload.defaultTitlePattern).trim() }
          : {}),
        ...(payload.defaultDescription !== undefined
          ? { defaultDescription: String(payload.defaultDescription).trim() }
          : {}),
        ...(payload.defaultBudget !== undefined ? { defaultBudget: payload.defaultBudget } : {}),
        ...(payload.columns !== undefined ? { columns: payload.columns } : {}),
        ...(payload.milestones !== undefined ? { milestones: payload.milestones } : {}),
        ...(payload.tasks !== undefined ? { tasks: payload.tasks } : {}),
        ...(payload.isActive !== undefined ? { isActive: Boolean(payload.isActive) } : {}),
      },
    });
    return normalizeTemplate(updated, tenantId);
  } catch (err: any) {
    if (isMissingTableError(err)) {
      const list = await readFallbackTemplates(tenantId);
      const idx = list.findIndex((t) => t.id === templateId);
      if (idx === -1) return null;
      const updated = normalizeTemplate(
        {
          ...list[idx],
          ...payload,
          id: templateId,
          tenantId,
          updatedAt: new Date().toISOString(),
        },
        tenantId
      );
      const next = [...list];
      next[idx] = updated;
      await writeFallbackTemplates(tenantId, next);
      return updated;
    }
    throw err;
  }
}

export async function deleteProjectTemplate(tenantId: string, templateId: string): Promise<boolean> {
  try {
    const existing = await (prisma as any).projectTemplate.findFirst({
      where: { id: templateId, tenantId },
    });
    if (!existing) return false;
    await (prisma as any).projectTemplate.delete({ where: { id: templateId } });
    return true;
  } catch (err: any) {
    if (isMissingTableError(err)) {
      const list = await readFallbackTemplates(tenantId);
      const next = list.filter((t) => t.id !== templateId);
      if (next.length === list.length) return false;
      await writeFallbackTemplates(tenantId, next);
      return true;
    }
    throw err;
  }
}

async function populateProjectFromTemplate(
  tx: any,
  params: {
    tenantId: string;
    projectId: string;
    ownerId: string;
    template: ProjectTemplateRecord;
    baseDate: Date;
  }
): Promise<{ milestonesCreated: number; tasksCreated: number }> {
  const { tenantId, projectId, ownerId, template, baseDate } = params;
  const milestoneRefMap = new Map<string, string>();
  let milestonesCreated = 0;

  for (const ms of template.milestones || []) {
    if (!ms?.title?.trim()) continue;
    const offsetDays = Number(ms.dueOffsetDays);
    const dueDate =
      Number.isFinite(offsetDays) && offsetDays >= 0
        ? new Date(baseDate.getTime() + offsetDays * 86400000)
        : null;

    const createdMs = await tx.projectMilestone.create({
      data: {
        projectId,
        tenantId,
        title: ms.title.trim(),
        description: ms.description || '',
        dueDate,
        status: 'pending',
        completionPercentage: 0,
      },
    });
    if (ms.id) {
      milestoneRefMap.set(ms.id, createdMs.id);
    }
    milestonesCreated++;
  }

  let tasksCreated = 0;
  for (const t of template.tasks || []) {
    if (!t?.title?.trim()) continue;
    const offsetDays = Number(t.dueOffsetDays);
    const dueDate =
      Number.isFinite(offsetDays) && offsetDays >= 0
        ? new Date(baseDate.getTime() + offsetDays * 86400000)
        : null;

    const mappedMilestoneId = t.milestoneRefId ? milestoneRefMap.get(t.milestoneRefId) || null : null;

    const createdTask = await tx.task.create({
      data: {
        tenantId,
        projectId,
        title: t.title.trim(),
        description: t.description || '',
        status: t.status || 'todo',
        priority: t.priority || 'medium',
        category: t.issueType || 'task',
        creatorId: ownerId,
        assigneeId: ownerId,
        dueDate,
        milestoneId: mappedMilestoneId,
        estimatedHours: Number(t.estimatedHours) || 0,
        actualHours: 0,
        customFields: {
          issueType: t.issueType || 'task',
          tags: Array.isArray(t.tags) ? t.tags : [],
          sourceTemplateId: template.id,
        },
      },
    });

    if (Array.isArray(t.subtasks) && t.subtasks.length > 0) {
      const validSubtasks = t.subtasks.filter((st) => st?.title?.trim());
      if (validSubtasks.length > 0) {
        await tx.subTask.createMany({
          data: validSubtasks.map((st) => ({
            taskId: createdTask.id,
            title: st.title.trim(),
            completed: false,
            priority: st.priority || t.priority || 'medium',
          })),
        });
      }
    }

    tasksCreated++;
  }

  return { milestonesCreated, tasksCreated };
}

/**
 * Instantiates a ProjectTemplate into a live Project with its ProjectBudget,
 * Milestones, Tasks, and checklist SubTasks inside a single transaction.
 */
export async function instantiateProjectTemplate(
  tenantId: string,
  templateId: string,
  options: InstantiateProjectTemplateOptions = {}
): Promise<{
  project: any;
  template: ProjectTemplateRecord;
  milestonesCreated: number;
  tasksCreated: number;
}> {
  const template = await getProjectTemplateById(tenantId, templateId);
  if (!template) {
    throw new Error(`Project template "${templateId}" not found in active tenant.`);
  }

  const baseDate = options.startDate || new Date();
  const resolvedTitle = (options.title || template.defaultTitlePattern || template.name || 'Templated Project').trim();
  const resolvedDescription =
    options.description !== undefined && options.description !== ''
      ? options.description
      : template.defaultDescription || template.description || '';

  const code = await nextAutoNumber(tenantId, 'projects', 'PRJ-');
  const currency = await getTenantCurrency(tenantId);

  const result = await prisma.$transaction(async (tx) => {
    let ownerId = options.ownerId;
    if (!ownerId) {
      const firstUser = await tx.user.findFirst({ where: { tenantId }, select: { id: true } });
      ownerId = firstUser?.id || 'usr-system';
    }

    const membersList =
      Array.isArray(options.members) && options.members.length > 0
        ? Array.from(new Set([ownerId, ...options.members]))
        : [ownerId];

    const project = await tx.project.create({
      data: {
        tenantId,
        code,
        title: resolvedTitle,
        description: resolvedDescription,
        ownerId,
        members: membersList,
        accountId: options.accountId || null,
        dealId: options.dealId || null,
        primaryContactId: options.primaryContactId || null,
        portfolioId: options.portfolioId || null,
      },
    });

    if (options.dealId) {
      await syncDealLinkOnProjectChange(tx, tenantId, {
        projectId: project.id,
        previousDealId: null,
        nextDealId: options.dealId,
      });
    }

    const budget = template.defaultBudget || {};
    await tx.projectBudget.create({
      data: {
        projectId: project.id,
        tenantId,
        capexBudget: Number(budget.capexBudget) || 0,
        opexBudget: Number(budget.opexBudget) || 0,
        laborBudget: Number(budget.laborBudget) || 0,
        currency,
        profitMarginPercent: budget.profitMarginPercent !== undefined ? Number(budget.profitMarginPercent) : 20,
      },
    });

    const { milestonesCreated, tasksCreated } = await populateProjectFromTemplate(tx, {
      tenantId,
      projectId: project.id,
      ownerId,
      template,
      baseDate,
    });

    return { project, milestonesCreated, tasksCreated };
  });

  return {
    project: result.project,
    template,
    milestonesCreated: result.milestonesCreated,
    tasksCreated: result.tasksCreated,
  };
}

/**
 * Applies a ProjectTemplate onto an existing Project by appending its
 * Milestones, Tasks, and checklist SubTasks inside a single transaction.
 */
export async function applyProjectTemplateToProject(
  tenantId: string,
  templateId: string,
  projectId: string,
  options: { userId?: string; startDate?: Date } = {}
): Promise<{
  project: any;
  template: ProjectTemplateRecord;
  milestonesCreated: number;
  tasksCreated: number;
}> {
  const template = await getProjectTemplateById(tenantId, templateId);
  if (!template) {
    throw new Error(`Project template "${templateId}" not found in active tenant.`);
  }

  const baseDate = options.startDate || new Date();

  const result = await prisma.$transaction(async (tx) => {
    const existingProject = await tx.project.findFirst({
      where: { id: projectId, tenantId },
    });
    if (!existingProject) {
      throw new Error(`Project "${projectId}" not found in active tenant.`);
    }

    const ownerId = options.userId || existingProject.ownerId || 'usr-system';

    const { milestonesCreated, tasksCreated } = await populateProjectFromTemplate(tx, {
      tenantId,
      projectId: existingProject.id,
      ownerId,
      template,
      baseDate,
    });

    return { project: existingProject, milestonesCreated, tasksCreated };
  });

  return {
    project: result.project,
    template,
    milestonesCreated: result.milestonesCreated,
    tasksCreated: result.tasksCreated,
  };
}
