import crypto from 'node:crypto';

const CIPHER_ALGO = 'aes-256-gcm';
const IV_BYTES = 12;
export const VAULT_VERSION_PREFIX = 'aes256gcm:v1';

export type EncryptionDomain =
  | 'accounting'
  | 'ecommerce'
  | 'email_exchange'
  | 'email_config'
  | 'mcp_byok';

const DOMAIN_ENV_KEYS: Record<EncryptionDomain, string[]> = {
  accounting: ['ACCOUNTING_ENCRYPTION_KEY', 'MASTER_ENCRYPTION_KEY'],
  ecommerce: ['ECOMMERCE_ENCRYPTION_KEY', 'MASTER_ENCRYPTION_KEY'],
  email_exchange: ['EMAIL_EXCHANGE_ENCRYPTION_KEY', 'MASTER_ENCRYPTION_KEY'],
  email_config: ['EMAIL_CONFIG_ENCRYPTION_KEY', 'EMAIL_EXCHANGE_ENCRYPTION_KEY', 'MASTER_ENCRYPTION_KEY'],
  mcp_byok: ['MCP_BYOK_ENCRYPTION_KEY', 'MASTER_ENCRYPTION_KEY'],
};

/**
 * Constant-time UTF-8 secret comparison to prevent timing side-channel leaks.
 */
export function timingSafeStringEqual(a: string | undefined | null, b: string | undefined | null): boolean {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length === 0 || b.length === 0) {
    return false;
  }
  const hashA = crypto.createHash('sha256').update(a, 'utf8').digest();
  const hashB = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(hashA, hashB) && a.length === b.length;
}

/**
 * Resolve a 32-byte AES-256-GCM key for a specific credential domain.
 * - Fails closed in NODE_ENV === 'production' if no dedicated encryption key is configured.
 * - Never reuses JWT_SECRET in production.
 * - Uses domain-isolated HKDF in non-production local/test environments when unconfigured.
 */
export function resolveDomainVaultKey(domain: EncryptionDomain, overrideSecret?: string): Buffer {
  if (overrideSecret && overrideSecret.trim()) {
    return crypto.createHash('sha256').update(overrideSecret.trim(), 'utf8').digest();
  }

  for (const envName of DOMAIN_ENV_KEYS[domain]) {
    const raw = process.env[envName]?.trim();
    if (raw) {
      if (envName === 'MASTER_ENCRYPTION_KEY') {
        return Buffer.from(
          crypto.hkdfSync('sha256', Buffer.from(raw, 'utf8'), 'shogun-vault-v1', `domain:${domain}`, 32)
        );
      }
      return crypto.createHash('sha256').update(raw, 'utf8').digest();
    }
  }

  if (process.env.NODE_ENV === 'production') {
    throw new Error(
      `[FATAL SECURITY EXCEPTION] Missing required encryption key (${DOMAIN_ENV_KEYS[domain].join(' or ')}) for "${domain}" vault in production.`
    );
  }

  // Domain-separated HKDF development/test fallback (never shared across domains)
  return Buffer.from(
    crypto.hkdfSync(
      'sha256',
      Buffer.from('shogun-dev-only-local-vault-seed', 'utf8'),
      'shogun-dev-salt-v1',
      `dev-domain:${domain}`,
      32
    )
  );
}

export function encryptVaultString(
  domain: EncryptionDomain,
  plaintext: string,
  overrideSecret?: string
): string {
  const key = resolveDomainVaultKey(domain, overrideSecret);
  const iv = crypto.randomBytes(IV_BYTES);
  const cipher = crypto.createCipheriv(CIPHER_ALGO, key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${VAULT_VERSION_PREFIX}:${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted.toString('hex')}`;
}

export function decryptVaultString(
  domain: EncryptionDomain,
  encryptedPayload: string,
  overrideSecret?: string
): string {
  if (!encryptedPayload || !encryptedPayload.startsWith(`${VAULT_VERSION_PREFIX}:`)) {
    throw new Error(`Malformed or unsupported encrypted ${domain} payload.`);
  }
  const parts = encryptedPayload.split(':');
  if (parts.length !== 5) {
    throw new Error(`Invalid AES-256-GCM ${domain} credential envelope structure.`);
  }
  const [, , ivHex, tagHex, cipherHex] = parts;
  const key = resolveDomainVaultKey(domain, overrideSecret);
  const decipher = crypto.createDecipheriv(CIPHER_ALGO, key, Buffer.from(ivHex, 'hex'));
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  return Buffer.concat([
    decipher.update(Buffer.from(cipherHex, 'hex')),
    decipher.final(),
  ]).toString('utf8');
}

export function encryptVaultJson<T extends Record<string, any>>(
  domain: EncryptionDomain,
  payload: T,
  overrideSecret?: string
): string {
  return encryptVaultString(domain, JSON.stringify(payload), overrideSecret);
}

export function decryptVaultJson<T = Record<string, any>>(
  domain: EncryptionDomain,
  encryptedPayload: string,
  overrideSecret?: string
): T {
  return JSON.parse(decryptVaultString(domain, encryptedPayload, overrideSecret)) as T;
}
