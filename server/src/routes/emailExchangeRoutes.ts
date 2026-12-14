import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { withPopiaRlsTx } from '../utils/popiaTenantRls.js';
import { enqueueEmailSyncJob } from '../queues/index.js';
import {
  discoverEmailProvider,
  encryptEmailCredentials,
  generateAiDraftReplyForThread,
  sendThreadedReply,
} from '../modules/emailExchange/index.js';

export const emailExchangeRouter = Router();

const connectAccountSchema = z.object({
  provider: z.enum(['GOOGLE', 'MICROSOFT', 'IMAP_SMTP']),
  emailAddress: z.string().email(),
  displayName: z.string().trim().max(120).optional(),
  defaultVisibility: z.enum(['SHARED', 'PRIVATE']).default('SHARED'),
  credentials: z.record(z.any()),
});

const replySchema = z.object({
  bodyText: z.string().trim().min(1),
  bodyHtml: z.string().optional(),
  toAddresses: z.array(z.string().email()).optional(),
  ccAddresses: z.array(z.string().email()).optional(),
  subject: z.string().trim().max(300).optional(),
  skipExternalTransport: z.boolean().optional(),
});

const visibilitySchema = z.object({
  isPrivate: z.boolean(),
});

/**
 * GET /api/v1/email-exchange/discover?email={user.email}
 * DNS MX auto-discovery for Google Workspace, Microsoft 365, or SA cPanel IMAP/SMTP.
 */
emailExchangeRouter.get('/discover', async (req: Request, res: Response) => {
  try {
    const emailParam =
      (typeof req.query.email === 'string' && req.query.email.trim()) ||
      req.user?.email ||
      '';

    if (!emailParam || !emailParam.includes('@')) {
      res.status(400).json({ error: 'A valid email query parameter is required.' });
      return;
    }

    const result = await discoverEmailProvider(emailParam);
    res.json(result);
  } catch (err: any) {
    res.status(400).json({
      error: err.message || 'Failed to discover email provider from MX records.',
    });
  }
});

/**
 * GET /api/v1/email-exchange/accounts
 * List connected business email accounts for the authenticated user.
 */
emailExchangeRouter.get('/accounts', async (req: Request, res: Response) => {
  try {
    const tenantId = req.user!.tenantId;
    const userId = req.user!.userId;

    const accounts = await withPopiaRlsTx(tenantId, (tx, tenantUuid) =>
      tx.userEmailAccount.findMany({
        where: { tenantId: tenantUuid, userId },
        select: {
          id: true,
          provider: true,
          emailAddress: true,
          displayName: true,
          defaultVisibility: true,
          isActive: true,
          lastSyncedAt: true,
          createdAt: true,
        },
        orderBy: { createdAt: 'desc' },
      })
    );

    res.json({ accounts });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to load connected email accounts.' });
  }
});

/**
 * POST /api/v1/email-exchange/accounts
 * Connect or update a user's registered business email account with AES-256-GCM credentials.
 */
emailExchangeRouter.post('/accounts', async (req: Request, res: Response) => {
  try {
    const parsed = connectAccountSchema.safeParse(req.body || {});
    if (!parsed.success) {
      res.status(400).json({
        error: 'Invalid email account configuration.',
        details: parsed.error.flatten(),
      });
      return;
    }

    const tenantId = req.user!.tenantId;
    const userId = req.user!.userId;
    const { provider, emailAddress, displayName, defaultVisibility, credentials } = parsed.data;
    const encryptedCredentials = encryptEmailCredentials(credentials);

    const account = await withPopiaRlsTx(tenantId, (tx, tenantUuid) =>
      tx.userEmailAccount.upsert({
        where: {
          tenantId_userId_emailAddress: {
            tenantId: tenantUuid,
            userId,
            emailAddress: emailAddress.toLowerCase(),
          },
        },
        create: {
          tenantId: tenantUuid,
          userId,
          provider,
          emailAddress: emailAddress.toLowerCase(),
          displayName: displayName || null,
          encryptedCredentials,
          defaultVisibility,
          isActive: true,
        },
        update: {
          provider,
          displayName: displayName || null,
          encryptedCredentials,
          defaultVisibility,
          isActive: true,
        },
        select: {
          id: true,
          provider: true,
          emailAddress: true,
          displayName: true,
          defaultVisibility: true,
          isActive: true,
          lastSyncedAt: true,
        },
      })
    );

    res.status(201).json({ account });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to connect email account.' });
  }
});

/**
 * POST /api/v1/email-exchange/accounts/:id/sync
 * Enqueue an immediate BullMQ inbound mailbox sync job.
 */
emailExchangeRouter.post('/accounts/:id/sync', async (req: Request, res: Response) => {
  try {
    const tenantId = req.user!.tenantId;
    const userEmailAccountId = req.params.id;

    await enqueueEmailSyncJob({
      type: 'sync_mailbox',
      tenantId,
      userEmailAccountId,
    });

    res.status(202).json({ queued: true, userEmailAccountId });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to enqueue mailbox sync.' });
  }
});

/**
 * GET /api/v1/email-exchange/needs-reply
 * Unanswered client threads (`needsReply: true`) visible to the current user,
 * ordered oldest-first so longest-waiting clients surface at the top.
 */
emailExchangeRouter.get('/needs-reply', async (req: Request, res: Response) => {
  try {
    const tenantId = req.user!.tenantId;
    const userId = req.user!.userId;

    const threads = await withPopiaRlsTx(tenantId, (tx, tenantUuid) =>
      tx.emailThread.findMany({
        where: {
          tenantId: tenantUuid,
          needsReply: true,
          OR: [{ isPrivate: false }, { ownerUserId: userId }],
        },
        include: {
          messages: {
            orderBy: { sentOrReceivedAt: 'desc' },
            take: 1,
            include: { contacts: true },
          },
        },
        orderBy: { lastMessageAt: 'asc' },
        take: 50,
      })
    );

    res.json({ count: threads.length, threads });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to load Needs Reply inbox.' });
  }
});

/**
 * GET /api/v1/email-exchange/threads?contactId=&accountId=&dealId=
 * Threaded CRM email conversations for Contact, Account, or Deal 360 views.
 */
emailExchangeRouter.get('/threads', async (req: Request, res: Response) => {
  try {
    const tenantId = req.user!.tenantId;
    const userId = req.user!.userId;
    const contactId = typeof req.query.contactId === 'string' ? req.query.contactId.trim() : '';
    const accountId = typeof req.query.accountId === 'string' ? req.query.accountId.trim() : '';
    const dealId = typeof req.query.dealId === 'string' ? req.query.dealId.trim() : '';

    const threads = await withPopiaRlsTx(tenantId, (tx, tenantUuid) =>
      tx.emailThread.findMany({
        where: {
          tenantId: tenantUuid,
          OR: [{ isPrivate: false }, { ownerUserId: userId }],
          ...(accountId ? { accountId } : {}),
          ...(dealId ? { dealId } : {}),
          ...(contactId
            ? {
                messages: {
                  some: {
                    contacts: {
                      some: { contactId },
                    },
                  },
                },
              }
            : {}),
        },
        include: {
          messages: {
            orderBy: { sentOrReceivedAt: 'asc' },
            include: { contacts: true },
          },
        },
        orderBy: { lastMessageAt: 'desc' },
        take: 50,
      })
    );

    res.json({ threads });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to load email threads.' });
  }
});

/**
 * PATCH /api/v1/email-exchange/threads/:threadId/visibility
 * Toggle `Private / Team Visible` on a CRM email thread.
 */
emailExchangeRouter.patch('/threads/:threadId/visibility', async (req: Request, res: Response) => {
  try {
    const parsed = visibilitySchema.safeParse(req.body || {});
    if (!parsed.success) {
      res.status(400).json({ error: 'isPrivate boolean is required.' });
      return;
    }

    const tenantId = req.user!.tenantId;
    const userId = req.user!.userId;
    const isAdmin = Boolean(req.user!.isTenantAdmin);
    const { threadId } = req.params;

    const updated = await withPopiaRlsTx(tenantId, async (tx, tenantUuid) => {
      const existing = await tx.emailThread.findFirst({
        where: { id: threadId, tenantId: tenantUuid },
      });
      if (!existing) return null;
      if (existing.ownerUserId !== userId && !isAdmin) {
        throw Object.assign(
          new Error('Only the thread owner or a Tenant Admin may change thread visibility.'),
          { status: 403 }
        );
      }
      return tx.emailThread.update({
        where: { id: existing.id },
        data: { isPrivate: parsed.data.isPrivate },
      });
    });

    if (!updated) {
      res.status(404).json({ error: 'Email thread not found.' });
      return;
    }

    res.json({ thread: updated });
  } catch (err: any) {
    res.status(err.status || 500).json({ error: err.message || 'Failed to update visibility.' });
  }
});

/**
 * POST /api/v1/email-exchange/threads/:threadId/reply
 * Send an outbound RFC 5322 threaded reply and clear `EmailThread.needsReply`.
 */
emailExchangeRouter.post('/threads/:threadId/reply', async (req: Request, res: Response) => {
  try {
    const parsed = replySchema.safeParse(req.body || {});
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid reply payload.', details: parsed.error.flatten() });
      return;
    }

    const result = await sendThreadedReply({
      tenantId: req.user!.tenantId,
      userId: req.user!.userId,
      threadId: req.params.threadId,
      ...parsed.data,
    });

    res.status(201).json(result);
  } catch (err: any) {
    const status = err.message?.includes('not found') ? 404 : 400;
    res.status(status).json({ error: err.message || 'Failed to send threaded email reply.' });
  }
});

/**
 * POST /api/v1/email-exchange/threads/:threadId/ai-draft
 * Generate a 1-click AI draft reply unconditionally routed through `piiRedactor`.
 */
emailExchangeRouter.post('/threads/:threadId/ai-draft', async (req: Request, res: Response) => {
  try {
    const tone =
      req.body?.tone === 'concise' || req.body?.tone === 'friendly'
        ? req.body.tone
        : 'professional';

    const draft = await generateAiDraftReplyForThread({
      tenantId: req.user!.tenantId,
      userId: req.user!.userId,
      threadId: req.params.threadId,
      tone,
    });

    res.json(draft);
  } catch (err: any) {
    const status = err.message?.includes('not found') ? 404 : 500;
    res.status(status).json({ error: err.message || 'Failed to generate AI draft reply.' });
  }
});

export default emailExchangeRouter;
