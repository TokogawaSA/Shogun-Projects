import crypto from 'node:crypto';
import type { Server } from 'node:http';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { Prisma } from '@prisma/client';
import jwt from 'jsonwebtoken';
import app from '../src/app.js';
import { prisma } from '../src/config/db.js';
import { disconnectRedis } from '../src/config/redis.js';
import { JWT_SECRET } from '../src/middleware/auth.js';
import { toTenantUuid, withPopiaRlsTx } from '../src/utils/popiaTenantRls.js';

describe('Phase 1 – External Client Portal Scope & Magic-Link / OTP Access', () => {
  const suffix = crypto.randomUUID().slice(0, 8);
  const tenantId = `tenant-portal-scope-${suffix}`;
  const internalUserEmail = `pm-${suffix}@shogun-studio.co.za`;
  const clientContactEmail = `stakeholder-${suffix}@client-alpha.co.za`;

  let server: Server;
  let baseUrl = '';

  let accountAlphaId = '';
  let accountBetaId = '';
  let contactAlphaId = '';
  let projectAlphaId = '';
  let projectBetaId = '';
  let changeRequestAlphaId = '';
  let changeRequestBetaId = '';
  let invoiceAlphaId = '';
  let invoiceBetaId = '';

  beforeAll(async () => {
    // 1. Seed isolated Tenant, Internal User, two Client Accounts, Contact, Projects, ChangeRequests, and TaxInvoices
    await prisma.tenant.create({
      data: {
        id: tenantId,
        name: 'Cape Town Architects (Pty) Ltd',
      },
    });

    const internalUser = await prisma.user.create({
      data: {
        tenantId,
        email: internalUserEmail,
        passwordHash: 'hashed_unused_for_portal_test',
        displayName: 'Lead Architect',
        role: 'admin',
        isTenantAdmin: true,
      },
    });

    const [accountAlpha, accountBeta] = await Promise.all([
      prisma.account.create({
        data: {
          tenantId,
          accountNumber: `ACC-A-${suffix}`,
          accountName: 'Alpha Property Holdings (Pty) Ltd',
          assignedUserId: internalUser.id,
          createdById: internalUser.id,
        },
      }),
      prisma.account.create({
        data: {
          tenantId,
          accountNumber: `ACC-B-${suffix}`,
          accountName: 'Beta Logistics Group (Pty) Ltd',
          assignedUserId: internalUser.id,
          createdById: internalUser.id,
        },
      }),
    ]);
    accountAlphaId = accountAlpha.id;
    accountBetaId = accountBeta.id;

    const contactAlpha = await prisma.contact.create({
      data: {
        tenantId,
        contactNumber: `CON-A-${suffix}`,
        firstName: 'Lerato',
        lastName: 'Dlamini',
        accountId: accountAlphaId,
        email: clientContactEmail,
        isPrimaryContact: true,
        assignedUserId: internalUser.id,
        createdById: internalUser.id,
      },
    });
    contactAlphaId = contactAlpha.id;

    const [projectAlpha, projectBeta] = await Promise.all([
      prisma.project.create({
        data: {
          tenantId,
          title: 'Waterfront Mixed-Use Tower',
          code: 'WMT-01',
          ownerId: internalUser.id,
          accountId: accountAlphaId,
          primaryContactId: contactAlphaId,
        },
      }),
      prisma.project.create({
        data: {
          tenantId,
          title: 'Durban Cold Storage Hub',
          code: 'DCS-02',
          ownerId: internalUser.id,
          accountId: accountBetaId,
        },
      }),
    ]);
    projectAlphaId = projectAlpha.id;
    projectBetaId = projectBeta.id;

    const [crAlpha, crBeta, invAlpha, invBeta] = await Promise.all([
      prisma.clientChangeRequest.create({
        data: {
          tenantId,
          projectId: projectAlphaId,
          title: 'Upgrade Curtain Wall Glazing to Low-E Triple Pane',
          description: 'Thermal efficiency upgrade for West Facade.',
          costImpact: 145000,
          scheduleDaysImpact: 7,
          status: 'pending',
        },
      }),
      prisma.clientChangeRequest.create({
        data: {
          tenantId,
          projectId: projectBetaId,
          title: 'Add Backup Solar Inverter Array',
          description: '200kVA hybrid backup system.',
          costImpact: 320000,
          scheduleDaysImpact: 14,
          status: 'pending',
        },
      }),
      prisma.taxInvoice.create({
        data: {
          tenantId,
          invoiceNumber: `INV-A-${suffix}`,
          accountId: accountAlphaId,
          projectId: projectAlphaId,
          status: 'ISSUED',
          currency: 'ZAR',
          subtotalExclVat: new Prisma.Decimal('50000.00'),
          vatAmount: new Prisma.Decimal('7500.00'),
          totalInclVat: new Prisma.Decimal('57500.00'),
          amountPaid: new Prisma.Decimal('0.00'),
          dueDate: new Date(Date.now() + 30 * 86400000),
        },
      }),
      prisma.taxInvoice.create({
        data: {
          tenantId,
          invoiceNumber: `INV-B-${suffix}`,
          accountId: accountBetaId,
          projectId: projectBetaId,
          status: 'ISSUED',
          currency: 'ZAR',
          subtotalExclVat: new Prisma.Decimal('80000.00'),
          vatAmount: new Prisma.Decimal('12000.00'),
          totalInclVat: new Prisma.Decimal('92000.00'),
          amountPaid: new Prisma.Decimal('0.00'),
          dueDate: new Date(Date.now() + 30 * 86400000),
        },
      }),
    ]);
    changeRequestAlphaId = crAlpha.id;
    changeRequestBetaId = crBeta.id;
    invoiceAlphaId = invAlpha.id;
    invoiceBetaId = invBeta.id;

    server = app.listen(0);
    const addr = server.address();
    const port = typeof addr === 'object' && addr ? addr.port : 0;
    baseUrl = `http://127.0.0.1:${port}`;
  }, 60000);

  afterAll(async () => {
    try {
      if (server) {
        await new Promise<void>((resolve) => server.close(() => resolve()));
      }
      // Clean up mutable domain records (AuditTrailEntry and PopiaAuditLog are strictly append-only via DB triggers)
      await prisma.taxInvoice.deleteMany({ where: { tenantId } });
      await prisma.clientChangeRequest.deleteMany({ where: { tenantId } });
      await prisma.project.deleteMany({ where: { tenantId } });
      await prisma.contact.deleteMany({ where: { tenantId } });
      await prisma.account.deleteMany({ where: { tenantId } });
      await prisma.user.deleteMany({ where: { tenantId } });
    } finally {
      await disconnectRedis();
      await prisma.$disconnect();
    }
  }, 30000);

  it('authenticates external Contact via magic-link/OTP, allows approving own Account ClientChangeRequest with immutable audit logs, and returns 403 Forbidden on internal /api/v1/crm/deals and other accounts invoices', async () => {
    // 1. Request magic-link / 6-digit OTP for Contact Alpha
    const reqLinkRes = await fetch(`${baseUrl}/api/v1/portal/auth/request-link`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: clientContactEmail,
        tenantId,
      }),
    });

    expect(reqLinkRes.status).toBe(200);
    const reqLinkBody = (await reqLinkRes.json()) as any;
    expect(reqLinkBody.ok).toBe(true);
    expect(reqLinkBody.devPreview?.otp).toMatch(/^\d{6}$/);

    // 2. Verify 6-digit OTP and obtain scoped EXTERNAL_CLIENT JWT
    const verifyRes = await fetch(`${baseUrl}/api/v1/portal/auth/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: clientContactEmail,
        otp: reqLinkBody.devPreview.otp,
      }),
    });

    expect(verifyRes.status).toBe(200);
    const verifyBody = (await verifyRes.json()) as any;
    expect(typeof verifyBody.token).toBe('string');
    expect(verifyBody.role).toBe('EXTERNAL_CLIENT');

    const portalJwt = verifyBody.token as string;
    const decoded = jwt.verify(portalJwt, JWT_SECRET) as any;
    expect(decoded.role).toBe('EXTERNAL_CLIENT');
    expect(decoded.accountId).toBe(accountAlphaId);
    expect(decoded.contactId).toBe(contactAlphaId);
    expect(decoded.tenantId).toBe(tenantId);

    const authHeaders = {
      Authorization: `Bearer ${portalJwt}`,
      'Content-Type': 'application/json',
    };

    // 3. EXTERNAL_CLIENT can approve a ClientChangeRequest for their OWN Account
    const approveRes = await fetch(
      `${baseUrl}/api/v1/portal/approvals/change-requests/${changeRequestAlphaId}/decision`,
      {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          decision: 'approved',
          signerName: 'Lerato Dlamini',
          comment: 'Approved per board resolution #42.',
        }),
      }
    );

    expect(approveRes.status).toBe(200);
    const approveBody = (await approveRes.json()) as any;
    expect(approveBody.changeRequest.status).toBe('approved');
    expect(approveBody.audit.signerName).toBe('Lerato Dlamini');
    expect(approveBody.audit.auditTrailEntryId).toBeTruthy();
    expect(approveBody.audit.popiaAuditLogId).toBeTruthy();

    // Verify immutable records were persisted to AuditTrailEntry and PopiaAuditLog
    const auditRow = await prisma.auditTrailEntry.findUnique({
      where: { id: approveBody.audit.auditTrailEntryId },
    });
    expect(auditRow).not.toBeNull();
    expect(auditRow?.entityType).toBe('ClientChangeRequest');
    expect(auditRow?.entityId).toBe(changeRequestAlphaId);
    expect(auditRow?.rowHash).toHaveLength(64);

    const popiaRow = await withPopiaRlsTx(tenantId, async (tx) => {
      return tx.popiaAuditLog.findFirst({
        where: {
          tenantId: toTenantUuid(tenantId),
          entityType: 'ClientChangeRequest',
          entityId: changeRequestAlphaId,
          action: 'PORTAL_CHANGE_REQUEST_APPROVED',
        },
      });
    });
    expect(popiaRow).not.toBeNull();
    expect(popiaRow?.rowHash).toHaveLength(64);

    // 4. EXTERNAL_CLIENT receives 403 Forbidden on internal /api/v1/crm/deals (and /api/settings)
    const crmDealsRes = await fetch(`${baseUrl}/api/v1/crm/deals`, {
      method: 'GET',
      headers: authHeaders,
    });
    expect(crmDealsRes.status).toBe(403);

    const settingsRes = await fetch(`${baseUrl}/api/v1/settings/config`, {
      method: 'GET',
      headers: authHeaders,
    });
    expect(settingsRes.status).toBe(403);

    // 5. EXTERNAL_CLIENT receives 403 Forbidden on ANOTHER account's ClientChangeRequest
    const otherCrRes = await fetch(
      `${baseUrl}/api/v1/portal/approvals/change-requests/${changeRequestBetaId}/decision`,
      {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          decision: 'approved',
          signerName: 'Lerato Dlamini',
        }),
      }
    );
    expect(otherCrRes.status).toBe(403);

    // 6. EXTERNAL_CLIENT receives ONLY their own account's invoices in list
    const listInvoicesRes = await fetch(`${baseUrl}/api/v1/portal/invoices`, {
      method: 'GET',
      headers: authHeaders,
    });
    expect(listInvoicesRes.status).toBe(200);
    const listInvoicesBody = (await listInvoicesRes.json()) as any;
    const returnedIds = (listInvoicesBody.invoices || []).map((i: any) => i.id);
    expect(returnedIds).toContain(invoiceAlphaId);
    expect(returnedIds).not.toContain(invoiceBetaId);

    // 7. EXTERNAL_CLIENT receives 403 Forbidden on ANOTHER account's invoice detail, PDF, and checkout
    const otherInvRes = await fetch(`${baseUrl}/api/v1/portal/invoices/${invoiceBetaId}`, {
      method: 'GET',
      headers: authHeaders,
    });
    expect(otherInvRes.status).toBe(403);

    const otherInvPdfRes = await fetch(`${baseUrl}/api/v1/portal/invoices/${invoiceBetaId}/pdf`, {
      method: 'GET',
      headers: authHeaders,
    });
    expect(otherInvPdfRes.status).toBe(403);

    const otherInvCheckoutRes = await fetch(
      `${baseUrl}/api/v1/portal/invoices/${invoiceBetaId}/checkout`,
      {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ defaultPaymentMethod: 'PAYSHAP' }),
      }
    );
    expect(otherInvCheckoutRes.status).toBe(403);
  });
});
