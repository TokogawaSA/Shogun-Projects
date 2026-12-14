import crypto from 'node:crypto';
import { prisma } from '../../config/db.js';
import { withTenantTx } from '../../utils/tenantTx.js';
import { withPopiaRlsTx } from '../../utils/popiaTenantRls.js';
import { broadcastToTenant } from '../../socket.js';
import { appendPopiaAuditLog } from '../../services/popiaDsrService.js';
import { piiRedactor } from '../../mcp/piiRedactor.js';
import {
  createEmailExchangeAdapter,
  type EmailExchangeAdapter,
  type NormalizedInboundEmail,
} from './adapters.js';
import { decryptEmailCredentials, type EmailAccountCredentials } from './emailCrypto.js';
import type { EmailExchangeProvider } from './mxDiscoveryService.js';

// ============================================================================
// 1. ADDRESS NORMALIZATION, SUBJECT NORMALIZATION & HTML SANITIZATION
// ============================================================================

export function extractPureEmailAddress(raw: string): string {
  const trimmed = (raw || '').trim();
  const angleMatch = trimmed.match(/<([^>]+)>/);
  const candidate = angleMatch ? angleMatch[1] : trimmed;
  return candidate.trim().toLowerCase();
}

export function normalizeEmailSubject(subject: string): string {
  return (subject || '')
    .replace(/^(?:(?:re|fwd|fw|aw)\s*:\s*)+/gi, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export function sanitizeEmailHtml(html: string | null | undefined): string | null {
  if (!html) return null;
  return html
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/<iframe[\s\S]*?>[\s\S]*?<\/iframe>/gi, '')
    .replace(/<style[\s\S]*?>[\s\S]*?<\/style>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/javascript:/gi, '');
}

/**
 * Internal-Domain Privacy Guard:
 * Returns `true` when EVERY participant (`from`, `to`, `cc`) belongs to the tenant's
 * corporate domain(s), ensuring internal colleague-to-colleague emails (HR, payroll, admin)
 * never leak onto CRM timelines.
 */
export function isInternalOnlyEmail(params: {
  fromAddress: string;
  toAddresses: string[];
  ccAddresses?: string[];
  corporateDomains: string[];
}): boolean {
  const allowedCorporate = new Set(
    params.corporateDomains
      .map((d) =>
        (d || '')
          .trim()
          .toLowerCase()
          .replace(/^https?:\/\//, '')
          .replace(/^www\./, '')
          .split('/')[0]
      )
      .filter(Boolean)
  );

  if (allowedCorporate.size === 0) return false;

  const allParticipants = [
    params.fromAddress,
    ...(params.toAddresses || []),
    ...(params.ccAddresses || []),
  ]
    .map(extractPureEmailAddress)
    .filter((addr) => addr.includes('@'));

  if (allParticipants.length === 0) return false;

  return allParticipants.every((addr) => {
    const domain = addr.split('@')[1]?.toLowerCase() || '';
    return allowedCorporate.has(domain);
  });
}

/**
 * Resolve tenant corporate domain(s) from SystemConfig.companyDetails.domain + user mailbox domain.
 */
export async function resolveTenantCorporateDomains(
  tenantId: string,
  mailboxEmail?: string,
  extraDomains?: string[]
): Promise<string[]> {
  const domains = new Set<string>();

  if (mailboxEmail && mailboxEmail.includes('@')) {
    domains.add(extractPureEmailAddress(mailboxEmail).split('@')[1]);
  }

  if (extraDomains) {
    for (const d of extraDomains) {
      if (d) domains.add(d.toLowerCase().trim());
    }
  }

  try {
    const sysConfig = await prisma.systemConfig.findUnique({
      where: { tenantId },
      select: { companyDetails: true },
    });
    const details = sysConfig?.companyDetails as Record<string, any> | null;
    if (details?.domain && typeof details.domain === 'string') {
      const cleaned = details.domain
        .trim()
        .toLowerCase()
        .replace(/^https?:\/\//, '')
        .replace(/^www\./, '')
        .split('/')[0];
      if (cleaned) domains.add(cleaned);
    }
  } catch {
    // Non-blocking fallback
  }

  return Array.from(domains);
}

// ============================================================================
// 2. INBOUND EMAIL INGESTION, CONTACT/DEAL MATCHING & RFC 5322 THREADING
// ============================================================================

export interface IngestInboundEmailParams {
  tenantId: string;
  userEmailAccountId: string;
  ownerUserId: string;
  mailboxEmail: string;
  defaultVisibility?: 'SHARED' | 'PRIVATE';
  corporateDomains?: string[];
  message: NormalizedInboundEmail;
}

export interface IngestInboundEmailResult {
  skipped: boolean;
  reason?: 'INTERNAL_DOMAIN_EXCLUDED' | 'DUPLICATE_PROVIDER_MESSAGE';
  threadId?: string;
  messageId?: string;
  matchedContactIds?: string[];
  accountId?: string | null;
  dealId?: string | null;
}

export async function ingestInboundEmailMessage(
  params: IngestInboundEmailParams
): Promise<IngestInboundEmailResult> {
  const { tenantId, userEmailAccountId, ownerUserId, mailboxEmail, message } = params;

  const fromEmail = extractPureEmailAddress(message.fromAddress);
  const toEmails = (message.toAddresses || []).map(extractPureEmailAddress).filter(Boolean);
  const ccEmails = (message.ccAddresses || []).map(extractPureEmailAddress).filter(Boolean);

  const corporateDomains = await resolveTenantCorporateDomains(
    tenantId,
    mailboxEmail,
    params.corporateDomains
  );

  // 1. Internal-Domain Privacy Guard
  if (
    isInternalOnlyEmail({
      fromAddress: fromEmail,
      toAddresses: toEmails,
      ccAddresses: ccEmails,
      corporateDomains,
    })
  ) {
    return { skipped: true, reason: 'INTERNAL_DOMAIN_EXCLUDED' };
  }

  // 2. Match external participant emails to CRM Contacts, Account, and active Deal inside withTenantTx
  const corporateSet = new Set(corporateDomains);
  const externalEmails = Array.from(
    new Set(
      [fromEmail, ...toEmails, ...ccEmails].filter((addr) => {
        const domain = addr.split('@')[1] || '';
        return Boolean(domain) && !corporateSet.has(domain);
      })
    )
  );

  const crmMatch = await withTenantTx(tenantId, async (tx) => {
    const matchedContacts =
      externalEmails.length > 0
        ? await tx.contact.findMany({
            where: {
              tenantId,
              OR: externalEmails.map((email) => ({
                email: { equals: email, mode: 'insensitive' as const },
              })),
            },
            select: { id: true, email: true, accountId: true },
          })
        : [];

    const primaryContact = matchedContacts[0] || null;
    const accountId = primaryContact?.accountId ?? null;

    let dealId: string | null = null;
    if (primaryContact || accountId) {
      const linkedDeal = await tx.deal.findFirst({
        where: {
          tenantId,
          OR: [
            ...(primaryContact ? [{ contactId: primaryContact.id }] : []),
            ...(accountId ? [{ accountId }] : []),
          ],
        },
        orderBy: { updatedAt: 'desc' },
        select: { id: true },
      });
      dealId = linkedDeal?.id ?? null;
    }

    return { matchedContacts, accountId, dealId };
  });

  const normalizedSubject = normalizeEmailSubject(message.subject);
  const referenceIds = Array.from(
    new Set([message.inReplyTo, ...(message.references || [])].filter(Boolean) as string[])
  );

  // 3. Persist thread, message, and contact join records inside RLS transaction
  const persisted = await withPopiaRlsTx(tenantId, async (tx, tenantUuid) => {
    // Idempotency check on providerMessageId
    const existingMsg = await tx.emailMessage.findFirst({
      where: {
        tenantId: tenantUuid,
        userEmailAccountId,
        providerMessageId: message.providerMessageId,
      },
      select: { id: true, threadId: true },
    });

    if (existingMsg) {
      return { duplicate: true as const, threadId: existingMsg.threadId, messageId: existingMsg.id };
    }

    // RFC 5322 Threading: match In-Reply-To / References against prior rfcMessageId
    let existingThreadId: string | null = null;
    if (referenceIds.length > 0) {
      const parentMsg = await tx.emailMessage.findFirst({
        where: {
          tenantId: tenantUuid,
          rfcMessageId: { in: referenceIds },
        },
        select: { threadId: true },
      });
      existingThreadId = parentMsg?.threadId ?? null;
    }

    // Fallback subject + account threading
    if (!existingThreadId && normalizedSubject) {
      const subjectThread = await tx.emailThread.findFirst({
        where: {
          tenantId: tenantUuid,
          normalizedSubject,
          ...(crmMatch.accountId ? { accountId: crmMatch.accountId } : { ownerUserId }),
        },
        orderBy: { lastMessageAt: 'desc' },
        select: { id: true },
      });
      existingThreadId = subjectThread?.id ?? null;
    }

    const thread = existingThreadId
      ? await tx.emailThread.update({
          where: { id: existingThreadId },
          data: {
            needsReply: true,
            lastMessageAt: message.receivedAt,
            ...(crmMatch.accountId ? { accountId: crmMatch.accountId } : {}),
            ...(crmMatch.dealId ? { dealId: crmMatch.dealId } : {}),
          },
        })
      : await tx.emailThread.create({
          data: {
            tenantId: tenantUuid,
            accountId: crmMatch.accountId,
            dealId: crmMatch.dealId,
            subject: message.subject || '(No Subject)',
            normalizedSubject: normalizedSubject || '(no subject)',
            needsReply: true,
            lastMessageAt: message.receivedAt,
            isPrivate: params.defaultVisibility === 'PRIVATE',
            ownerUserId,
          },
        });

    const createdMsg = await tx.emailMessage.create({
      data: {
        tenantId: tenantUuid,
        threadId: thread.id,
        userEmailAccountId,
        providerMessageId: message.providerMessageId,
        rfcMessageId: message.rfcMessageId,
        inReplyTo: message.inReplyTo ?? null,
        direction: 'INBOUND',
        fromAddress: fromEmail,
        toAddresses: toEmails,
        ccAddresses: ccEmails,
        subject: message.subject || '(No Subject)',
        bodyText: message.bodyText || '',
        bodyHtmlSanitized: sanitizeEmailHtml(message.bodyHtml),
        status: 'RECEIVED',
        sentOrReceivedAt: message.receivedAt,
      },
    });

    for (const contact of crmMatch.matchedContacts) {
      const contactEmail = contact.email.toLowerCase();
      const role =
        contactEmail === fromEmail
          ? 'FROM'
          : toEmails.includes(contactEmail)
            ? 'TO'
            : ccEmails.includes(contactEmail)
              ? 'CC'
              : 'PARTICIPANT';

      await tx.emailMessageContact.create({
        data: {
          tenantId: tenantUuid,
          emailMessageId: createdMsg.id,
          contactId: contact.id,
          role,
        },
      });
    }

    return {
      duplicate: false as const,
      threadId: thread.id,
      messageId: createdMsg.id,
      subject: thread.subject,
      lastMessageAt: thread.lastMessageAt,
    };
  });

  if (persisted.duplicate) {
    return {
      skipped: true,
      reason: 'DUPLICATE_PROVIDER_MESSAGE',
      threadId: persisted.threadId,
      messageId: persisted.messageId,
    };
  }

  // 4. Record immutable POPIA audit log for inbound client PII ingestion
  await appendPopiaAuditLog({
    tenantId,
    actorUserId: ownerUserId,
    actorAgent: 'Worker',
    action: 'READ_PII',
    entityType: 'email_message',
    entityId: persisted.messageId,
    fieldsAccessed: {
      threadId: persisted.threadId,
      direction: 'INBOUND',
      matchedContactIds: crmMatch.matchedContacts.map((c) => c.id),
      accountId: crmMatch.accountId,
      dealId: crmMatch.dealId,
    },
  });

  // 5. Emit real-time Socket.io `email:needs_reply` notification
  broadcastToTenant(tenantId, 'email:needs_reply', {
    threadId: persisted.threadId,
    messageId: persisted.messageId,
    subject: persisted.subject,
    fromAddress: fromEmail,
    accountId: crmMatch.accountId,
    dealId: crmMatch.dealId,
    matchedContactIds: crmMatch.matchedContacts.map((c) => c.id),
    lastMessageAt: persisted.lastMessageAt.toISOString(),
  });

  return {
    skipped: false,
    threadId: persisted.threadId,
    messageId: persisted.messageId,
    matchedContactIds: crmMatch.matchedContacts.map((c) => c.id),
    accountId: crmMatch.accountId,
    dealId: crmMatch.dealId,
  };
}

// ============================================================================
// 3. OUTBOUND THREADED REPLY (RFC 5322 Headers + Clears needsReply)
// ============================================================================

export interface SendThreadedReplyParams {
  tenantId: string;
  userId: string;
  threadId: string;
  bodyText: string;
  bodyHtml?: string;
  toAddresses?: string[];
  ccAddresses?: string[];
  subject?: string;
  adapterOverride?: EmailExchangeAdapter;
  skipExternalTransport?: boolean;
}

export async function sendThreadedReply(params: SendThreadedReplyParams) {
  const { tenantId, userId, threadId, bodyText, bodyHtml } = params;

  const { thread, mailbox, priorMessages } = await withPopiaRlsTx(
    tenantId,
    async (tx, tenantUuid) => {
      const t = await tx.emailThread.findFirst({
        where: { id: threadId, tenantId: tenantUuid },
        include: {
          messages: {
            orderBy: { sentOrReceivedAt: 'asc' },
            include: { contacts: true },
          },
        },
      });
      if (!t) {
        throw new Error('Email thread not found.');
      }

      const mb = await tx.userEmailAccount.findFirst({
        where: { tenantId: tenantUuid, userId, isActive: true },
        orderBy: { createdAt: 'desc' },
      });
      if (!mb) {
        throw new Error(
          'No active connected email account found for this user. Connect your business email first.'
        );
      }

      return { thread: t, mailbox: mb, priorMessages: t.messages };
    }
  );

  const lastMessage = priorMessages[priorMessages.length - 1] || null;
  const lastInbound = [...priorMessages].reverse().find((m) => m.direction === 'INBOUND') || lastMessage;

  const toAddresses =
    params.toAddresses && params.toAddresses.length > 0
      ? params.toAddresses.map(extractPureEmailAddress)
      : lastInbound
        ? [extractPureEmailAddress(lastInbound.fromAddress)]
        : [];

  if (toAddresses.length === 0) {
    throw new Error('At least one recipient email address is required.');
  }

  const ccAddresses = (params.ccAddresses || []).map(extractPureEmailAddress);
  const subject =
    params.subject ||
    (thread.subject.toLowerCase().startsWith('re:') ? thread.subject : `Re: ${thread.subject}`);

  const inReplyTo = lastMessage?.rfcMessageId || null;
  const references = priorMessages.map((m) => m.rfcMessageId).filter(Boolean);
  const domain = extractPureEmailAddress(mailbox.emailAddress).split('@')[1] || 'shogun.co.za';
  const rfcMessageId = `<${crypto.randomUUID()}@${domain}>`;

  let providerMessageId = `local-${crypto.randomUUID()}`;
  let sentAt = new Date();

  if (!params.skipExternalTransport) {
    const adapter =
      params.adapterOverride ||
      createEmailExchangeAdapter(mailbox.provider as EmailExchangeProvider);
    const creds = decryptEmailCredentials<EmailAccountCredentials>(mailbox.encryptedCredentials);
    const sendResult = await adapter.sendOutboundMessage(creds, {
      fromAddress: mailbox.emailAddress,
      fromDisplayName: mailbox.displayName,
      toAddresses,
      ccAddresses,
      subject,
      bodyText,
      bodyHtml,
      inReplyTo,
      references,
      rfcMessageId,
    });
    providerMessageId = sendResult.providerMessageId;
    sentAt = sendResult.sentAt;
  }

  // Persist outbound message and clear `needsReply = false`
  const contactIdsToLink = Array.from(
    new Set(priorMessages.flatMap((m) => m.contacts.map((c) => c.contactId)))
  );

  const saved = await withPopiaRlsTx(tenantId, async (tx, tenantUuid) => {
    const msg = await tx.emailMessage.create({
      data: {
        tenantId: tenantUuid,
        threadId: thread.id,
        userEmailAccountId: mailbox.id,
        providerMessageId,
        rfcMessageId,
        inReplyTo,
        direction: 'OUTBOUND',
        fromAddress: extractPureEmailAddress(mailbox.emailAddress),
        toAddresses,
        ccAddresses,
        subject,
        bodyText,
        bodyHtmlSanitized: sanitizeEmailHtml(bodyHtml),
        status: 'SENT',
        sentOrReceivedAt: sentAt,
      },
    });

    for (const contactId of contactIdsToLink) {
      await tx.emailMessageContact.create({
        data: {
          tenantId: tenantUuid,
          emailMessageId: msg.id,
          contactId,
          role: 'TO',
        },
      });
    }

    const updatedThread = await tx.emailThread.update({
      where: { id: thread.id },
      data: {
        needsReply: false,
        lastMessageAt: sentAt,
      },
    });

    return { message: msg, thread: updatedThread };
  });

  broadcastToTenant(tenantId, 'email:thread_replied', {
    threadId: saved.thread.id,
    messageId: saved.message.id,
    needsReply: false,
    lastMessageAt: saved.thread.lastMessageAt.toISOString(),
  });

  return saved;
}

// ============================================================================
// 4. POPIA-SAFE AI DRAFT REPLY (Routed unconditionally through piiRedactor)
// ============================================================================

export async function generateAiDraftReplyForThread(params: {
  tenantId: string;
  userId: string;
  threadId: string;
  tone?: 'professional' | 'concise' | 'friendly';
}) {
  const { tenantId, userId, threadId, tone = 'professional' } = params;
  const requestId = crypto.randomUUID();

  const thread = await withPopiaRlsTx(tenantId, (tx, tenantUuid) =>
    tx.emailThread.findFirst({
      where: { id: threadId, tenantId: tenantUuid },
      include: {
        messages: {
          orderBy: { sentOrReceivedAt: 'asc' },
          take: 10,
        },
      },
    })
  );

  if (!thread) {
    throw new Error('Email thread not found.');
  }

  const latestMsg = thread.messages[thread.messages.length - 1];
  const rawContext = {
    subject: thread.subject,
    latestFrom: latestMsg?.fromAddress || '',
    latestBody: latestMsg?.bodyText || '',
    messageCount: thread.messages.length,
  };

  // Unconditionally redact SA PII before drafting
  const redacted = await piiRedactor.sanitize(tenantId, rawContext, requestId);

  const greeting = tone === 'friendly' ? 'Hi there,' : 'Good day,';
  const closing =
    tone === 'concise'
      ? 'Kind regards,'
      : 'Please let me know if you have any questions or would like to schedule a quick call.\n\nKind regards,';

  const sanitizedSubject = (redacted.sanitized as any)?.subject || thread.subject;
  const sanitizedDraft = [
    greeting,
    '',
    `Thank you for your message regarding "${sanitizedSubject}". I have reviewed your latest note and am following up with the requested next steps from our team.`,
    '',
    closing,
  ].join('\n');

  const rehydratedDraft = await piiRedactor.rehydrate(tenantId, sanitizedDraft, requestId);

  await appendPopiaAuditLog({
    tenantId,
    actorUserId: userId,
    actorAgent: 'Sentinel',
    action: 'READ_PII',
    entityType: 'email_thread',
    entityId: thread.id,
    fieldsAccessed: {
      mcpTool: 'generateAiDraftReplyForThread',
      requestId,
      redactionCount: redacted.redactionCount,
      redactionCategories: redacted.categoriesDetected,
    },
  });

  return {
    threadId: thread.id,
    draftText: String(rehydratedDraft),
    redactedFieldCount: redacted.redactionCount,
    redactionCategories: redacted.categoriesDetected,
  };
}
