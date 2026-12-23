import fs from 'node:fs/promises';
import path from 'node:path';
import { Request, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../config/db.js';
import { withTenantTx } from '../utils/tenantTx.js';
import { nextAutoNumber } from '../services/customizationService.js';
import {
  assertTenantKeyNamespace,
  buildTenantStorageKey,
  createPresignedDownloadUrl,
  createPresignedUploadUrl,
  sanitizeFilename,
} from '../services/storageService.js';

export const CRM_DOCUMENT_TYPES = [
  'contractual_agreement',
  'nda',
  'terms_and_conditions',
  'msa',
  'sla',
  'sow',
  'popia_dpa',
  'addendum',
  'other',
] as const;

export const CRM_DOCUMENT_STATUSES = [
  'draft',
  'pending_review',
  'sent_for_signature',
  'signed',
  'expired',
  'superseded',
  'terminated',
] as const;

const MAX_UPLOAD_BYTES = 25 * 1024 * 1024; // 25 MB
const LOCAL_UPLOADS_ROOT = path.resolve(process.cwd(), 'uploads');
const SAFE_INLINE_MIME_TYPES = new Set<string>([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'text/plain',
]);

function hasConfiguredS3(): boolean {
  return Boolean(
    process.env.S3_BUCKET &&
      process.env.S3_ACCESS_KEY_ID &&
      process.env.S3_SECRET_ACCESS_KEY &&
      process.env.S3_ACCESS_KEY_ID !== 'sa-local-unconfigured-key'
  );
}

function parseOptionalDate(value: unknown): Date | null | undefined {
  if (value === undefined) return undefined;
  if (value === null || value === '') return null;
  const parsed = new Date(String(value));
  if (Number.isNaN(parsed.getTime())) {
    throw new Error(`Invalid date value: "${value}"`);
  }
  return parsed;
}

function isSafeExternalUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function resolveLocalStoragePath(tenantId: string, storageKey: string): string {
  const safeKey = assertTenantKeyNamespace(tenantId, storageKey);
  const fullPath = path.resolve(LOCAL_UPLOADS_ROOT, safeKey);
  if (!fullPath.startsWith(LOCAL_UPLOADS_ROOT + path.sep)) {
    throw new Error('Invalid storage path resolution.');
  }
  return fullPath;
}

function bumpVersionString(currentVersion: string): string {
  const trimmed = (currentVersion || '1.0').trim();
  const match = trimmed.match(/^(\d+)(?:\.(\d+))?$/);
  if (!match) return `${trimmed}.1`;
  const major = Number(match[1]);
  const minor = match[2] !== undefined ? Number(match[2]) : 0;
  return `${major}.${minor + 1}`;
}

const createDocumentSchema = z.object({
  title: z.string().trim().min(1, 'Document title is required').max(240),
  documentType: z.string().trim().min(1).max(64).default('contractual_agreement'),
  status: z.string().trim().min(1).max(64).default('draft'),
  version: z.string().trim().min(1).max(32).default('1.0'),
  accountId: z.string().trim().nullable().optional(),
  dealId: z.string().trim().nullable().optional(),
  storageMode: z.enum(['s3', 'local', 'external']).default('external'),
  storageKey: z.string().trim().nullable().optional(),
  fileName: z.string().trim().max(260).nullable().optional(),
  fileUrl: z.string().trim().max(2048).nullable().optional(),
  mimeType: z.string().trim().max(160).nullable().optional(),
  fileSize: z.number().int().min(0).max(MAX_UPLOAD_BYTES).optional().default(0),
  effectiveDate: z.union([z.string(), z.null()]).optional(),
  expiryDate: z.union([z.string(), z.null()]).optional(),
  signedDate: z.union([z.string(), z.null()]).optional(),
  signatoryName: z.string().trim().max(160).nullable().optional(),
  signatoryEmail: z.string().trim().max(200).nullable().optional(),
  internalSignatory: z.string().trim().max(160).nullable().optional(),
  notes: z.string().max(10000).nullable().optional(),
});

const updateDocumentSchema = createDocumentSchema.partial();

const DOCUMENT_INCLUDE = {
  account: {
    select: {
      id: true,
      accountName: true,
      accountNumber: true,
    },
  },
  deal: {
    select: {
      id: true,
      dealName: true,
      dealNumber: true,
      stage: true,
      accountId: true,
    },
  },
  uploadedBy: {
    select: {
      id: true,
      displayName: true,
      email: true,
    },
  },
  parentDocument: {
    select: {
      id: true,
      documentNumber: true,
      title: true,
      version: true,
      status: true,
    },
  },
  revisions: {
    orderBy: { createdAt: 'desc' as const },
    select: {
      id: true,
      documentNumber: true,
      title: true,
      version: true,
      status: true,
      storageMode: true,
      storageKey: true,
      fileName: true,
      fileUrl: true,
      fileSize: true,
      signedDate: true,
      createdAt: true,
      uploadedBy: {
        select: {
          id: true,
          displayName: true,
        },
      },
    },
  },
};

/**
 * GET /api/v1/crm/documents
 * Supports:
 *  - Central list: ?documentType=&status=&search=&includeSuperseded=true|false
 *  - Account 360 rollup: ?accountId=<id> (returns direct Account docs + rolled-up Deal docs)
 *  - Deal room: ?dealId=<id>&includeAccountInherited=true (returns Deal docs + inherited Account-level agreements)
 */
export async function getCrmDocuments(req: Request, res: Response): Promise<void> {
  try {
    const tenantId = (req.user || req.tenantContext)?.tenantId;
    if (!tenantId) {
      res.status(401).json({ error: 'Unauthorized: Missing tenant context.' });
      return;
    }

    const accountId = typeof req.query.accountId === 'string' && req.query.accountId.trim()
      ? req.query.accountId.trim()
      : undefined;
    const dealId = typeof req.query.dealId === 'string' && req.query.dealId.trim()
      ? req.query.dealId.trim()
      : undefined;
    const documentType = typeof req.query.documentType === 'string' && req.query.documentType.trim()
      ? req.query.documentType.trim()
      : undefined;
    const status = typeof req.query.status === 'string' && req.query.status.trim()
      ? req.query.status.trim()
      : undefined;
    const search = typeof req.query.search === 'string' && req.query.search.trim()
      ? req.query.search.trim()
      : undefined;
    const includeSuperseded = req.query.includeSuperseded === 'true';
    const includeAccountInherited = req.query.includeAccountInherited === 'true';

    const where: any = { tenantId };

    if (documentType && documentType !== 'all') {
      where.documentType = documentType;
    }
    if (status && status !== 'all') {
      where.status = status;
    } else if (!includeSuperseded) {
      where.status = { not: 'superseded' };
    }

    if (dealId) {
      where.dealId = dealId;
    } else if (accountId) {
      // Bidirectional visibility: Account view shows direct Account docs AND docs linked to any Deal under this Account
      where.OR = [
        { accountId },
        { deal: { accountId, tenantId } },
      ];
    }

    if (search) {
      const searchFilter = {
        OR: [
          { title: { contains: search, mode: 'insensitive' } },
          { documentNumber: { contains: search, mode: 'insensitive' } },
          { fileName: { contains: search, mode: 'insensitive' } },
          { signatoryName: { contains: search, mode: 'insensitive' } },
          { notes: { contains: search, mode: 'insensitive' } },
        ],
      };
      if (where.OR) {
        where.AND = [{ OR: where.OR }, searchFilter];
        delete where.OR;
      } else {
        where.AND = [searchFilter];
      }
    }

    const result = await withTenantTx(tenantId, async (tx, canonicalTenantId) => {
      const txWhere: any = { ...where, tenantId: canonicalTenantId };
      if (txWhere.OR && Array.isArray(txWhere.OR)) {
        txWhere.OR = txWhere.OR.map((clause: any) =>
          clause.deal ? { deal: { ...clause.deal, tenantId: canonicalTenantId } } : clause
        );
      }
      if (txWhere.AND && Array.isArray(txWhere.AND)) {
        txWhere.AND = txWhere.AND.map((entry: any) =>
          entry.OR && Array.isArray(entry.OR)
            ? {
                OR: entry.OR.map((clause: any) =>
                  clause.deal ? { deal: { ...clause.deal, tenantId: canonicalTenantId } } : clause
                ),
              }
            : entry
        );
      }

      const documents = await tx.crmDocument.findMany({
        where: txWhere,
        include: DOCUMENT_INCLUDE,
        orderBy: [{ updatedAt: 'desc' }, { createdAt: 'desc' }],
      });

      // If viewing a Deal and requested inherited Account agreements, fetch Account-level docs (dealId: null)
      if (dealId && includeAccountInherited) {
        let resolvedAccountId = accountId;
        if (!resolvedAccountId) {
          const deal = await tx.deal.findFirst({
            where: { id: dealId, tenantId: canonicalTenantId },
            select: { accountId: true },
          });
          resolvedAccountId = deal?.accountId;
        }

        const inheritedAccountDocuments = resolvedAccountId
          ? await tx.crmDocument.findMany({
              where: {
                tenantId: canonicalTenantId,
                accountId: resolvedAccountId,
                dealId: null,
                status: { not: 'superseded' },
              },
              include: DOCUMENT_INCLUDE,
              orderBy: [{ updatedAt: 'desc' }],
            })
          : [];

        return { documents, inheritedAccountDocuments };
      }

      return documents;
    });

    res.json(result);
  } catch (err: any) {
    console.error('[crmDocumentController] getCrmDocuments error:', err);
    res.status(500).json({
      error: 'Failed to load CRM documentation.',
      ...(process.env.NODE_ENV === 'development' ? { details: err.message } : {}),
    });
  }
}

/**
 * GET /api/v1/crm/documents/:id
 */
export async function getCrmDocumentById(req: Request, res: Response): Promise<void> {
  try {
    const tenantId = (req.user || req.tenantContext)?.tenantId;
    if (!tenantId) {
      res.status(401).json({ error: 'Unauthorized: Missing tenant context.' });
      return;
    }

    const doc = await withTenantTx(tenantId, (tx, canonicalTenantId) =>
      tx.crmDocument.findFirst({
        where: { id: req.params.id, tenantId: canonicalTenantId },
        include: DOCUMENT_INCLUDE,
      })
    );

    if (!doc) {
      res.status(404).json({ error: 'Document not found.' });
      return;
    }

    res.json(doc);
  } catch (err: any) {
    res.status(500).json({
      error: 'Failed to load document.',
      ...(process.env.NODE_ENV === 'development' ? { details: err.message } : {}),
    });
  }
}

/**
 * POST /api/v1/crm/documents/presign-upload
 * Returns S3 pre-signed PUT URL if S3 is configured, otherwise instructs client to use local raw upload fallback.
 */
export async function presignCrmDocumentUpload(req: Request, res: Response): Promise<void> {
  try {
    const tenantId = (req.user || req.tenantContext)?.tenantId;
    if (!tenantId) {
      res.status(401).json({ error: 'Unauthorized: Missing tenant context.' });
      return;
    }

    const fileName = String(req.body?.fileName || '').trim();
    const contentType = String(req.body?.contentType || 'application/octet-stream').trim();
    const fileSize = Number(req.body?.fileSize || 0);

    if (!fileName) {
      res.status(400).json({ error: 'fileName is required.' });
      return;
    }
    if (fileSize > MAX_UPLOAD_BYTES) {
      res.status(413).json({ error: 'File exceeds maximum allowed size of 25 MB.' });
      return;
    }

    const sanitizedName = sanitizeFilename(fileName);

    if (hasConfiguredS3()) {
      const presigned = await createPresignedUploadUrl({
        tenantId,
        module: 'crm_documents',
        filename: sanitizedName,
        contentType,
      });

      res.json({
        mode: 's3',
        uploadUrl: presigned.url,
        storageKey: presigned.key,
        fileName: sanitizedName,
        requiredHeaders: presigned.requiredHeaders || { 'content-type': contentType },
        expiresAt: presigned.expiresAt,
      });
      return;
    }

    if (process.env.NODE_ENV === 'production') {
      res.status(503).json({
        error: 'S3/R2 object storage must be configured in production; local container disk uploads are disabled.',
      });
      return;
    }

    const storageKey = buildTenantStorageKey(tenantId, 'crm_documents', sanitizedName);
    res.json({
      mode: 'local',
      uploadUrl: '/crm/documents/upload-raw',
      storageKey,
      fileName: sanitizedName,
    });
  } catch (err: any) {
    console.error('[crmDocumentController] presignCrmDocumentUpload error:', err);
    res.status(400).json({ error: err.message || 'Failed to prepare file upload.' });
  }
}

/**
 * POST /api/v1/crm/documents/upload-raw
 * Local development / non-S3 tenant-isolated file upload endpoint.
 */
export async function uploadCrmDocumentRaw(req: Request, res: Response): Promise<void> {
  try {
    const tenantId = (req.user || req.tenantContext)?.tenantId;
    if (!tenantId) {
      res.status(401).json({ error: 'Unauthorized: Missing tenant context.' });
      return;
    }

    if (process.env.NODE_ENV === 'production') {
      res.status(503).json({
        error: 'S3/R2 object storage must be configured in production; local container disk uploads are disabled.',
      });
      return;
    }

    const rawFileNameHeader = req.headers['x-file-name'];
    const rawFileName = Array.isArray(rawFileNameHeader)
      ? rawFileNameHeader[0]
      : String(rawFileNameHeader || 'document.bin');
    const decodedFileName = decodeURIComponent(rawFileName);
    const mimeType = String(req.headers['content-type'] || 'application/octet-stream').split(';')[0].trim();

    const buffer = Buffer.isBuffer(req.body) ? req.body : Buffer.from([]);
    if (buffer.length === 0) {
      res.status(400).json({ error: 'Empty file payload.' });
      return;
    }
    if (buffer.length > MAX_UPLOAD_BYTES) {
      res.status(413).json({ error: 'File exceeds maximum allowed size of 25 MB.' });
      return;
    }

    const sanitizedName = sanitizeFilename(decodedFileName);
    const storageKey = buildTenantStorageKey(tenantId, 'crm_documents', sanitizedName);
    const targetPath = resolveLocalStoragePath(tenantId, storageKey);

    await fs.mkdir(path.dirname(targetPath), { recursive: true });
    await fs.writeFile(targetPath, buffer);

    res.status(201).json({
      storageMode: 'local',
      storageKey,
      fileName: sanitizedName,
      fileSize: buffer.length,
      mimeType,
    });
  } catch (err: any) {
    console.error('[crmDocumentController] uploadCrmDocumentRaw error:', err);
    res.status(400).json({ error: err.message || 'Failed to upload document file.' });
  }
}

/**
 * GET /api/v1/crm/documents/:id/download
 * Streams local file or returns S3 pre-signed download URL / validated external URL.
 */
export async function downloadCrmDocument(req: Request, res: Response): Promise<void> {
  try {
    const tenantId = (req.user || req.tenantContext)?.tenantId;
    if (!tenantId) {
      res.status(401).json({ error: 'Unauthorized: Missing tenant context.' });
      return;
    }

    const doc = await withTenantTx(tenantId, (tx, canonicalTenantId) =>
      tx.crmDocument.findFirst({
        where: { id: req.params.id, tenantId: canonicalTenantId },
      })
    );

    if (!doc) {
      res.status(404).json({ error: 'Document not found.' });
      return;
    }

    const requestedInline = req.query.inline === '1' || req.query.inline === 'true';
    const normalizedMime = (doc.mimeType || 'application/octet-stream').split(';')[0].trim().toLowerCase();
    const allowInline = requestedInline && SAFE_INLINE_MIME_TYPES.has(normalizedMime);

    if (doc.storageMode === 's3' && doc.storageKey) {
      const presigned = await createPresignedDownloadUrl({
        tenantId,
        key: doc.storageKey,
        responseContentDisposition: allowInline ? 'inline' : 'attachment',
      });
      res.json({
        mode: 's3',
        url: presigned.url,
        fileName: doc.fileName || `${doc.documentNumber}.pdf`,
        expiresAt: presigned.expiresAt,
      });
      return;
    }

    if (doc.storageMode === 'local' && doc.storageKey) {
      const filePath = resolveLocalStoragePath(tenantId, doc.storageKey);
      try {
        await fs.access(filePath);
      } catch {
        res.status(404).json({ error: 'Stored file not found on server.' });
        return;
      }

      const safeDownloadName = sanitizeFilename(doc.fileName || `${doc.documentNumber}.bin`);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Type', SAFE_INLINE_MIME_TYPES.has(normalizedMime) ? normalizedMime : 'application/octet-stream');
      res.setHeader(
        'Content-Disposition',
        `${allowInline ? 'inline' : 'attachment'}; filename="${safeDownloadName}"`
      );
      const data = await fs.readFile(filePath);
      res.send(data);
      return;
    }

    if (doc.fileUrl && isSafeExternalUrl(doc.fileUrl)) {
      res.json({
        mode: 'external',
        url: doc.fileUrl,
        fileName: doc.fileName || doc.title,
      });
      return;
    }

    res.status(404).json({ error: 'No downloadable file or external link is attached to this document.' });
  } catch (err: any) {
    console.error('[crmDocumentController] downloadCrmDocument error:', err);
    res.status(500).json({ error: err.message || 'Failed to download document.' });
  }
}

/**
 * POST /api/v1/crm/documents
 */
export async function createCrmDocument(req: Request, res: Response): Promise<void> {
  try {
    const tenantId = (req.user || req.tenantContext)?.tenantId;
    const userId = req.user?.userId;
    if (!tenantId || !userId) {
      res.status(401).json({ error: 'Unauthorized: Missing authenticated user or tenant context.' });
      return;
    }

    const parsed = createDocumentSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid document payload.',
        issues: parsed.error.issues,
      });
      return;
    }

    const input = parsed.data;
    if (input.storageMode === 'external' && input.fileUrl && !isSafeExternalUrl(input.fileUrl)) {
      res.status(400).json({ error: 'External URL must begin with http:// or https://.' });
      return;
    }

    if ((input.storageMode === 's3' || input.storageMode === 'local') && input.storageKey) {
      assertTenantKeyNamespace(tenantId, input.storageKey);
    }

    const documentNumber = await nextAutoNumber(tenantId, 'documentation').catch(
      () => `DOC-${Date.now().toString().slice(-5)}`
    );

    const effectiveDate = parseOptionalDate(input.effectiveDate) ?? null;
    const expiryDate = parseOptionalDate(input.expiryDate) ?? null;
    let signedDate = parseOptionalDate(input.signedDate) ?? null;
    if (input.status === 'signed' && !signedDate) {
      signedDate = new Date();
    }

    const outcome = await withTenantTx(tenantId, async (tx, canonicalTenantId) => {
      let accountId = input.accountId || null;
      const dealId = input.dealId || null;

      // Validate Deal ownership & auto-link parent Account if omitted
      if (dealId) {
        const deal = await tx.deal.findFirst({
          where: { id: dealId, tenantId: canonicalTenantId },
          select: { id: true, accountId: true },
        });
        if (!deal) {
          return { errorStatus: 404, error: 'Linked deal not found in tenant.' };
        }
        if (!accountId) {
          accountId = deal.accountId;
        }
      }

      if (accountId) {
        const account = await tx.account.findFirst({
          where: { id: accountId, tenantId: canonicalTenantId },
          select: { id: true },
        });
        if (!account) {
          return { errorStatus: 404, error: 'Linked account not found in tenant.' };
        }
      }

      const created = await tx.crmDocument.create({
        data: {
          tenantId: canonicalTenantId,
          documentNumber,
          title: input.title,
          documentType: input.documentType,
          status: input.status,
          version: input.version || '1.0',
          accountId,
          dealId,
          storageMode: input.storageMode,
          storageKey: input.storageKey || null,
          fileName: input.fileName || null,
          fileUrl: input.fileUrl || null,
          mimeType: input.mimeType || null,
          fileSize: input.fileSize || 0,
          effectiveDate,
          expiryDate,
          signedDate,
          signatoryName: input.signatoryName || null,
          signatoryEmail: input.signatoryEmail || null,
          internalSignatory: input.internalSignatory || null,
          notes: input.notes || null,
          uploadedById: userId,
        },
        include: DOCUMENT_INCLUDE,
      });

      return { created };
    });

    if ('errorStatus' in outcome) {
      res.status(outcome.errorStatus!).json({ error: outcome.error });
      return;
    }

    res.status(201).json(outcome.created);
  } catch (err: any) {
    console.error('[crmDocumentController] createCrmDocument error:', err);
    res.status(400).json({ error: err.message || 'Failed to create document.' });
  }
}

/**
 * POST /api/v1/crm/documents/:id/revisions
 * Uploads a new revision of an existing document and marks the previous version as superseded.
 */
export async function createCrmDocumentRevision(req: Request, res: Response): Promise<void> {
  try {
    const tenantId = (req.user || req.tenantContext)?.tenantId;
    const userId = req.user?.userId;
    if (!tenantId || !userId) {
      res.status(401).json({ error: 'Unauthorized: Missing authenticated user or tenant context.' });
      return;
    }

    const parsed = updateDocumentSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid revision payload.',
        issues: parsed.error.issues,
      });
      return;
    }

    const input = parsed.data;
    const outcome = await withTenantTx(tenantId, async (tx, canonicalTenantId) => {
      const existing = await tx.crmDocument.findFirst({
        where: { id: req.params.id, tenantId: canonicalTenantId },
      });

      if (!existing) {
        return { errorStatus: 404, error: 'Original document not found.' };
      }

      const nextVersion = input.version?.trim() || bumpVersionString(existing.version);
      const storageMode = input.storageMode || existing.storageMode;

      if (storageMode === 'external' && input.fileUrl && !isSafeExternalUrl(input.fileUrl)) {
        return { errorStatus: 400, error: 'External URL must begin with http:// or https://.' };
      }
      if ((storageMode === 's3' || storageMode === 'local') && input.storageKey) {
        assertTenantKeyNamespace(canonicalTenantId, input.storageKey);
      }

      const targetDealId = input.dealId !== undefined ? input.dealId || null : existing.dealId;
      let targetAccountId = input.accountId !== undefined ? input.accountId || null : existing.accountId;

      if (input.dealId) {
        const deal = await tx.deal.findFirst({
          where: { id: input.dealId, tenantId: canonicalTenantId },
          select: { id: true, accountId: true },
        });
        if (!deal) {
          return { errorStatus: 404, error: 'Linked deal not found in tenant.' };
        }
        if (input.accountId === undefined && !targetAccountId) {
          targetAccountId = deal.accountId;
        }
      }

      if (input.accountId) {
        const account = await tx.account.findFirst({
          where: { id: input.accountId, tenantId: canonicalTenantId },
          select: { id: true },
        });
        if (!account) {
          return { errorStatus: 404, error: 'Linked account not found in tenant.' };
        }
      }

      const nextStatus = input.status || 'draft';
      const effectiveDate =
        input.effectiveDate !== undefined ? parseOptionalDate(input.effectiveDate) ?? null : existing.effectiveDate;
      const expiryDate =
        input.expiryDate !== undefined ? parseOptionalDate(input.expiryDate) ?? null : existing.expiryDate;
      let signedDate =
        input.signedDate !== undefined ? parseOptionalDate(input.signedDate) ?? null : null;
      if (nextStatus === 'signed' && !signedDate) {
        signedDate = new Date();
      }

      const rootParentId = existing.parentDocumentId || existing.id;

      await tx.crmDocument.update({
        where: { id: existing.id },
        data: { status: 'superseded' },
      });

      const newRevision = await tx.crmDocument.create({
        data: {
          tenantId: canonicalTenantId,
          documentNumber: existing.documentNumber,
          title: input.title || existing.title,
          documentType: input.documentType || existing.documentType,
          status: nextStatus,
          version: nextVersion,
          parentDocumentId: rootParentId,
          accountId: targetAccountId,
          dealId: targetDealId,
          storageMode,
          storageKey: input.storageKey !== undefined ? input.storageKey : existing.storageKey,
          fileName: input.fileName !== undefined ? input.fileName : existing.fileName,
          fileUrl: input.fileUrl !== undefined ? input.fileUrl : existing.fileUrl,
          mimeType: input.mimeType !== undefined ? input.mimeType : existing.mimeType,
          fileSize: input.fileSize !== undefined ? input.fileSize : existing.fileSize,
          effectiveDate,
          expiryDate,
          signedDate,
          signatoryName: input.signatoryName !== undefined ? input.signatoryName : existing.signatoryName,
          signatoryEmail: input.signatoryEmail !== undefined ? input.signatoryEmail : existing.signatoryEmail,
          internalSignatory:
            input.internalSignatory !== undefined ? input.internalSignatory : existing.internalSignatory,
          notes: input.notes !== undefined ? input.notes : existing.notes,
          uploadedById: userId,
        },
        include: DOCUMENT_INCLUDE,
      });

      return { newRevision };
    });

    if ('errorStatus' in outcome) {
      res.status(outcome.errorStatus!).json({ error: outcome.error });
      return;
    }

    res.status(201).json(outcome.newRevision);
  } catch (err: any) {
    console.error('[crmDocumentController] createCrmDocumentRevision error:', err);
    res.status(400).json({ error: err.message || 'Failed to create document revision.' });
  }
}

/**
 * PUT /api/v1/crm/documents/:id
 */
export async function updateCrmDocument(req: Request, res: Response): Promise<void> {
  try {
    const tenantId = (req.user || req.tenantContext)?.tenantId;
    if (!tenantId) {
      res.status(401).json({ error: 'Unauthorized: Missing tenant context.' });
      return;
    }

    const parsed = updateDocumentSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid update payload.',
        issues: parsed.error.issues,
      });
      return;
    }

    const input = parsed.data;
    const outcome = await withTenantTx(tenantId, async (tx, canonicalTenantId) => {
      const existing = await tx.crmDocument.findFirst({
        where: { id: req.params.id, tenantId: canonicalTenantId },
      });
      if (!existing) {
        return { errorStatus: 404, error: 'Document not found.' };
      }

      const data: Record<string, any> = {};

      if (input.title !== undefined) data.title = input.title;
      if (input.documentType !== undefined) data.documentType = input.documentType;
      if (input.status !== undefined) data.status = input.status;
      if (input.version !== undefined) data.version = input.version;
      if (input.accountId !== undefined) data.accountId = input.accountId || null;
      if (input.dealId !== undefined) data.dealId = input.dealId || null;
      if (input.storageMode !== undefined) data.storageMode = input.storageMode;
      if (input.storageKey !== undefined) {
        if (input.storageKey) assertTenantKeyNamespace(canonicalTenantId, input.storageKey);
        data.storageKey = input.storageKey || null;
      }
      if (input.fileName !== undefined) data.fileName = input.fileName || null;
      if (input.fileUrl !== undefined) {
        if (input.fileUrl && !isSafeExternalUrl(input.fileUrl)) {
          return { errorStatus: 400, error: 'External URL must begin with http:// or https://.' };
        }
        data.fileUrl = input.fileUrl || null;
      }
      if (input.mimeType !== undefined) data.mimeType = input.mimeType || null;
      if (input.fileSize !== undefined) data.fileSize = input.fileSize;
      if (input.effectiveDate !== undefined) data.effectiveDate = parseOptionalDate(input.effectiveDate);
      if (input.expiryDate !== undefined) data.expiryDate = parseOptionalDate(input.expiryDate);
      if (input.signedDate !== undefined) data.signedDate = parseOptionalDate(input.signedDate);
      if (input.status === 'signed' && !existing.signedDate && data.signedDate === undefined) {
        data.signedDate = new Date();
      }
      if (input.signatoryName !== undefined) data.signatoryName = input.signatoryName || null;
      if (input.signatoryEmail !== undefined) data.signatoryEmail = input.signatoryEmail || null;
      if (input.internalSignatory !== undefined) data.internalSignatory = input.internalSignatory || null;
      if (input.notes !== undefined) data.notes = input.notes || null;

      // Always verify tenant ownership on newly supplied dealId / accountId
      if (data.dealId) {
        const deal = await tx.deal.findFirst({
          where: { id: data.dealId, tenantId: canonicalTenantId },
          select: { id: true, accountId: true },
        });
        if (!deal) {
          return { errorStatus: 404, error: 'Linked deal not found in tenant.' };
        }
        if (data.accountId === undefined && !existing.accountId) {
          data.accountId = deal.accountId;
        }
      }

      if (data.accountId) {
        const account = await tx.account.findFirst({
          where: { id: data.accountId, tenantId: canonicalTenantId },
          select: { id: true },
        });
        if (!account) {
          return { errorStatus: 404, error: 'Linked account not found in tenant.' };
        }
      }

      const updated = await tx.crmDocument.update({
        where: { id: existing.id },
        data,
        include: DOCUMENT_INCLUDE,
      });

      return { updated };
    });

    if ('errorStatus' in outcome) {
      res.status(outcome.errorStatus!).json({ error: outcome.error });
      return;
    }

    res.json(outcome.updated);
  } catch (err: any) {
    console.error('[crmDocumentController] updateCrmDocument error:', err);
    res.status(400).json({ error: err.message || 'Failed to update document.' });
  }
}

/**
 * DELETE /api/v1/crm/documents/:id
 */
export async function deleteCrmDocument(req: Request, res: Response): Promise<void> {
  try {
    const tenantId = (req.user || req.tenantContext)?.tenantId;
    if (!tenantId) {
      res.status(401).json({ error: 'Unauthorized: Missing tenant context.' });
      return;
    }

    const existing = await withTenantTx(tenantId, async (tx, canonicalTenantId) => {
      const doc = await tx.crmDocument.findFirst({
        where: { id: req.params.id, tenantId: canonicalTenantId },
      });
      if (!doc) {
        return null;
      }
      await tx.crmDocument.delete({ where: { id: doc.id } });
      return doc;
    });
    if (!existing) {
      res.status(404).json({ error: 'Document not found.' });
      return;
    }

    // Best-effort cleanup of local file on disk
    if (existing.storageMode === 'local' && existing.storageKey) {
      try {
        const filePath = resolveLocalStoragePath(tenantId, existing.storageKey);
        await fs.unlink(filePath);
      } catch {
        // Ignore if file already removed
      }
    }

    res.json({ deleted: true, id: existing.id });
  } catch (err: any) {
    console.error('[crmDocumentController] deleteCrmDocument error:', err);
    res.status(500).json({ error: 'Failed to delete document.' });
  }
}
