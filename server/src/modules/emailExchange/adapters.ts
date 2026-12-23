import crypto from 'node:crypto';
import nodemailer from 'nodemailer';
import { withFetchTimeout } from '../../infra/httpTimeout.js';
import type { EmailExchangeProvider } from './mxDiscoveryService.js';
import type {
  EmailAccountCredentials,
  GoogleOAuthCredentials,
  ImapSmtpCredentials,
  MicrosoftOAuthCredentials,
} from './emailCrypto.js';

export interface NormalizedInboundEmail {
  providerMessageId: string;
  rfcMessageId: string;
  inReplyTo?: string | null;
  references?: string[];
  fromAddress: string;
  toAddresses: string[];
  ccAddresses: string[];
  subject: string;
  bodyText: string;
  bodyHtml?: string | null;
  receivedAt: Date;
}

export interface OutboundEmailRequest {
  fromAddress: string;
  fromDisplayName?: string | null;
  toAddresses: string[];
  ccAddresses?: string[];
  subject: string;
  bodyText: string;
  bodyHtml?: string;
  inReplyTo?: string | null;
  references?: string[];
  rfcMessageId?: string;
}

export interface OutboundEmailResult {
  providerMessageId: string;
  rfcMessageId: string;
  sentAt: Date;
}

export interface SyncBatchResult {
  messages: NormalizedInboundEmail[];
  nextCursor: string | null;
}

export interface EmailExchangeAdapter {
  readonly provider: EmailExchangeProvider;
  syncInboundMessages(
    credentials: EmailAccountCredentials,
    syncCursor?: string | null
  ): Promise<SyncBatchResult>;
  sendOutboundMessage(
    credentials: EmailAccountCredentials,
    message: OutboundEmailRequest
  ): Promise<OutboundEmailResult>;
  renewWebhookSubscription?(
    credentials: EmailAccountCredentials,
    notificationUrl: string
  ): Promise<{ subscriptionId: string; expiresAt: string } | null>;
}

function buildRfcMessageId(fromAddress: string): string {
  const domain = fromAddress.split('@')[1] || 'shogun.co.za';
  return `<${crypto.randomUUID()}@${domain}>`;
}

// ============================================================================
// 1. GOOGLE GMAIL ADAPTER (Gmail REST API v1)
// ============================================================================

export class GoogleGmailAdapter implements EmailExchangeAdapter {
  readonly provider: EmailExchangeProvider = 'GOOGLE';

  async syncInboundMessages(
    credentials: EmailAccountCredentials,
    syncCursor?: string | null
  ): Promise<SyncBatchResult> {
    const creds = credentials as GoogleOAuthCredentials;
    if (!creds.accessToken) {
      throw new Error('Google Gmail adapter requires an OAuth2 accessToken.');
    }

    const listUrl = syncCursor
      ? `https://gmail.googleapis.com/gmail/v1/users/me/history?startHistoryId=${encodeURIComponent(syncCursor)}&historyTypes=messageAdded`
      : 'https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=25&labelIds=INBOX';

    const res = await fetch(
      listUrl,
      withFetchTimeout({
        headers: { Authorization: `Bearer ${creds.accessToken}` },
      })
    );

    if (!res.ok) {
      throw new Error(`Gmail API sync failed with HTTP ${res.status}`);
    }

    const payload = (await res.json()) as any;
    const messageIds: string[] = [];

    if (Array.isArray(payload.messages)) {
      for (const m of payload.messages) {
        if (m?.id) messageIds.push(String(m.id));
      }
    } else if (Array.isArray(payload.history)) {
      for (const h of payload.history) {
        for (const added of h.messagesAdded || []) {
          if (added?.message?.id) messageIds.push(String(added.message.id));
        }
      }
    }

    const messages: NormalizedInboundEmail[] = [];
    for (const id of messageIds.slice(0, 25)) {
      const msgRes = await fetch(
        `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(id)}?format=full`,
        withFetchTimeout({ headers: { Authorization: `Bearer ${creds.accessToken}` } })
      );
      if (!msgRes.ok) continue;
      const msg = (await msgRes.json()) as any;
      const headers: Array<{ name: string; value: string }> = msg?.payload?.headers || [];
      const getHeader = (name: string) =>
        headers.find((h) => h.name.toLowerCase() === name.toLowerCase())?.value || '';

      const referencesHeader = getHeader('References');
      messages.push({
        providerMessageId: String(msg.id),
        rfcMessageId: getHeader('Message-ID') || `<gmail-${msg.id}@mail.gmail.com>`,
        inReplyTo: getHeader('In-Reply-To') || null,
        references: referencesHeader ? referencesHeader.split(/\s+/).filter(Boolean) : [],
        fromAddress: getHeader('From'),
        toAddresses: getHeader('To')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        ccAddresses: getHeader('Cc')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        subject: getHeader('Subject') || '(No Subject)',
        bodyText: String(msg.snippet || ''),
        bodyHtml: null,
        receivedAt: msg.internalDate ? new Date(Number(msg.internalDate)) : new Date(),
      });
    }

    return {
      messages,
      nextCursor: payload.historyId ? String(payload.historyId) : syncCursor || null,
    };
  }

  async sendOutboundMessage(
    credentials: EmailAccountCredentials,
    message: OutboundEmailRequest
  ): Promise<OutboundEmailResult> {
    const creds = credentials as GoogleOAuthCredentials;
    if (!creds.accessToken) {
      throw new Error('Google Gmail adapter requires an OAuth2 accessToken.');
    }

    const rfcMessageId = message.rfcMessageId || buildRfcMessageId(message.fromAddress);
    const mimeLines = [
      `From: ${message.fromDisplayName ? `"${message.fromDisplayName}" <${message.fromAddress}>` : message.fromAddress}`,
      `To: ${message.toAddresses.join(', ')}`,
      ...(message.ccAddresses?.length ? [`Cc: ${message.ccAddresses.join(', ')}`] : []),
      `Subject: ${message.subject}`,
      `Message-ID: ${rfcMessageId}`,
      ...(message.inReplyTo ? [`In-Reply-To: ${message.inReplyTo}`] : []),
      ...(message.references?.length ? [`References: ${message.references.join(' ')}`] : []),
      'MIME-Version: 1.0',
      'Content-Type: text/plain; charset="UTF-8"',
      '',
      message.bodyText,
    ];

    const raw = Buffer.from(mimeLines.join('\r\n'), 'utf8')
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');

    const res = await fetch(
      'https://gmail.googleapis.com/gmail/v1/users/me/messages/send',
      withFetchTimeout({
        method: 'POST',
        headers: {
          Authorization: `Bearer ${creds.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ raw }),
      })
    );

    if (!res.ok) {
      throw new Error(`Gmail API send failed with HTTP ${res.status}`);
    }

    const data = (await res.json()) as { id?: string };
    return {
      providerMessageId: data.id || `gmail-${crypto.randomUUID()}`,
      rfcMessageId,
      sentAt: new Date(),
    };
  }
}

// ============================================================================
// 2. MICROSOFT GRAPH ADAPTER (Microsoft 365 + 12h Webhook Subscription Renewal)
// ============================================================================

export class MicrosoftGraphAdapter implements EmailExchangeAdapter {
  readonly provider: EmailExchangeProvider = 'MICROSOFT';

  async syncInboundMessages(
    credentials: EmailAccountCredentials,
    syncCursor?: string | null
  ): Promise<SyncBatchResult> {
    const creds = credentials as MicrosoftOAuthCredentials;
    if (!creds.accessToken) {
      throw new Error('Microsoft Graph adapter requires an OAuth2 accessToken.');
    }

    const url =
      syncCursor && syncCursor.startsWith('https://graph.microsoft.com/')
        ? syncCursor
        : 'https://graph.microsoft.com/v1.0/me/mailFolders/inbox/messages/delta?$top=25&$select=id,internetMessageId,internetMessageHeaders,subject,from,toRecipients,ccRecipients,bodyPreview,body,receivedDateTime';

    const res = await fetch(
      url,
      withFetchTimeout({
        headers: { Authorization: `Bearer ${creds.accessToken}` },
      })
    );

    if (!res.ok) {
      throw new Error(`Microsoft Graph delta sync failed with HTTP ${res.status}`);
    }

    const payload = (await res.json()) as any;
    const messages: NormalizedInboundEmail[] = [];

    for (const item of payload.value || []) {
      const hdrs: Array<{ name: string; value: string }> = item.internetMessageHeaders || [];
      const getHdr = (name: string) =>
        hdrs.find((h) => h.name?.toLowerCase() === name.toLowerCase())?.value || '';
      const refs = getHdr('References');

      messages.push({
        providerMessageId: String(item.id),
        rfcMessageId: item.internetMessageId || `<msgraph-${item.id}@outlook.com>`,
        inReplyTo: getHdr('In-Reply-To') || null,
        references: refs ? refs.split(/\s+/).filter(Boolean) : [],
        fromAddress: item.from?.emailAddress?.address || '',
        toAddresses: (item.toRecipients || [])
          .map((r: any) => r?.emailAddress?.address)
          .filter(Boolean),
        ccAddresses: (item.ccRecipients || [])
          .map((r: any) => r?.emailAddress?.address)
          .filter(Boolean),
        subject: item.subject || '(No Subject)',
        bodyText: item.bodyPreview || '',
        bodyHtml: item.body?.contentType === 'html' ? item.body?.content || null : null,
        receivedAt: item.receivedDateTime ? new Date(item.receivedDateTime) : new Date(),
      });
    }

    return {
      messages,
      nextCursor: payload['@odata.deltaLink'] || payload['@odata.nextLink'] || syncCursor || null,
    };
  }

  async sendOutboundMessage(
    credentials: EmailAccountCredentials,
    message: OutboundEmailRequest
  ): Promise<OutboundEmailResult> {
    const creds = credentials as MicrosoftOAuthCredentials;
    if (!creds.accessToken) {
      throw new Error('Microsoft Graph adapter requires an OAuth2 accessToken.');
    }

    const rfcMessageId = message.rfcMessageId || buildRfcMessageId(message.fromAddress);
    const internetMessageHeaders: Array<{ name: string; value: string }> = [];
    if (message.inReplyTo) {
      internetMessageHeaders.push({ name: 'In-Reply-To', value: message.inReplyTo });
    }
    if (message.references?.length) {
      internetMessageHeaders.push({ name: 'References', value: message.references.join(' ') });
    }

    const res = await fetch(
      'https://graph.microsoft.com/v1.0/me/sendMail',
      withFetchTimeout({
        method: 'POST',
        headers: {
          Authorization: `Bearer ${creds.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          message: {
            subject: message.subject,
            body: {
              contentType: message.bodyHtml ? 'HTML' : 'Text',
              content: message.bodyHtml || message.bodyText,
            },
            toRecipients: message.toAddresses.map((address) => ({ emailAddress: { address } })),
            ccRecipients: (message.ccAddresses || []).map((address) => ({
              emailAddress: { address },
            })),
            ...(internetMessageHeaders.length > 0 ? { internetMessageHeaders } : {}),
          },
          saveToSentItems: true,
        }),
      })
    );

    if (!res.ok) {
      throw new Error(`Microsoft Graph sendMail failed with HTTP ${res.status}`);
    }

    return {
      providerMessageId: `msgraph-${crypto.randomUUID()}`,
      rfcMessageId,
      sentAt: new Date(),
    };
  }

  /**
   * Renew (or create) a Microsoft Graph mail webhook subscription before its 3-day expiry.
   * Called every 12 hours by the BullMQ email-sync worker.
   */
  async renewWebhookSubscription(
    credentials: EmailAccountCredentials,
    notificationUrl: string
  ): Promise<{ subscriptionId: string; expiresAt: string } | null> {
    const creds = credentials as MicrosoftOAuthCredentials;
    if (!creds.accessToken) return null;

    // 48-hour expiry (well within Graph's 4230-minute / ~2.93-day max for mail resources)
    const expirationDateTime = new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString();

    if (creds.subscriptionId) {
      const patchRes = await fetch(
        `https://graph.microsoft.com/v1.0/subscriptions/${encodeURIComponent(creds.subscriptionId)}`,
        withFetchTimeout({
          method: 'PATCH',
          headers: {
            Authorization: `Bearer ${creds.accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ expirationDateTime }),
        })
      );

      if (patchRes.ok) {
        return { subscriptionId: creds.subscriptionId, expiresAt: expirationDateTime };
      }
    }

    const createRes = await fetch(
      'https://graph.microsoft.com/v1.0/subscriptions',
      withFetchTimeout({
        method: 'POST',
        headers: {
          Authorization: `Bearer ${creds.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          changeType: 'created',
          notificationUrl,
          resource: "me/mailFolders('Inbox')/messages",
          expirationDateTime,
          clientState: 'shogun-msgraph-sync',
        }),
      })
    );

    if (!createRes.ok) {
      throw new Error(`Microsoft Graph subscription renewal failed with HTTP ${createRes.status}`);
    }

    const created = (await createRes.json()) as { id: string; expirationDateTime: string };
    return {
      subscriptionId: created.id,
      expiresAt: created.expirationDateTime || expirationDateTime,
    };
  }
}

// ============================================================================
// 3. IMAP / SMTP ADAPTER (South African cPanel & Custom Mail Servers)
// ============================================================================

export class ImapSmtpAdapter implements EmailExchangeAdapter {
  readonly provider: EmailExchangeProvider = 'IMAP_SMTP';

  async syncInboundMessages(
    credentials: EmailAccountCredentials,
    syncCursor?: string | null
  ): Promise<SyncBatchResult> {
    const creds = credentials as ImapSmtpCredentials;
    if (!creds.imapHost || !creds.username || !creds.password) {
      throw new Error('IMAP/SMTP adapter requires imapHost, username, and password.');
    }

    // Dynamically import imapflow if installed in runtime environment
    let ImapFlowCtor: any;
    try {
      const modName = 'imapflow';
      const mod = await import(/* @vite-ignore */ modName);
      ImapFlowCtor = mod.ImapFlow;
    } catch {
      throw new Error(
        'Optional dependency "imapflow" is not installed. Run `npm install imapflow` in server/ to enable live IMAP polling.'
      );
    }

    const client = new ImapFlowCtor({
      host: creds.imapHost,
      port: creds.imapPort || 993,
      secure: creds.imapSecure !== false,
      auth: {
        user: creds.username,
        pass: creds.password,
      },
      logger: false,
    });

    const messages: NormalizedInboundEmail[] = [];
    let highestUid = syncCursor ? Number(syncCursor) || 0 : 0;

    await client.connect();
    const lock = await client.getMailboxLock('INBOX');
    try {
      const range = highestUid > 0 ? `${highestUid + 1}:*` : '1:25';
      for await (const msg of client.fetch(range, {
        uid: true,
        envelope: true,
        source: true,
      })) {
        if (msg.uid > highestUid) highestUid = msg.uid;
        const env = msg.envelope || {};
        const rawText = msg.source ? msg.source.toString('utf8') : '';
        messages.push({
          providerMessageId: `imap-uid-${msg.uid}`,
          rfcMessageId: env.messageId || `<imap-${msg.uid}@${creds.imapHost}>`,
          inReplyTo: env.inReplyTo || null,
          references: [],
          fromAddress: env.from?.[0]?.address || '',
          toAddresses: (env.to || []).map((a: any) => a.address).filter(Boolean),
          ccAddresses: (env.cc || []).map((a: any) => a.address).filter(Boolean),
          subject: env.subject || '(No Subject)',
          bodyText: rawText.slice(0, 10_000),
          bodyHtml: null,
          receivedAt: env.date ? new Date(env.date) : new Date(),
        });
      }
    } finally {
      lock.release();
      await client.logout();
    }

    return {
      messages,
      nextCursor: highestUid > 0 ? String(highestUid) : syncCursor || null,
    };
  }

  async sendOutboundMessage(
    credentials: EmailAccountCredentials,
    message: OutboundEmailRequest
  ): Promise<OutboundEmailResult> {
    const creds = credentials as ImapSmtpCredentials;
    if (!creds.smtpHost || !creds.username || !creds.password) {
      throw new Error('SMTP send requires smtpHost, username, and password.');
    }

    const rfcMessageId = message.rfcMessageId || buildRfcMessageId(message.fromAddress);

    const transporter = nodemailer.createTransport({
      host: creds.smtpHost,
      port: creds.smtpPort || 465,
      secure: creds.smtpSecure !== false,
      auth: {
        user: creds.username,
        pass: creds.password,
      },
    });

    const info = await transporter.sendMail({
      from: message.fromDisplayName
        ? `"${message.fromDisplayName}" <${message.fromAddress}>`
        : message.fromAddress,
      to: message.toAddresses,
      cc: message.ccAddresses,
      subject: message.subject,
      text: message.bodyText,
      html: message.bodyHtml,
      messageId: rfcMessageId,
      inReplyTo: message.inReplyTo || undefined,
      references: message.references?.length ? message.references.join(' ') : undefined,
    });

    return {
      providerMessageId: info.messageId || rfcMessageId,
      rfcMessageId,
      sentAt: new Date(),
    };
  }
}

export function createEmailExchangeAdapter(provider: EmailExchangeProvider): EmailExchangeAdapter {
  switch (provider) {
    case 'GOOGLE':
      return new GoogleGmailAdapter();
    case 'MICROSOFT':
      return new MicrosoftGraphAdapter();
    case 'IMAP_SMTP':
    default:
      return new ImapSmtpAdapter();
  }
}
