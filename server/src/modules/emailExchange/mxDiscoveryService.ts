import dns from 'node:dns/promises';

export type EmailExchangeProvider = 'GOOGLE' | 'MICROSOFT' | 'IMAP_SMTP';

export interface MxRecordLike {
  exchange: string;
  priority: number;
}

export type MxResolverFn = (domain: string) => Promise<MxRecordLike[]>;

export interface EmailProviderDiscoveryResult {
  email: string;
  domain: string;
  provider: EmailExchangeProvider;
  confidence: 'mx_verified' | 'domain_heuristic';
  mxRecords: MxRecordLike[];
  authMethod: 'OAUTH2' | 'IMAP_SMTP';
  suggestedSettings?: {
    imapHost: string;
    imapPort: number;
    imapSecure: boolean;
    smtpHost: string;
    smtpPort: number;
    smtpSecure: boolean;
  };
  displayLabel: string;
}

const GOOGLE_MX_PATTERN = /(^|\.)(google\.com|googlemail\.com|aspmx\.l\.google\.com)$/i;
const MICROSOFT_MX_PATTERN = /(^|\.)(protection\.outlook\.com|outlook\.com|office365\.com|hotmail\.com)$/i;

const GOOGLE_CONSUMER_DOMAINS = new Set(['gmail.com', 'googlemail.com']);
const MICROSOFT_CONSUMER_DOMAINS = new Set(['outlook.com', 'hotmail.com', 'live.com', 'msn.com']);

export function extractEmailDomain(email: string): string {
  const trimmed = (email || '').trim().toLowerCase();
  const atIndex = trimmed.lastIndexOf('@');
  if (atIndex < 1 || atIndex === trimmed.length - 1) {
    throw new Error(`Invalid email address: "${email}"`);
  }
  return trimmed.slice(atIndex + 1).replace(/\.$/, '');
}

/**
 * Resolve DNS MX records for a registered user email domain to detect:
 * - GOOGLE (Google Workspace / Gmail)
 * - MICROSOFT (Microsoft 365 / Exchange Online)
 * - IMAP_SMTP (South African cPanel / custom hosted mail servers -> mail.{domain}:993/465)
 */
export async function discoverEmailProvider(
  email: string,
  options?: { mxResolver?: MxResolverFn }
): Promise<EmailProviderDiscoveryResult> {
  const normalizedEmail = (email || '').trim().toLowerCase();
  const domain = extractEmailDomain(normalizedEmail);
  const resolver: MxResolverFn =
    options?.mxResolver ||
    (async (d: string) => {
      const records = await dns.resolveMx(d);
      return records.map((r) => ({ exchange: r.exchange, priority: r.priority }));
    });

  let mxRecords: MxRecordLike[] = [];
  let mxResolved = false;

  try {
    const raw = await resolver(domain);
    mxRecords = [...raw]
      .filter((r) => Boolean(r?.exchange))
      .sort((a, b) => a.priority - b.priority);
    mxResolved = mxRecords.length > 0;
  } catch {
    mxRecords = [];
    mxResolved = false;
  }

  // 1. Check MX records first (handles custom domains hosted on Google Workspace or M365)
  if (mxResolved) {
    const hasGoogleMx = mxRecords.some((r) =>
      GOOGLE_MX_PATTERN.test(r.exchange.replace(/\.$/, '').toLowerCase())
    );
    if (hasGoogleMx) {
      return {
        email: normalizedEmail,
        domain,
        provider: 'GOOGLE',
        confidence: 'mx_verified',
        mxRecords,
        authMethod: 'OAUTH2',
        displayLabel: 'Google Workspace / Gmail (OAuth 2.0)',
      };
    }

    const hasMicrosoftMx = mxRecords.some((r) =>
      MICROSOFT_MX_PATTERN.test(r.exchange.replace(/\.$/, '').toLowerCase())
    );
    if (hasMicrosoftMx) {
      return {
        email: normalizedEmail,
        domain,
        provider: 'MICROSOFT',
        confidence: 'mx_verified',
        mxRecords,
        authMethod: 'OAUTH2',
        displayLabel: 'Microsoft 365 / Exchange Online (OAuth 2.0)',
      };
    }

    return {
      email: normalizedEmail,
      domain,
      provider: 'IMAP_SMTP',
      confidence: 'mx_verified',
      mxRecords,
      authMethod: 'IMAP_SMTP',
      suggestedSettings: {
        imapHost: `mail.${domain}`,
        imapPort: 993,
        imapSecure: true,
        smtpHost: `mail.${domain}`,
        smtpPort: 465,
        smtpSecure: true,
      },
      displayLabel: `Custom / cPanel Mail Server (mail.${domain})`,
    };
  }

  // 2. Fallback heuristic when DNS is offline or unreachable
  if (GOOGLE_CONSUMER_DOMAINS.has(domain)) {
    return {
      email: normalizedEmail,
      domain,
      provider: 'GOOGLE',
      confidence: 'domain_heuristic',
      mxRecords: [],
      authMethod: 'OAUTH2',
      displayLabel: 'Google Workspace / Gmail (OAuth 2.0)',
    };
  }

  if (MICROSOFT_CONSUMER_DOMAINS.has(domain)) {
    return {
      email: normalizedEmail,
      domain,
      provider: 'MICROSOFT',
      confidence: 'domain_heuristic',
      mxRecords: [],
      authMethod: 'OAUTH2',
      displayLabel: 'Microsoft 365 / Exchange Online (OAuth 2.0)',
    };
  }

  return {
    email: normalizedEmail,
    domain,
    provider: 'IMAP_SMTP',
    confidence: 'domain_heuristic',
    mxRecords: [],
    authMethod: 'IMAP_SMTP',
    suggestedSettings: {
      imapHost: `mail.${domain}`,
      imapPort: 993,
      imapSecure: true,
      smtpHost: `mail.${domain}`,
      smtpPort: 465,
      smtpSecure: true,
    },
    displayLabel: `Custom / cPanel Mail Server (mail.${domain})`,
  };
}
