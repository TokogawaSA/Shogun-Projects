import {
  encryptVaultJson,
  decryptVaultJson,
} from '../../infra/aes256GcmVault.js';

/**
 * Encrypt accounting API credentials (Sage SA Basic Auth + API key or Xero OAuth 2.0 tokens)
 * using authenticated AES-256-GCM before persisting to PostgreSQL.
 */
export function encryptAccountingCredentials<T extends Record<string, unknown>>(
  credentials: T,
  overrideSecret?: string
): string {
  return encryptVaultJson('accounting', credentials, overrideSecret);
}

/**
 * Decrypt and authenticate AES-256-GCM encrypted accounting credentials.
 */
export function decryptAccountingCredentials<T = Record<string, any>>(
  encryptedPayload: string,
  overrideSecret?: string
): T {
  return decryptVaultJson<T>('accounting', encryptedPayload, overrideSecret);
}

/**
 * Produce a safe redacted summary of stored credentials for Admin UI display.
 */
export function maskAccountingCredentials(raw: Record<string, any>): Record<string, string> {
  const masked: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (v === undefined || v === null || v === '') continue;
    const str = String(v);
    if (/password|secret|token|apikey/i.test(k)) {
      masked[k] = str.length > 4 ? `••••••••${str.slice(-4)}` : '••••••••';
    } else {
      masked[k] = str;
    }
  }
  return masked;
}
