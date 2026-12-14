import crypto from 'node:crypto';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { prisma } from '../src/config/db.js';
import { disconnectRedis } from '../src/config/redis.js';
import { withTenantTx } from '../src/utils/tenantTx.js';
import { withPopiaRlsTx } from '../src/utils/popiaTenantRls.js';
import {
  discoverEmailProvider,
  encryptEmailCredentials,
  generateAiDraftReplyForThread,
  ingestInboundEmailMessage,
  sendThreadedReply,
} from '../src/modules/emailExchange/index.js';

describe('Phase 3 – Two-Way CRM Email Exchange (MX Discovery, Privacy Guard, Threading & Fast-Reply)', () => {
  const tenantId = crypto.randomUUID();
  const suffix = tenantId.slice(0, 8);
  let userId = '';
  let userEmailAccountId = '';
  let accountId = '';
  let contactId = '';
  let dealId = '';

  const repEmail = `sales.${suffix}@shogunate.co.za`;
  const clientEmail = `procurement.${suffix}@capesolar.co.za`;

  beforeAll(async () => {
    await prisma.tenant.create({
      data: {
        id: tenantId,
        name: `Email Exchange Test Tenant (${suffix})`,
      },
    });

    const user = await prisma.user.create({
      data: {
        tenantId,
        email: repEmail,
        passwordHash: 'hashed_pw',
        displayName: 'Nomsa Khumalo',
        role: 'admin',
        isTenantAdmin: true,
      },
    });
    userId = user.id;

    // Seed tenant corporate domain in SystemConfig
    await prisma.systemConfig.create({
      data: {
        tenantId,
        companyDetails: {
          name: 'Shogunate Solutions',
          domain: 'shogunate.co.za',
          timezone: 'Africa/Johannesburg',
          currency: 'ZAR',
          fiscalYearStart: 'March',
        },
        activeModules: {},
        autoNumbering: {},
      },
    });

    // Seed CRM Account, Contact, and Deal for external client
    const crm = await withTenantTx(tenantId, async (tx) => {
      const account = await tx.account.create({
        data: {
          tenantId,
          accountNumber: `ACC-EML-${suffix}`,
          accountName: 'Cape Solar Engineering (Pty) Ltd',
          assignedUserId: user.id,
          createdById: user.id,
        },
      });

      const contact = await tx.contact.create({
        data: {
          tenantId,
          contactNumber: `CON-EML-${suffix}`,
          firstName: 'Pieter',
          lastName: 'van der Merwe',
          accountId: account.id,
          email: clientEmail,
          assignedUserId: user.id,
          createdById: user.id,
        },
      });

      const deal = await tx.deal.create({
        data: {
          tenantId,
          dealNumber: `DEAL-EML-${suffix}`,
          dealName: 'Cape Solar 2MW Inverter Supply',
          accountId: account.id,
          contactId: contact.id,
          amount: 1450000,
          currency: 'ZAR',
          closingDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
          assignedUserId: user.id,
          createdById: user.id,
        },
      });

      return { accountId: account.id, contactId: contact.id, dealId: deal.id };
    });

    accountId = crm.accountId;
    contactId = crm.contactId;
    dealId = crm.dealId;

    // Connect user's registered business email account
    const mailbox = await withPopiaRlsTx(tenantId, (tx, tenantUuid) =>
      tx.userEmailAccount.create({
        data: {
          tenantId: tenantUuid,
          userId: user.id,
          provider: 'IMAP_SMTP',
          emailAddress: repEmail,
          displayName: 'Nomsa Khumalo',
          encryptedCredentials: encryptEmailCredentials({
            imapHost: 'mail.shogunate.co.za',
            imapPort: 993,
            imapSecure: true,
            smtpHost: 'mail.shogunate.co.za',
            smtpPort: 465,
            smtpSecure: true,
            username: repEmail,
            password: 'test-imap-password',
          }),
          defaultVisibility: 'SHARED',
          isActive: true,
        },
      })
    );
    userEmailAccountId = mailbox.id;
  });

  afterAll(async () => {
    try {
      await withPopiaRlsTx(tenantId, async (tx, tenantUuid) => {
        await tx.emailMessageContact.deleteMany({ where: { tenantId: tenantUuid } });
        await tx.emailMessage.deleteMany({ where: { tenantId: tenantUuid } });
        await tx.emailThread.deleteMany({ where: { tenantId: tenantUuid } });
        await tx.userEmailAccount.deleteMany({ where: { tenantId: tenantUuid } });
      });
      await withTenantTx(tenantId, async (tx) => {
        await tx.deal.deleteMany({ where: { id: dealId } });
        await tx.contact.deleteMany({ where: { id: contactId } });
        await tx.account.deleteMany({ where: { id: accountId } });
      });
    } catch {
      // Non-blocking cleanup
    }
    await disconnectRedis().catch(() => {});
    await prisma.$disconnect();
  });

  it('auto-discovers Google Workspace, Microsoft 365, and South African .co.za cPanel IMAP/SMTP from MX records', async () => {
    const googleRes = await discoverEmailProvider('ceo@acme-workspace.co.za', {
      mxResolver: async () => [
        { exchange: 'aspmx.l.google.com', priority: 1 },
        { exchange: 'alt1.aspmx.l.google.com', priority: 5 },
      ],
    });
    expect(googleRes.provider).toBe('GOOGLE');
    expect(googleRes.authMethod).toBe('OAUTH2');
    expect(googleRes.confidence).toBe('mx_verified');

    const msRes = await discoverEmailProvider('director@enterprise-sa.co.za', {
      mxResolver: async () => [
        { exchange: 'enterprise-sa-co-za.mail.protection.outlook.com', priority: 0 },
      ],
    });
    expect(msRes.provider).toBe('MICROSOFT');
    expect(msRes.authMethod).toBe('OAUTH2');
    expect(msRes.confidence).toBe('mx_verified');

    const saCpanelRes = await discoverEmailProvider('info@capesolar.co.za', {
      mxResolver: async () => [{ exchange: 'mail.capesolar.co.za', priority: 10 }],
    });
    expect(saCpanelRes.provider).toBe('IMAP_SMTP');
    expect(saCpanelRes.authMethod).toBe('IMAP_SMTP');
    expect(saCpanelRes.suggestedSettings).toEqual({
      imapHost: 'mail.capesolar.co.za',
      imapPort: 993,
      imapSecure: true,
      smtpHost: 'mail.capesolar.co.za',
      smtpPort: 465,
      smtpSecure: true,
    });
  });

  it('drops internal colleague-to-colleague emails matching the tenant corporate domain', async () => {
    const res = await ingestInboundEmailMessage({
      tenantId,
      userEmailAccountId,
      ownerUserId: userId,
      mailboxEmail: repEmail,
      message: {
        providerMessageId: `internal-hr-${suffix}`,
        rfcMessageId: `<internal-hr-${suffix}@shogunate.co.za>`,
        fromAddress: 'hr@shogunate.co.za',
        toAddresses: [repEmail],
        ccAddresses: ['payroll@shogunate.co.za'],
        subject: 'Confidential: Q4 Payroll & Leave Schedule',
        bodyText: 'Internal HR update — must never appear on CRM timelines.',
        receivedAt: new Date(),
      },
    });

    expect(res.skipped).toBe(true);
    expect(res.reason).toBe('INTERNAL_DOMAIN_EXCLUDED');

    const threads = await withPopiaRlsTx(tenantId, (tx, tenantUuid) =>
      tx.emailThread.findMany({ where: { tenantId: tenantUuid } })
    );
    expect(threads).toHaveLength(0);
  });

  it('links external client emails to matching Contact + Account + Deal, threads via In-Reply-To, redacts PII in AI drafts, and clears needsReply on outbound reply', async () => {
    const firstRfcId = `<client-msg-1-${suffix}@capesolar.co.za>`;

    // 1. Ingest initial inbound email from external CRM Contact
    const firstIngest = await ingestInboundEmailMessage({
      tenantId,
      userEmailAccountId,
      ownerUserId: userId,
      mailboxEmail: repEmail,
      message: {
        providerMessageId: `client-1-${suffix}`,
        rfcMessageId: firstRfcId,
        fromAddress: `Pieter van der Merwe <${clientEmail}>`,
        toAddresses: [repEmail],
        ccAddresses: [],
        subject: '2MW Inverter Quote & Delivery Schedule',
        bodyText: 'Hi Nomsa, please confirm lead times. Call me on +27 82 555 0199.',
        receivedAt: new Date(Date.now() - 6 * 60_000),
      },
    });

    expect(firstIngest.skipped).toBe(false);
    expect(firstIngest.matchedContactIds).toContain(contactId);
    expect(firstIngest.accountId).toBe(accountId);
    expect(firstIngest.dealId).toBe(dealId);
    expect(firstIngest.threadId).toBeTruthy();

    // 2. Ingest follow-up email referencing firstRfcId via In-Reply-To
    const secondIngest = await ingestInboundEmailMessage({
      tenantId,
      userEmailAccountId,
      ownerUserId: userId,
      mailboxEmail: repEmail,
      message: {
        providerMessageId: `client-2-${suffix}`,
        rfcMessageId: `<client-msg-2-${suffix}@capesolar.co.za>`,
        inReplyTo: firstRfcId,
        references: [firstRfcId],
        fromAddress: clientEmail,
        toAddresses: [repEmail],
        ccAddresses: [],
        subject: 'Re: 2MW Inverter Quote & Delivery Schedule',
        bodyText: 'Also, please include the SARS VAT breakdown on the pro-forma.',
        receivedAt: new Date(Date.now() - 2 * 60_000),
      },
    });

    expect(secondIngest.skipped).toBe(false);
    expect(secondIngest.threadId).toBe(firstIngest.threadId);

    // Confirm thread currently has needsReply === true and 2 messages
    const threadBeforeReply = await withPopiaRlsTx(tenantId, (tx) =>
      tx.emailThread.findUnique({
        where: { id: firstIngest.threadId! },
        include: { messages: { orderBy: { sentOrReceivedAt: 'asc' } } },
      })
    );
    expect(threadBeforeReply?.needsReply).toBe(true);
    expect(threadBeforeReply?.messages).toHaveLength(2);

    // 3. Generate AI Draft Reply routed through POPIA piiRedactor
    const draft = await generateAiDraftReplyForThread({
      tenantId,
      userId,
      threadId: firstIngest.threadId!,
    });
    expect(draft.draftText).toContain('2MW Inverter Quote & Delivery Schedule');
    expect(draft.redactedFieldCount).toBeGreaterThanOrEqual(1);

    // 4. Send outbound threaded reply and assert needsReply is cleared to false
    const reply = await sendThreadedReply({
      tenantId,
      userId,
      threadId: firstIngest.threadId!,
      bodyText: 'Hi Pieter, attached is the updated delivery schedule and 15% SARS VAT breakdown.',
      skipExternalTransport: true,
    });

    expect(reply.message.direction).toBe('OUTBOUND');
    expect(reply.message.status).toBe('SENT');
    expect(reply.message.inReplyTo).toBe(`<client-msg-2-${suffix}@capesolar.co.za>`);
    expect(reply.thread.needsReply).toBe(false);
  });
});
