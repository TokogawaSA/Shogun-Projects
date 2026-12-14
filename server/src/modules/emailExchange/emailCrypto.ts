import {
  encryptVaultJson,
  decryptVaultJson,
} from '../../infra/aes256GcmVault.js';

export interface GoogleOAuthCredentials {
  accessToken: string;
  refreshToken?: string;
  expiresAt?: string;
}

export interface MicrosoftOAuthCredentials {
  accessToken: string;
  refreshToken?: string;
  expiresAt?: string;
  subscriptionId?: string;
  subscriptionExpiresAt?: string;
}

export interface ImapSmtpCredentials {
  imapHost: string;
  imapPort: number;
  imapSecure: boolean;
  smtpHost: string;
  smtpPort: number;
  smtpSecure: boolean;
  username: string;
  password: string;
}

export type EmailAccountCredentials =
  | GoogleOAuthCredentials
  | MicrosoftOAuthCredentials
  | ImapSmtpCredentials;

export function encryptEmailCredentials<T extends Record<string, any>>(
  credentials: T,
  overrideSecret?: string
): string {
  return encryptVaultJson('email_exchange', credentials, overrideSecret);
}

export function decryptEmailCredentials<T = Record<string, any>>(
  encryptedPayload: string,
  overrideSecret?: string
): T {
  return decryptVaultJson<T>('email_exchange', encryptedPayload, overrideSecret);
}
