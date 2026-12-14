export const EXTERNAL_CLIENT_ROLE = 'EXTERNAL_CLIENT' as const;

export interface AuthUserClaims {
  userId: string;
  tenantId: string;
  email: string;
  role: string;
  isTenantAdmin: boolean;
  profileId?: string | null;
  roleId?: string | null;
  /** External Client Portal scoped claims (present when role === 'EXTERNAL_CLIENT') */
  accountId?: string | null;
  contactId?: string | null;
  scope?: 'INTERNAL' | 'EXTERNAL_CLIENT_PORTAL';
}

export type TenantContext = AuthUserClaims;

declare global {
  namespace Express {
    interface Request {
      user?: AuthUserClaims;
      tenantContext?: TenantContext;
      tenantId?: string;
    }
  }
}
