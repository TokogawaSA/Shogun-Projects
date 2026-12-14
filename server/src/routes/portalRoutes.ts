import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { EXTERNAL_CLIENT_ROLE } from '../types/auth.js';
import { withTenantTx } from '../utils/tenantTx.js';
import { withPopiaRlsTx } from '../utils/popiaTenantRls.js';
import {
  insertChainedAuditTrailEntry,
  insertChainedPopiaAuditLog,
} from '../services/auditIntegrityService.js';
import { extractClientIp } from './portalAuthRoutes.js';

export const portalRouter = Router();

interface PortalScope {
  tenantId: string;
  userId: string;
  email: string;
  isExternalClient: boolean;
  accountId: string | null;
  contactId: string | null;
}

function getPortalScope(req: Request): PortalScope {
  const user = req.user!;
  return {
    tenantId: user.tenantId,
    userId: user.userId,
    email: user.email,
    isExternalClient: user.role === EXTERNAL_CLIENT_ROLE,
    accountId: user.accountId ?? null,
    contactId: user.contactId ?? null,
  };
}

const approvalDecisionSchema = z.object({
  decision: z.enum(['approved', 'rejected']).default('approved'),
  signerName: z.string().trim().min(2, 'Signer full name is required (min 2 characters).'),
  comment: z.string().trim().max(2000).optional(),
});

/**
 * GET /api/v1/portal/overview
 * Scoped project list, milestones, AEC phases, and dashboard summary counts.
 */
portalRouter.get('/overview', async (req: Request, res: Response) => {
  try {
    const scope = getPortalScope(req);
    const requestedProjectId =
      typeof req.query.projectId === 'string' && req.query.projectId.trim()
        ? req.query.projectId.trim()
        : null;

    const overview = await withTenantTx(scope.tenantId, async (tx) => {
      const projects = await tx.project.findMany({
        where: {
          tenantId: scope.tenantId,
          ...(scope.isExternalClient && scope.accountId ? { accountId: scope.accountId } : {}),
        },
        include: {
          account: { select: { id: true, accountName: true, accountNumber: true } },
          milestones: {
            orderBy: [{ dueDate: 'asc' }, { createdAt: 'asc' }],
          },
          phases: {
            orderBy: { createdAt: 'asc' },
          },
          _count: {
            select: {
              documents: true,
              drawingSheets: true,
              changeRequests: true,
              quotes: true,
              taxInvoices: true,
            },
          },
        },
        orderBy: { updatedAt: 'desc' },
      });

      if (requestedProjectId && !projects.some((p) => p.id === requestedProjectId)) {
        throw Object.assign(
          new Error('Forbidden: Project does not belong to your client account.'),
          { status: 403 }
        );
      }

      const projectFilterIds = requestedProjectId
        ? [requestedProjectId]
        : projects.map((p) => p.id);

      const [pendingQuotesCount, pendingChangeRequestsCount, unpaidInvoices] = await Promise.all([
        tx.quote.count({
          where: {
            tenantId: scope.tenantId,
            status: { in: ['draft', 'presented'] },
            ...(scope.isExternalClient && scope.accountId ? { accountId: scope.accountId } : {}),
            ...(requestedProjectId ? { projectId: requestedProjectId } : {}),
          },
        }),
        tx.clientChangeRequest.count({
          where: {
            tenantId: scope.tenantId,
            status: 'pending',
            ...(projectFilterIds.length > 0
              ? { projectId: { in: projectFilterIds } }
              : scope.isExternalClient
              ? { projectId: '__none__' }
              : {}),
          },
        }),
        tx.taxInvoice.findMany({
          where: {
            tenantId: scope.tenantId,
            status: { in: ['ISSUED', 'PARTIALLY_PAID'] },
            ...(scope.isExternalClient && scope.accountId ? { accountId: scope.accountId } : {}),
            ...(requestedProjectId ? { projectId: requestedProjectId } : {}),
          },
          select: {
            id: true,
            totalInclVat: true,
            amountPaid: true,
          },
        }),
      ]);

      const outstandingZar = unpaidInvoices.reduce((acc, inv) => {
        const balance = Math.max(0, Number(inv.totalInclVat) - Number(inv.amountPaid));
        return acc + balance;
      }, 0);

      const selectedProjects = requestedProjectId
        ? projects.filter((p) => p.id === requestedProjectId)
        : projects;

      const milestones = selectedProjects.flatMap((p) =>
        p.milestones.map((m) => ({
          ...m,
          projectTitle: p.title,
          projectCode: p.code,
        }))
      );

      const phases = selectedProjects.flatMap((p) =>
        p.phases.map((ph) => ({
          ...ph,
          allocatedFee: Number(ph.allocatedFee),
          spentFee: Number(ph.spentFee),
          projectTitle: p.title,
          projectCode: p.code,
        }))
      );

      return {
        projects: projects.map((p) => ({
          id: p.id,
          title: p.title,
          code: p.code,
          description: p.description,
          accountId: p.accountId,
          accountName: p.account?.accountName || null,
          counts: p._count,
        })),
        milestones,
        phases,
        summary: {
          activeProjects: projects.length,
          pendingQuotes: pendingQuotesCount,
          pendingChangeRequests: pendingChangeRequestsCount,
          pendingApprovals: pendingQuotesCount + pendingChangeRequestsCount,
          unpaidInvoicesCount: unpaidInvoices.length,
          outstandingZar: Number(outstandingZar.toFixed(2)),
          documentsCount: selectedProjects.reduce(
            (sum, p) => sum + p._count.documents + p._count.drawingSheets,
            0
          ),
        },
      };
    });

    res.json(overview);
  } catch (err: any) {
    res.status(err.status || 500).json({
      error: err.message || 'Failed to load Client Portal overview.',
    });
  }
});

/**
 * GET /api/v1/portal/approvals
 * Scoped Quote proposals (with 15% SARS VAT breakdown) and ClientChangeRequest items.
 */
portalRouter.get('/approvals', async (req: Request, res: Response) => {
  try {
    const scope = getPortalScope(req);
    const projectId =
      typeof req.query.projectId === 'string' && req.query.projectId.trim()
        ? req.query.projectId.trim()
        : null;

    const data = await withTenantTx(scope.tenantId, async (tx) => {
      if (projectId && scope.isExternalClient && scope.accountId) {
        const proj = await tx.project.findFirst({
          where: { id: projectId, tenantId: scope.tenantId },
          select: { id: true, accountId: true },
        });
        if (!proj || proj.accountId !== scope.accountId) {
          throw Object.assign(
            new Error('Forbidden: Project does not belong to your client account.'),
            { status: 403 }
          );
        }
      }

      const [quotes, changeRequests] = await Promise.all([
        tx.quote.findMany({
          where: {
            tenantId: scope.tenantId,
            ...(scope.isExternalClient && scope.accountId ? { accountId: scope.accountId } : {}),
            ...(projectId ? { projectId } : {}),
          },
          include: {
            project: { select: { id: true, title: true, code: true } },
            account: { select: { id: true, accountName: true } },
            lineItems: {
              select: {
                id: true,
                productName: true,
                notes: true,
                quantity: true,
                unitPrice: true,
                discountAmount: true,
                taxRatePercent: true,
                totalPrice: true,
              },
            },
          },
          orderBy: { createdAt: 'desc' },
        }),
        tx.clientChangeRequest.findMany({
          where: {
            tenantId: scope.tenantId,
            ...(scope.isExternalClient && scope.accountId
              ? { project: { accountId: scope.accountId } }
              : {}),
            ...(projectId ? { projectId } : {}),
          },
          include: {
            project: { select: { id: true, title: true, code: true, accountId: true } },
          },
          orderBy: { createdAt: 'desc' },
        }),
      ]);

      return {
        quotes: quotes.map((q) => {
          const subtotalExcl =
            Number(q.subtotalExclVat) > 0 ? Number(q.subtotalExclVat) : Number(q.subtotal || 0);
          const vatRate = Number(q.vatRate || 0.15);
          const vatAmt =
            Number(q.vatAmount) > 0
              ? Number(q.vatAmount)
              : Number(q.taxTotal) > 0
              ? Number(q.taxTotal)
              : Number((subtotalExcl * vatRate).toFixed(2));
          const totalIncl =
            Number(q.totalInclVat) > 0
              ? Number(q.totalInclVat)
              : Number(q.grandTotal) > 0
              ? Number(q.grandTotal)
              : Number((subtotalExcl + vatAmt).toFixed(2));

          return {
            id: q.id,
            quoteNumber: q.quoteNumber,
            title: q.title,
            status: q.status,
            currency: q.currency || 'ZAR',
            taxMode: q.taxMode,
            vatRate,
            subtotalExclVat: subtotalExcl,
            vatAmount: vatAmt,
            totalInclVat: totalIncl,
            validUntil: q.validUntil,
            notes: q.notes,
            createdAt: q.createdAt,
            updatedAt: q.updatedAt,
            project: q.project,
            account: q.account,
            lineItems: q.lineItems.map((li) => ({
              id: li.id,
              name: li.productName,
              description: li.notes,
              quantity: li.quantity,
              unitPrice: li.unitPrice,
              discountPercent: li.discountAmount,
              taxRatePercent: li.taxRatePercent,
              lineTotal: li.totalPrice,
            })),
          };
        }),
        changeRequests,
      };
    });

    res.json(data);
  } catch (err: any) {
    res.status(err.status || 500).json({
      error: err.message || 'Failed to load Client Portal approvals.',
    });
  }
});

/**
 * Shared handler for ClientChangeRequest approval / rejection with immutable
 * AuditTrailEntry + PopiaAuditLog hash-chained sign-off records.
 */
async function handleChangeRequestDecision(req: Request, res: Response): Promise<void> {
  try {
    const scope = getPortalScope(req);
    const { id } = req.params;
    const parsed = approvalDecisionSchema.safeParse(req.body || {});
    if (!parsed.success) {
      res.status(400).json({
        error: 'Validation error',
        details: parsed.error.flatten(),
      });
      return;
    }

    const { decision, signerName, comment } = parsed.data;
    const signedAt = new Date();
    const ipAddress = extractClientIp(req);

    const txResult = await withTenantTx(scope.tenantId, async (tx) => {
      const existing = await tx.clientChangeRequest.findFirst({
        where: { id, tenantId: scope.tenantId },
        include: {
          project: { select: { id: true, title: true, accountId: true } },
        },
      });

      if (!existing) {
        throw Object.assign(new Error('ClientChangeRequest not found.'), { status: 404 });
      }

      if (scope.isExternalClient && existing.project.accountId !== scope.accountId) {
        throw Object.assign(
          new Error('Forbidden: Cannot approve or modify a change request belonging to another account.'),
          { status: 403 }
        );
      }

      const signOffStamp = `[${decision.toUpperCase()} by ${signerName} on ${signedAt.toISOString()} from IP ${ipAddress}]${
        comment ? ` ${comment}` : ''
      }`;
      const nextNotes = existing.clientNotes
        ? `${existing.clientNotes}\n${signOffStamp}`
        : signOffStamp;

      const updated = await tx.clientChangeRequest.update({
        where: { id: existing.id },
        data: {
          status: decision,
          clientNotes: nextNotes,
        },
        include: {
          project: { select: { id: true, title: true, code: true, accountId: true } },
        },
      });

      const auditTrail = await insertChainedAuditTrailEntry(tx, {
        tenantId: scope.tenantId,
        entityType: 'ClientChangeRequest',
        entityId: existing.id,
        action:
          decision === 'approved'
            ? 'PORTAL_CHANGE_REQUEST_APPROVED'
            : 'PORTAL_CHANGE_REQUEST_REJECTED',
        performedBy: scope.userId,
        description: `External client sign-off (${decision}) by ${signerName} from IP ${ipAddress}`,
        previousState: {
          status: existing.status,
          clientNotes: existing.clientNotes,
        },
        newState: {
          status: updated.status,
          signerName,
          signedAt: signedAt.toISOString(),
          ipAddress,
          comment: comment || null,
          accountId: scope.accountId,
          contactId: scope.contactId,
          costImpact: existing.costImpact,
          scheduleDaysImpact: existing.scheduleDaysImpact,
        },
        timestamp: signedAt,
      });

      return { existing, updated, auditTrail };
    });

    const popiaLog = await withPopiaRlsTx(scope.tenantId, async (popiaTx) => {
      return insertChainedPopiaAuditLog(popiaTx, {
        tenantId: scope.tenantId,
        actorUserId: scope.userId,
        actorAgent: 'human',
        action:
          decision === 'approved'
            ? 'PORTAL_CHANGE_REQUEST_APPROVED'
            : 'PORTAL_CHANGE_REQUEST_REJECTED',
        entityType: 'ClientChangeRequest',
        entityId: txResult.updated.id,
        fieldsAccessed: {
          signerName,
          signedAt: signedAt.toISOString(),
          ipAddress,
          comment: comment || null,
          accountId: scope.accountId,
          contactId: scope.contactId,
          previousStatus: txResult.existing.status,
          newStatus: txResult.updated.status,
          costImpact: txResult.existing.costImpact,
          scheduleDaysImpact: txResult.existing.scheduleDaysImpact,
        },
        ipAddress,
        createdAt: signedAt,
      });
    });

    res.status(200).json({
      changeRequest: txResult.updated,
      audit: {
        auditTrailEntryId: txResult.auditTrail.id,
        auditTrailRowHash: txResult.auditTrail.rowHash,
        popiaAuditLogId: popiaLog.id,
        popiaRowHash: popiaLog.rowHash,
        signerName,
        signedAt: signedAt.toISOString(),
        ipAddress,
        comment: comment || null,
      },
    });
  } catch (err: any) {
    res.status(err.status || 500).json({
      error: err.message || 'Failed to record ClientChangeRequest decision.',
    });
  }
}

portalRouter.post('/approvals/change-requests/:id/decision', handleChangeRequestDecision);
portalRouter.post('/change-requests/:id/approve', handleChangeRequestDecision);

/**
 * Shared handler for Quote approval / rejection with immutable
 * AuditTrailEntry + PopiaAuditLog hash-chained sign-off records.
 */
async function handleQuoteDecision(req: Request, res: Response): Promise<void> {
  try {
    const scope = getPortalScope(req);
    const { id } = req.params;
    const parsed = approvalDecisionSchema.safeParse(req.body || {});
    if (!parsed.success) {
      res.status(400).json({
        error: 'Validation error',
        details: parsed.error.flatten(),
      });
      return;
    }

    const { decision, signerName, comment } = parsed.data;
    const signedAt = new Date();
    const ipAddress = extractClientIp(req);

    const txResult = await withTenantTx(scope.tenantId, async (tx) => {
      const existing = await tx.quote.findFirst({
        where: { id, tenantId: scope.tenantId },
        include: {
          project: { select: { id: true, title: true, accountId: true } },
        },
      });

      if (!existing) {
        throw Object.assign(new Error('Quote not found.'), { status: 404 });
      }

      const quoteAccountId = existing.accountId || existing.project?.accountId || null;
      if (scope.isExternalClient && quoteAccountId !== scope.accountId) {
        throw Object.assign(
          new Error('Forbidden: Cannot approve or modify a quote belonging to another account.'),
          { status: 403 }
        );
      }

      const signOffStamp = `[${decision.toUpperCase()} by ${signerName} on ${signedAt.toISOString()} from IP ${ipAddress}]${
        comment ? ` ${comment}` : ''
      }`;
      const nextNotes = existing.notes ? `${existing.notes}\n${signOffStamp}` : signOffStamp;

      const updated = await tx.quote.update({
        where: { id: existing.id },
        data: {
          status: decision,
          notes: nextNotes,
        },
      });

      const auditTrail = await insertChainedAuditTrailEntry(tx, {
        tenantId: scope.tenantId,
        entityType: 'Quote',
        entityId: existing.id,
        action: decision === 'approved' ? 'PORTAL_QUOTE_APPROVED' : 'PORTAL_QUOTE_REJECTED',
        performedBy: scope.userId,
        description: `External client quote sign-off (${decision}) by ${signerName} from IP ${ipAddress}`,
        previousState: {
          status: existing.status,
          quoteNumber: existing.quoteNumber,
        },
        newState: {
          status: updated.status,
          quoteNumber: updated.quoteNumber,
          signerName,
          signedAt: signedAt.toISOString(),
          ipAddress,
          comment: comment || null,
          accountId: scope.accountId,
          contactId: scope.contactId,
          totalInclVat: Number(existing.totalInclVat || existing.grandTotal || 0),
        },
        timestamp: signedAt,
      });

      return { existing, updated, auditTrail };
    });

    const popiaLog = await withPopiaRlsTx(scope.tenantId, async (popiaTx) => {
      return insertChainedPopiaAuditLog(popiaTx, {
        tenantId: scope.tenantId,
        actorUserId: scope.userId,
        actorAgent: 'human',
        action: decision === 'approved' ? 'PORTAL_QUOTE_APPROVED' : 'PORTAL_QUOTE_REJECTED',
        entityType: 'Quote',
        entityId: txResult.updated.id,
        fieldsAccessed: {
          quoteNumber: txResult.existing.quoteNumber,
          signerName,
          signedAt: signedAt.toISOString(),
          ipAddress,
          comment: comment || null,
          accountId: scope.accountId,
          contactId: scope.contactId,
          previousStatus: txResult.existing.status,
          newStatus: txResult.updated.status,
          totalInclVat: Number(txResult.existing.totalInclVat || txResult.existing.grandTotal || 0),
        },
        ipAddress,
        createdAt: signedAt,
      });
    });

    res.status(200).json({
      quote: txResult.updated,
      audit: {
        auditTrailEntryId: txResult.auditTrail.id,
        auditTrailRowHash: txResult.auditTrail.rowHash,
        popiaAuditLogId: popiaLog.id,
        popiaRowHash: popiaLog.rowHash,
        signerName,
        signedAt: signedAt.toISOString(),
        ipAddress,
        comment: comment || null,
      },
    });
  } catch (err: any) {
    res.status(err.status || 500).json({
      error: err.message || 'Failed to record Quote decision.',
    });
  }
}

portalRouter.post('/approvals/quotes/:id/decision', handleQuoteDecision);
portalRouter.post('/quotes/:id/approve', handleQuoteDecision);

/**
 * GET /api/v1/portal/documents
 * Scoped ProjectDocument files and AEC DrawingSheet revisions (with SheetVersion history).
 */
portalRouter.get('/documents', async (req: Request, res: Response) => {
  try {
    const scope = getPortalScope(req);
    const projectId =
      typeof req.query.projectId === 'string' && req.query.projectId.trim()
        ? req.query.projectId.trim()
        : null;

    const payload = await withTenantTx(scope.tenantId, async (tx) => {
      if (projectId && scope.isExternalClient && scope.accountId) {
        const proj = await tx.project.findFirst({
          where: { id: projectId, tenantId: scope.tenantId },
          select: { id: true, accountId: true },
        });
        if (!proj || proj.accountId !== scope.accountId) {
          throw Object.assign(
            new Error('Forbidden: Project does not belong to your client account.'),
            { status: 403 }
          );
        }
      }

      const [documents, drawingSheets] = await Promise.all([
        tx.projectDocument.findMany({
          where: {
            tenantId: scope.tenantId,
            ...(scope.isExternalClient && scope.accountId
              ? { project: { accountId: scope.accountId } }
              : {}),
            ...(projectId ? { projectId } : {}),
          },
          include: {
            project: { select: { id: true, title: true, code: true } },
            uploadedBy: { select: { id: true, displayName: true } },
          },
          orderBy: { updatedAt: 'desc' },
        }),
        tx.drawingSheet.findMany({
          where: {
            tenantId: scope.tenantId,
            ...(scope.isExternalClient && scope.accountId
              ? { project: { accountId: scope.accountId } }
              : {}),
            ...(projectId ? { projectId } : {}),
          },
          include: {
            project: { select: { id: true, title: true, code: true } },
            versions: {
              orderBy: { issueDate: 'desc' },
            },
          },
          orderBy: [{ discipline: 'asc' }, { sheetNumber: 'asc' }],
        }),
      ]);

      return { documents, drawingSheets };
    });

    res.json(payload);
  } catch (err: any) {
    res.status(err.status || 500).json({
      error: err.message || 'Failed to load Client Portal documents and drawing sheets.',
    });
  }
});

export default portalRouter;
