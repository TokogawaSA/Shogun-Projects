import crypto from 'node:crypto';
import type { Server } from 'node:http';
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import app from '../src/app.js';
import { prisma } from '../src/config/db.js';
import { disconnectRedis } from '../src/config/redis.js';
import { toTenantUuid, withPopiaRlsTx } from '../src/utils/popiaTenantRls.js';
import {
  computeMetaWebhookSignature,
  dispatchWhatsAppApproval,
  WhatsAppConsentError,
} from '../src/modules/whatsapp/whatsappService.js';
import {
  processWhatsAppWebhookPayload,
  clearWhatsAppStatusDedupCache,
} from '../src/workers/whatsappWorker.js';

describe('Phase 3 – Meta WhatsApp Business Cloud API Queue & Interactive Client Approvals', () => {
  const suffix = crypto.randomUUID().slice(0, 8);
  const tenantId = `tenant-wa-za-${suffix}`;
  const verifyToken = `shogun_wa_verify_${suffix}`;
  const metaAppSecret = `meta_app_secret_za_${suffix}`;
  const phoneContactNumber = '+27821234567';
  const bsuidValue = `bsuid_za_${suffix}`;

  let server: Server;
  let baseUrl = '';
  let accountId = '';
  let contactPhoneId = '';
  let contactBsuidId = '';
  let projectId = '';
  let crForPhoneId = '';
  let crForBsuidId = '';

  beforeAll(async () => {
    process.env.WHATSAPP_VERIFY_TOKEN = verifyToken;
    process.env.META_APP_SECRET = metaAppSecret;
    process.env.WHATSAPP_ACCESS_TOKEN = '';
    process.env.WHATSAPP_PHONE_NUMBER_ID = '';

    await prisma.tenant.create({
      data: {
        id: tenantId,
        name: 'Pretoria Engineering Partners (Pty) Ltd',
      },
    });

    const user = await prisma.user.create({
      data: {
        tenantId,
        email: `pm-wa-${suffix}@pep.co.za`,
        passwordHash: 'hashed_unused_for_wa_test',
        displayName: 'Project Director',
        role: 'admin',
        isTenantAdmin: true,
      },
    });

    const account = await prisma.account.create({
      data: {
        tenantId,
        accountNumber: `ACC-WA-${suffix}`,
        accountName: 'Gauteng Industrial Estates',
        assignedUserId: user.id,
        createdById: user.id,
      },
    });
    accountId = account.id;

    const [cPhone, cBsuid] = await Promise.all([
      prisma.contact.create({
        data: {
          tenantId,
          contactNumber: `CON-WA-1-${suffix}`,
          firstName: 'Sipho',
          lastName: 'Nkosi',
          accountId,
          email: `sipho-${suffix}@gauteng-estates.co.za`,
          mobile: phoneContactNumber,
          assignedUserId: user.id,
          createdById: user.id,
        },
      }),
      prisma.contact.create({
        data: {
          tenantId,
          contactNumber: `CON-WA-2-${suffix}`,
          firstName: 'Annelize',
          lastName: 'van der Merwe',
          accountId,
          email: `annelize-${suffix}@gauteng-estates.co.za`,
          customFields: { whatsappBsuid: bsuidValue },
          assignedUserId: user.id,
          createdById: user.id,
        },
      }),
    ]);
    contactPhoneId = cPhone.id;
    contactBsuidId = cBsuid.id;

    const project = await prisma.project.create({
      data: {
        tenantId,
        title: 'Midrand Logistics Park Phase 2',
        code: 'MLP-02',
        ownerId: user.id,
        accountId,
      },
    });
    projectId = project.id;

    const [cr1, cr2] = await Promise.all([
      prisma.clientChangeRequest.create({
        data: {
          tenantId,
          projectId,
          title: 'Reinforce Loading Bay Apron Slab to 40MPa',
          description: 'Upgraded heavy-vehicle load specification.',
          costImpact: 210000,
          scheduleDaysImpact: 5,
          status: 'pending',
        },
      }),
      prisma.clientChangeRequest.create({
        data: {
          tenantId,
          projectId,
          title: 'Install Automated Dock Levellers (Bays 4-6)',
          description: 'Hydraulic leveller package.',
          costImpact: 185000,
          scheduleDaysImpact: 4,
          status: 'pending',
        },
      }),
    ]);
    crForPhoneId = cr1.id;
    crForBsuidId = cr2.id;

    server = app.listen(0);
    const addr = server.address();
    const port = typeof addr === 'object' && addr ? addr.port : 0;
    baseUrl = `http://127.0.0.1:${port}`;
  }, 60000);

  beforeEach(() => {
    clearWhatsAppStatusDedupCache();
  });

  afterAll(async () => {
    try {
      if (server) {
        await new Promise<void>((resolve) => server.close(() => resolve()));
      }
      await withPopiaRlsTx(tenantId, async (tx, tenantUuid) => {
        await tx.whatsAppMessageLog.deleteMany({ where: { tenantId: tenantUuid } });
        await tx.popiaConsentRecord.deleteMany({ where: { tenantId: tenantUuid } });
      });
      await prisma.clientChangeRequest.deleteMany({ where: { tenantId } });
      await prisma.project.deleteMany({ where: { tenantId } });
      await prisma.contact.deleteMany({ where: { tenantId } });
      await prisma.account.deleteMany({ where: { tenantId } });
      await prisma.user.deleteMany({ where: { tenantId } });
    } finally {
      await disconnectRedis();
      await prisma.$disconnect();
    }
  }, 30000);

  it('verifies GET /api/v1/webhooks/whatsapp challenge and enforces POST X-Hub-Signature-256 constant-time HMAC verification (<250ms ack)', async () => {
    // 1. Valid GET challenge returns 200 plain text hub.challenge
    const okChallenge = await fetch(
      `${baseUrl}/api/v1/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=${encodeURIComponent(
        verifyToken
      )}&hub.challenge=challenge_za_98765`
    );
    expect(okChallenge.status).toBe(200);
    expect(await okChallenge.text()).toBe('challenge_za_98765');

    // 2. Invalid verify_token returns 403
    const badChallenge = await fetch(
      `${baseUrl}/api/v1/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=wrong_token&hub.challenge=abc`
    );
    expect(badChallenge.status).toBe(403);

    // 3. POST with invalid X-Hub-Signature-256 returns 401
    const samplePayload = { object: 'whatsapp_business_account', entry: [] };
    const rawBody = JSON.stringify(samplePayload);

    const badSigRes = await fetch(`${baseUrl}/api/v1/webhooks/whatsapp`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Hub-Signature-256': 'sha256=0000000000000000000000000000000000000000000000000000000000000000',
      },
      body: rawBody,
    });
    expect(badSigRes.status).toBe(401);

    // 4. POST with valid X-Hub-Signature-256 returns 200 fast-ack (<250ms)
    const validSig = computeMetaWebhookSignature(rawBody, metaAppSecret);
    const startMs = Date.now();
    const okPostRes = await fetch(`${baseUrl}/api/v1/webhooks/whatsapp`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Hub-Signature-256': validSig,
      },
      body: rawBody,
    });
    const elapsedMs = Date.now() - startMs;

    expect(okPostRes.status).toBe(200);
    expect(elapsedMs).toBeLessThan(250);
    const body = (await okPostRes.json()) as any;
    expect(body.ok).toBe(true);
    expect(body.queued).toBe(true);
  });

  it('enforces POPIA consent gate, deduplicates status webhooks on (waMessageId, deliveryStatus), and idempotently processes APPROVE:ClientChangeRequest via both wa_id and bsuid with PopiaAuditLog entries', async () => {
    // 1. Outbound dispatch MUST fail when contact lacks active crm_processing consent
    await expect(
      dispatchWhatsAppApproval({
        tenantId,
        contactId: contactPhoneId,
        accountId,
        entityType: 'ClientChangeRequest',
        entityId: crForPhoneId,
      })
    ).rejects.toThrow(WhatsAppConsentError);

    // 2. Grant active POPIA crm_processing consent for contactPhoneId
    await withPopiaRlsTx(tenantId, async (tx, tenantUuid) => {
      await tx.popiaConsentRecord.create({
        data: {
          tenantId: tenantUuid,
          subjectType: 'contact',
          subjectId: contactPhoneId,
          purpose: 'crm_processing',
          lawfulBasis: 'consent',
          granted: true,
        },
      });
    });

    // 3. Outbound dispatch succeeds and persists WhatsAppMessageLog
    const dispatched = await dispatchWhatsAppApproval({
      tenantId,
      contactId: contactPhoneId,
      accountId,
      entityType: 'ClientChangeRequest',
      entityId: crForPhoneId,
      title: 'Reinforce Loading Bay Apron Slab to 40MPa',
    });
    expect(dispatched.waMessageId).toBeTruthy();
    expect(dispatched.deliveryStatus).toBe('SENT');

    // 4. Process status webhooks: delivered -> delivered (duplicate) -> read
    const statusResult1 = await processWhatsAppWebhookPayload({
      entry: [
        {
          changes: [
            {
              value: {
                statuses: [
                  { id: dispatched.waMessageId, status: 'delivered' },
                  { id: dispatched.waMessageId, status: 'delivered' }, // duplicate
                  { id: dispatched.waMessageId, status: 'read' },
                ],
              },
            },
          ],
        },
      ],
    });
    expect(statusResult1.processedStatuses).toBe(2);
    expect(statusResult1.deduplicatedStatuses).toBe(1);

    const updatedLog = await withPopiaRlsTx(tenantId, async (tx) => {
      return tx.whatsAppMessageLog.findUnique({
        where: { waMessageId: dispatched.waMessageId },
      });
    });
    expect(updatedLog?.deliveryStatus).toBe('READ');

    // 5. Simulate inbound APPROVE:ClientChangeRequest:{crForPhoneId} identified via wa_id (phone)
    const waIdPayload = {
      entry: [
        {
          changes: [
            {
              value: {
                contacts: [{ wa_id: '27821234567' }],
                messages: [
                  {
                    id: `wamid.inbound.phone.${suffix}`,
                    from: '27821234567',
                    type: 'interactive',
                    interactive: {
                      type: 'button_reply',
                      button_reply: {
                        id: `APPROVE:ClientChangeRequest:${crForPhoneId}`,
                        title: 'Approve',
                      },
                    },
                  },
                ],
              },
            },
          ],
        },
      ],
    };

    const firstApproval = await processWhatsAppWebhookPayload(waIdPayload);
    expect(firstApproval.processedApprovals).toBe(1);
    expect(firstApproval.idempotentApprovals).toBe(0);

    // Replay the exact same webhook -> must be idempotent
    const replayApproval = await processWhatsAppWebhookPayload(waIdPayload);
    expect(replayApproval.processedApprovals).toBe(0);
    expect(replayApproval.idempotentApprovals).toBe(1);

    const crPhoneAfter = await prisma.clientChangeRequest.findUniqueOrThrow({
      where: { id: crForPhoneId },
    });
    expect(crPhoneAfter.status).toBe('APPROVED');

    // 6. Simulate inbound APPROVE:ClientChangeRequest:{crForBsuidId} identified ONLY via bsuid (wa_id omitted)
    const bsuidPayload = {
      entry: [
        {
          changes: [
            {
              value: {
                contacts: [{ bsuid: bsuidValue }],
                messages: [
                  {
                    id: `wamid.inbound.bsuid.${suffix}`,
                    bsuid: bsuidValue,
                    type: 'interactive',
                    interactive: {
                      type: 'button_reply',
                      button_reply: {
                        id: `APPROVE:ClientChangeRequest:${crForBsuidId}`,
                        title: 'Approve',
                      },
                    },
                  },
                ],
              },
            },
          ],
        },
      ],
    };

    const bsuidApproval = await processWhatsAppWebhookPayload(bsuidPayload);
    expect(bsuidApproval.processedApprovals).toBe(1);

    const crBsuidAfter = await prisma.clientChangeRequest.findUniqueOrThrow({
      where: { id: crForBsuidId },
    });
    expect(crBsuidAfter.status).toBe('APPROVED');

    // 7. Verify tamper-evident PopiaAuditLog rows were created for BOTH approvals (strictly 1 each)
    const auditLogs = await withPopiaRlsTx(tenantId, async (tx) => {
      return tx.popiaAuditLog.findMany({
        where: {
          tenantId: toTenantUuid(tenantId),
          action: 'WHATSAPP_CHANGE_REQUEST_APPROVED',
        },
      });
    });

    const phoneAudit = auditLogs.filter((l) => l.entityId === crForPhoneId);
    const bsuidAudit = auditLogs.filter((l) => l.entityId === crForBsuidId);
    expect(phoneAudit).toHaveLength(1);
    expect(phoneAudit[0].rowHash).toHaveLength(64);
    expect(bsuidAudit).toHaveLength(1);
    expect(bsuidAudit[0].rowHash).toHaveLength(64);
  });
});
