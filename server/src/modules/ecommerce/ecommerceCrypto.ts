import crypto from 'node:crypto';

const CIPHER_ALGO = 'aes-256-gcm';
const IV_BYTES = 12;
const VERSION_PREFIX = 'aes256gcm:v1';

export interface ShopifyCredentials {
  accessToken: string;
  webhookSecret: string;
  locationId?: string;
  apiVersion?: string;
}

export interface WooCommerceCredentials {
  consumerKey: string;
  consumerSecret: string;
  webhookSecret: string;
}

export type EcommerceCredentials = ShopifyCredentials | WooCommerceCredentials;

function resolveEncryptionKey(overrideSecret?: string): Buffer {
  const rawMaterial =
    overrideSecret ||
    process.env.ECOMMERCE_ENCRYPTION_KEY ||
    process.env.ACCOUNTING_ENCRYPTION_KEY ||
    process.env.JWT_SECRET ||
    'shogun-ecommerce-aes256gcm-fallback-key-2026';

  return crypto.createHash('sha256').update(rawMaterial, 'utf8').digest();
}

/**
 * Encrypt E-Commerce store credentials (Shopify Access Token + Webhook Secret,
 * or WooCommerce Consumer Key/Secret + Webhook Secret) using AES-256-GCM.
 */
export function encryptEcommerceCredentials<T extends Record<string, unknown>>(
  credentials: T,
  overrideSecret?: string
): string {
  const key = resolveEncryptionKey(overrideSecret);
  const iv = crypto.randomBytes(IV_BYTES);
  const cipher = crypto.createCipheriv(CIPHER_ALGO, key, iv);

  const plaintext = JSON.stringify(credentials);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return `${VERSION_PREFIX}:${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted.toString('hex')}`;
}

/**
 * Decrypt and authenticate AES-256-GCM encrypted E-Commerce credentials.
 */
export function decryptEcommerceCredentials<T = Record<string, any>>(
  encryptedPayload: string,
  overrideSecret?: string
): T {
  if (!encryptedPayload || !encryptedPayload.startsWith(`${VERSION_PREFIX}:`)) {
    throw new Error('Malformed or unsupported encrypted ecommerce credentials payload.');
  }

  const parts = encryptedPayload.split(':');
  if (parts.length !== 5) {
    throw new Error('Invalid AES-256-GCM ecommerce credential envelope structure.');
  }

  const [, , ivHex, tagHex, cipherHex] = parts;
  const key = resolveEncryptionKey(overrideSecret);
  const iv = Buffer.from(ivHex, 'hex');
  const authTag = Buffer.from(tagHex, 'hex');
  const ciphertext = Buffer.from(cipherHex, 'hex');

  const decipher = crypto.createDecipheriv(CIPHER_ALGO, key, iv);
  decipher.setAuthTag(authTag);

  const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString(
    'utf8'
  );
  return JSON.parse(decrypted) as T;
}
