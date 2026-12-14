export interface EmailMessageRecord {
  id: string;
  threadId: string;
  direction: 'INBOUND' | 'OUTBOUND';
  fromAddress: string;
  toAddresses: string[];
  ccAddresses: string[];
  subject: string;
  bodyText: string;
  bodyHtmlSanitized?: string | null;
  status: string;
  sentOrReceivedAt: string;
  rfcMessageId: string;
  inReplyTo?: string | null;
}

export interface EmailThreadRecord {
  id: string;
  accountId?: string | null;
  dealId?: string | null;
  subject: string;
  normalizedSubject: string;
  needsReply: boolean;
  lastMessageAt: string;
  isPrivate: boolean;
  ownerUserId: string;
  messages: EmailMessageRecord[];
}

export interface MxDiscoveryResult {
  email: string;
  domain: string;
  provider: 'GOOGLE' | 'MICROSOFT' | 'IMAP_SMTP';
  confidence: 'mx_verified' | 'domain_heuristic';
  authMethod: 'OAUTH2' | 'IMAP_SMTP';
  displayLabel: string;
  suggestedSettings?: {
    imapHost: string;
    imapPort: number;
    imapSecure: boolean;
    smtpHost: string;
    smtpPort: number;
    smtpSecure: boolean;
  };
}

export function formatWaitDuration(isoTimestamp: string, nowMs = Date.now()): string {
  const diffMs = Math.max(0, nowMs - new Date(isoTimestamp).getTime());
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return 'Waiting <1m';
  if (mins < 60) return `Waiting ${mins}m`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `Waiting ${hours}h`;
  const days = Math.floor(hours / 24);
  return `Waiting ${days}d`;
}
