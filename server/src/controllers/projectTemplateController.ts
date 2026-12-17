import { Request, Response } from 'express';
import {
  listProjectTemplates,
  getProjectTemplateById,
  createProjectTemplate as createTemplateRecord,
  updateProjectTemplate as updateTemplateRecord,
  deleteProjectTemplate as deleteTemplateRecord,
  instantiateProjectTemplate as instantiateTemplateRecord,
  applyProjectTemplateToProject as applyTemplateToProjectRecord,
} from '../services/projectTemplateService.js';
import { dispatchModuleWorkflowEvent } from '../workflows/workflowRunner.js';

export async function getProjectTemplates(req: Request, res: Response): Promise<void> {
  try {
    const tenantId = req.user!.tenantId;
    const templates = await listProjectTemplates(tenantId);
    res.json(templates);
  } catch (err: any) {
    res.status(500).json({
      error: 'Failed to fetch project templates.',
      ...(process.env.NODE_ENV === 'development' ? { details: err.message } : {}),
    });
  }
}

export async function getProjectTemplate(req: Request, res: Response): Promise<void> {
  try {
    const tenantId = req.user!.tenantId;
    const { id } = req.params;
    const template = await getProjectTemplateById(tenantId, id);
    if (!template) {
      res.status(404).json({ error: 'Project template not found.' });
      return;
    }
    res.json(template);
  } catch (err: any) {
    res.status(500).json({
      error: 'Failed to fetch project template.',
      ...(process.env.NODE_ENV === 'development' ? { details: err.message } : {}),
    });
  }
}

export async function createProjectTemplate(req: Request, res: Response): Promise<void> {
  try {
    const tenantId = req.user!.tenantId;
    const userId = req.user!.userId;
    const { name } = req.body || {};

    if (!name || !String(name).trim()) {
      res.status(400).json({ error: 'Template name is required.' });
      return;
    }

    const created = await createTemplateRecord(tenantId, userId, req.body);
    res.status(201).json(created);
  } catch (err: any) {
    res.status(500).json({
      error: 'Failed to create project template.',
      ...(process.env.NODE_ENV === 'development' ? { details: err.message } : {}),
    });
  }
}

export async function updateProjectTemplate(req: Request, res: Response): Promise<void> {
  try {
    const tenantId = req.user!.tenantId;
    const { id } = req.params;
    const updated = await updateTemplateRecord(tenantId, id, req.body || {});
    if (!updated) {
      res.status(404).json({ error: 'Project template not found.' });
      return;
    }
    res.json(updated);
  } catch (err: any) {
    res.status(500).json({
      error: 'Failed to update project template.',
      ...(process.env.NODE_ENV === 'development' ? { details: err.message } : {}),
    });
  }
}

export async function deleteProjectTemplate(req: Request, res: Response): Promise<void> {
  try {
    const tenantId = req.user!.tenantId;
    const { id } = req.params;
    const deleted = await deleteTemplateRecord(tenantId, id);
    if (!deleted) {
      res.status(404).json({ error: 'Project template not found.' });
      return;
    }
    res.json({ message: 'Project template deleted successfully.', id });
  } catch (err: any) {
    res.status(500).json({
      error: 'Failed to delete project template.',
      ...(process.env.NODE_ENV === 'development' ? { details: err.message } : {}),
    });
  }
}

export async function instantiateProjectTemplate(req: Request, res: Response): Promise<void> {
  try {
    const tenantId = req.user!.tenantId;
    const userId = req.user!.userId;
    const { id } = req.params;
    const body = req.body || {};

    const result = await instantiateTemplateRecord(tenantId, id, {
      title: body.title,
      description: body.description,
      ownerId: body.ownerId || userId,
      members: Array.isArray(body.members) ? body.members : [userId],
      accountId: body.accountId || null,
      dealId: body.dealId || null,
      primaryContactId: body.primaryContactId || null,
      portfolioId: body.portfolioId || null,
      startDate: body.startDate ? new Date(body.startDate) : new Date(),
    });

    dispatchModuleWorkflowEvent(tenantId, 'projects', 'on_create', {
      ...result.project,
      entityId: result.project.id,
      userId,
      sourceTemplateId: id,
    });

    res.status(201).json(result);
  } catch (err: any) {
    if (String(err?.message || '').includes('not found')) {
      res.status(404).json({ error: err.message });
      return;
    }
    res.status(500).json({
      error: 'Failed to instantiate project template.',
      ...(process.env.NODE_ENV === 'development' ? { details: err.message } : {}),
    });
  }
}

export async function applyProjectTemplate(req: Request, res: Response): Promise<void> {
  try {
    const tenantId = req.user!.tenantId;
    const userId = req.user!.userId;
    const { id } = req.params;
    const body = req.body || {};

    if (!body.projectId || typeof body.projectId !== 'string') {
      res.status(400).json({ error: 'projectId is required to apply a template.' });
      return;
    }

    const result = await applyTemplateToProjectRecord(tenantId, id, body.projectId, {
      userId,
      startDate: body.startDate ? new Date(body.startDate) : new Date(),
    });

    res.status(200).json(result);
  } catch (err: any) {
    if (String(err?.message || '').includes('not found')) {
      res.status(404).json({ error: err.message });
      return;
    }
    res.status(500).json({
      error: 'Failed to apply project template.',
      ...(process.env.NODE_ENV === 'development' ? { details: err.message } : {}),
    });
  }
}
