import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { describe, it, expect } from 'vitest';
import {
  authenticateTenant,
  authenticatePortalSession,
  requireTenantAdmin,
  requireRoles,
  JWT_SECRET,
} from '../src/middleware/auth.js';
import { AuthUserClaims, EXTERNAL_CLIENT_ROLE } from '../src/types/auth.js';
import { interpolateTemplateTokens } from '../src/workers/emailWorker.js';

function createMockRes() {
  return {
    statusCode: 200,
    body: undefined as unknown,
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(data: unknown) {
      this.body = data;
      return this;
    },
  };
}

describe('JWT Authentication, Portal Scope & RBAC Middleware Gate', () => {
  it('hashes and verifies passwords via bcrypt', async () => {
    const plain = 'SuperSecurePassword123!';
    const hash = await bcrypt.hash(plain, 10);
    expect(hash.startsWith('$2')).toBe(true);
    expect(await bcrypt.compare(plain, hash)).toBe(true);
    expect(await bcrypt.compare('WrongPassword', hash)).toBe(false);
  });

  it('enforces authenticateTenant on valid, missing, tampered, and external portal tokens', () => {
    const claims: AuthUserClaims = {
      userId: 'user_cuid_12345',
      tenantId: 'tenant_cuid_67890',
      email: 'admin@shogunate.io',
      role: 'admin',
      isTenantAdmin: true,
      profileId: 'profile_admin_001',
      roleId: 'role_top_level',
    };
    const validToken = jwt.sign(claims, JWT_SECRET, { algorithm: 'HS256', expiresIn: '1h' });

    const reqValid: any = { headers: { authorization: `Bearer ${validToken}` } };
    const resValid: any = createMockRes();
    let nextCalled = false;
    authenticateTenant(reqValid, resValid, () => {
      nextCalled = true;
    });
    expect(nextCalled).toBe(true);
    expect(reqValid.user?.tenantId).toBe(claims.tenantId);

    const reqMissing: any = { headers: {} };
    const resMissing: any = createMockRes();
    nextCalled = false;
    authenticateTenant(reqMissing, resMissing, () => {
      nextCalled = true;
    });
    expect(nextCalled).toBe(false);
    expect(resMissing.statusCode).toBe(401);

    const reqTampered: any = { headers: { authorization: 'Bearer invalid.tampered.token' } };
    const resTampered: any = createMockRes();
    nextCalled = false;
    authenticateTenant(reqTampered, resTampered, () => {
      nextCalled = true;
    });
    expect(nextCalled).toBe(false);
    expect(resTampered.statusCode).toBe(401);

    const portalToken = jwt.sign(
      {
        userId: 'contact_1',
        tenantId: 'tenant_cuid_67890',
        email: 'client@acme.co.za',
        role: EXTERNAL_CLIENT_ROLE,
        scope: 'EXTERNAL_CLIENT_PORTAL',
      },
      JWT_SECRET,
      { algorithm: 'HS256', expiresIn: '1h' }
    );
    const reqPortalOnInternal: any = { headers: { authorization: `Bearer ${portalToken}` } };
    const resPortalOnInternal: any = createMockRes();
    nextCalled = false;
    authenticateTenant(reqPortalOnInternal, resPortalOnInternal, () => {
      nextCalled = true;
    });
    expect(nextCalled).toBe(false);
    expect(resPortalOnInternal.statusCode).toBe(403);
  });

  it('blocks EXTERNAL_CLIENT_PORTAL tokens missing accountId or contactId in authenticatePortalSession', () => {
    const incompleteScopeToken = jwt.sign(
      {
        userId: 'contact_1',
        tenantId: 'tenant_cuid_67890',
        email: 'client@acme.co.za',
        role: 'developer',
        scope: 'EXTERNAL_CLIENT_PORTAL',
      },
      JWT_SECRET,
      { algorithm: 'HS256', expiresIn: '1h' }
    );
    const req: any = { headers: { authorization: `Bearer ${incompleteScopeToken}` } };
    const res: any = createMockRes();
    let nextCalled = false;
    authenticatePortalSession(req, res, () => {
      nextCalled = true;
    });
    expect(nextCalled).toBe(false);
    expect(res.statusCode).toBe(403);
  });

  it('enforces requireTenantAdmin and requireRoles gates', () => {
    const resAdmin: any = createMockRes();
    let nextCalled = false;
    requireTenantAdmin({ user: { userId: 'u1', tenantId: 't1', isTenantAdmin: true } } as any, resAdmin, () => {
      nextCalled = true;
    });
    expect(nextCalled).toBe(true);

    const resNonAdmin: any = createMockRes();
    nextCalled = false;
    requireTenantAdmin({ user: { userId: 'u2', tenantId: 't1', isTenantAdmin: false } } as any, resNonAdmin, () => {
      nextCalled = true;
    });
    expect(nextCalled).toBe(false);
    expect(resNonAdmin.statusCode).toBe(403);

    const managerGuard = requireRoles(['admin', 'project_manager']);
    const resDev: any = createMockRes();
    nextCalled = false;
    managerGuard({ user: { userId: 'u3', tenantId: 't1', role: 'developer', isTenantAdmin: false } } as any, resDev, () => {
      nextCalled = true;
    });
    expect(nextCalled).toBe(false);
    expect(resDev.statusCode).toBe(403);

    const resPm: any = createMockRes();
    nextCalled = false;
    managerGuard({ user: { userId: 'u4', tenantId: 't1', role: 'project_manager', isTenantAdmin: false } } as any, resPm, () => {
      nextCalled = true;
    });
    expect(nextCalled).toBe(true);
  });

  it('interpolates email template variables and replaces missing keys with empty strings', () => {
    expect(
      interpolateTemplateTokens(
        'Hello {{contactName}}, your project for {{accountName}} with budget {{amount}} ZAR is ready!',
        { contactName: 'Jane Doe', accountName: 'Acme Corp', amount: 150000 }
      )
    ).toBe('Hello Jane Doe, your project for Acme Corp with budget 150000 ZAR is ready!');

    expect(
      interpolateTemplateTokens('Welcome {{userName}}! Reference code: {{refCode}}.', {
        userName: 'SentinelLead',
      })
    ).toBe('Welcome SentinelLead! Reference code: .');
  });
});
