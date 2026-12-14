import {
  encryptVaultJson,
  decryptVaultJson,
} from '../../infra/aes256GcmVault.js';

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

/**
 * Encrypt E-Commerce store credentials (Shopify Access Token + Webhook Secret,
 * or WooCommerce Consumer Key/Secret + Webhook Secret) using AES-256-GCM.
 */
export function encryptEcommerceCredentials<T extends Record<string, unknown>>(
  credentials: T,
  overrideSecret?: string
): string {
  return encryptVaultJson('ecommerce', credentials, overrideSecret);
}

/**
 * Decrypt and authenticate AES-256-GCM encrypted E-Commerce credentials.
 */
export function decryptEcommerceCredentials<T = Record<string, any>>(
  encryptedPayload: string,
  overrideSecret?: string
): T {
  return decryptVaultJson<T>('ecommerce', encryptedPayload, overrideSecret);
}
