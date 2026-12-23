import { Worker, Job } from 'bullmq';
import { getSharedWorkerBaseRedis } from '../config/redis.js';
import { prisma } from '../config/db.js';
import { QUEUE_NAMES, getEmailSyncQueue } from '../queues/index.js';
import { withPopiaRlsTx } from '../utils/popiaTenantRls.js';
import { logError, logWarn } from '../infra/logger.js';
import {
  createEmailExchangeAdapter,
  decryptEmailCredentials,
  encryptEmailCredentials,
  ingestInboundEmailMessage,
  MicrosoftGraphAdapter,
  type EmailAccountCredentials,
  type EmailExchangeProvider,
  type MicrosoftOAuthCredentials,
} from '../modules/emailExchange/index.js';

export interface EmailSyncJobPayload {
  type: 'sync_mailbox' | 'renew_msgraph_subscriptions';
  tenantId?: string;
  userEmailAccountId?: string;
  notificationUrl?: string;
}

export async function processMailboxSync(tenantId: string, userEmailAccountId: string) {
  const account = await withPopiaRlsTx(tenantId, (tx, tenantUuid) =>
    tx.userEmailAccount.findFirst({
      where: { id: userEmailAccountId, tenantId: tenantUuid, isActive: true },
    })
  );

  if (!account) {
    return { synced: 0, skipped: 0, status: 'account_not_found' };
  }

  const adapter = createEmailExchangeAdapter(account.provider as EmailExchangeProvider);
  const creds = decryptEmailCredentials<EmailAccountCredentials>(account.encryptedCredentials);
  const batch = await adapter.syncInboundMessages(creds, account.syncCursor);

  let synced = 0;
  let skipped = 0;

  for (const message of batch.messages) {
    const res = await ingestInboundEmailMessage({
      tenantId,
      userEmailAccountId: account.id,
      ownerUserId: account.userId,
      mailboxEmail: account.emailAddress,
      defaultVisibility: account.defaultVisibility as 'SHARED' | 'PRIVATE',
      message,
    });
    if (res.skipped) skipped += 1;
    else synced += 1;
  }

  await withPopiaRlsTx(tenantId, (tx) =>
    tx.userEmailAccount.update({
      where: { id: account.id },
      data: {
        syncCursor: batch.nextCursor ?? account.syncCursor,
        lastSyncedAt: new Date(),
      },
    })
  );

  return { synced, skipped, status: 'ok' };
}

/**
 * 12-hour repeatable job renewing Microsoft Graph mail webhook subscriptions
 * before Microsoft's 3-day expiry limit.
 */
export async function renewMicrosoftGraphSubscriptions(notificationUrl?: string) {
  const webhookUrl =
    notificationUrl ||
    process.env.MSGRAPH_WEBHOOK_URL ||
    `${process.env.API_PUBLIC_URL || 'https://api.shogun.co.za'}/api/v1/email-exchange/webhooks/microsoft`;

  const tenants = await prisma.tenant.findMany({ select: { id: true } });
  const adapter = new MicrosoftGraphAdapter();
  let renewedCount = 0;

  for (const tenant of tenants) {
    const accounts = await withPopiaRlsTx(tenant.id, (tx, tenantUuid) =>
      tx.userEmailAccount.findMany({
        where: { tenantId: tenantUuid, provider: 'MICROSOFT', isActive: true },
      })
    );

    for (const acc of accounts) {
      try {
        const creds = decryptEmailCredentials<MicrosoftOAuthCredentials>(acc.encryptedCredentials);
        const renewed = await adapter.renewWebhookSubscription(creds, webhookUrl);
        if (renewed) {
          const updatedEncrypted = encryptEmailCredentials({
            ...creds,
            subscriptionId: renewed.subscriptionId,
            subscriptionExpiresAt: renewed.expiresAt,
          });
          await withPopiaRlsTx(tenant.id, (tx) =>
            tx.userEmailAccount.update({
              where: { id: acc.id },
              data: { encryptedCredentials: updatedEncrypted },
            })
          );
          renewedCount += 1;
        }
      } catch (err: any) {
        console.warn(
          `[EmailSyncWorker] Failed to renew MS Graph subscription for account ${acc.id}:`,
          err.message
        );
      }
    }
  }

  return { renewedCount };
}

export function createEmailSyncWorker(concurrency = 5): Worker {
  const worker = new Worker(
    QUEUE_NAMES.EMAIL_SYNC,
    async (job: Job<EmailSyncJobPayload>) => {
      if (job.data.type === 'renew_msgraph_subscriptions') {
        return renewMicrosoftGraphSubscriptions(job.data.notificationUrl);
      }

      if (job.data.type === 'sync_mailbox' && job.data.tenantId && job.data.userEmailAccountId) {
        return processMailboxSync(job.data.tenantId, job.data.userEmailAccountId);
      }

      return { status: 'ignored' };
    },
    {
      connection: getSharedWorkerBaseRedis(),
      concurrency,
    }
  );

  // Schedule 12-hour repeatable Microsoft Graph subscription renewal (BullMQ v6 Job Scheduler)
  getEmailSyncQueue()
    .upsertJobScheduler(
      'msgraph-subscription-renewal-12h',
      { pattern: '0 */12 * * *' },
      {
        name: 'renew_msgraph_subscriptions',
        data: { type: 'renew_msgraph_subscriptions' } satisfies EmailSyncJobPayload,
      }
    )
    .catch(() => {});

  worker.on('failed', (job, err) => {
    logError('EmailSyncWorker', `Job ${job?.id} failed`, { jobId: job?.id, error: err?.message });
  });

  worker.on('error', (err) => {
    logWarn('EmailSyncWorker', 'Worker Redis connection issue', { error: err?.message });
  });

  return worker;
}
