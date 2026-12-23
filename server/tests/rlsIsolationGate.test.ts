import crypto from 'node:crypto';
import { Prisma } from '@prisma/client';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { prisma } from '../src/config/db.js';
import { disconnectRedis } from '../src/config/redis.js';
import { withTenantTx } from '../src/utils/tenantTx.js';
import { withPopiaRlsTx } from '../src/utils/popiaTenantRls.js';
import {
  AUDIT_GENESIS_HASH,
  computeAuditRowHash,
  insertChainedAuditTrailEntry,
  insertChainedPopiaAuditLog,
  verifyAuditChain,
  verifySystemAuditTrailChain,
} from '../src/services/auditIntegrityService.js';

interface SeededTenantFixture {
  tenantId: string;
  userId: string;
  accountId: string;
  contactId: string;
  dealId: string;
  crmDocumentId: string;
  projectId: string;
  taxInvoiceId: string;
  consentId: string;
  popiaAuditLogIds: string[];
  systemAuditIds: string[];
}

async function seedTenantFixture(label: string): Promise<SeededTenantFixture> {
  const tenantId = crypto.randomUUID();
  const suffix = tenantId.slice(0, 8);

  await prisma.tenant.create({
    data: {
      id: tenantId,
      name: `RLS Gate ${label} (${suffix})`,
    },
  });

  const user = await prisma.user.create({
    data: {
      tenantId,
      email: `rls.${label.toLowerCase()}.${suffix}@shogun.co.za`,
      passwordHash: 'hashed_test_password',
      displayName: `${label} Admin`,
      role: 'information_officer',
      isTenantAdmin: true,
    },
  });

  const seeded = await withTenantTx(tenantId, async (tx) => {
    const account = await tx.account.create({
      data: {
        tenantId,
        accountNumber: `ACC-${label}-${suffix}`,
        accountName: `${label} Holdings (Pty) Ltd`,
        assignedUserId: user.id,
        createdById: user.id,
      },
    });

    const contact = await tx.contact.create({
      data: {
        tenantId,
        contactNumber: `CON-${label}-${suffix}`,
        firstName: label,
        lastName: 'Executive',
        accountId: account.id,
        email: `contact.${label.toLowerCase()}.${suffix}@shogun.co.za`,
        assignedUserId: user.id,
        createdById: user.id,
      },
    });

    const deal = await tx.deal.create({
      data: {
        tenantId,
        dealNumber: `DEAL-${label}-${suffix}`,
        dealName: `${label} Enterprise Rollout`,
        accountId: account.id,
        contactId: contact.id,
        amount: 250000,
        currency: 'ZAR',
        closingDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        assignedUserId: user.id,
        createdById: user.id,
      },
    });

    const crmDocument = await tx.crmDocument.create({
      data: {
        tenantId,
        documentNumber: `DOC-${label}-${suffix}`,
        title: `${label} Master Services Agreement`,
        documentType: 'msa',
        status: 'signed',
        accountId: account.id,
        dealId: deal.id,
        storageMode: 'external',
        fileUrl: 'https://docs.shogun.co.za/msa.pdf',
        uploadedById: user.id,
      },
    });

    const project = await tx.project.create({
      data: {
        tenantId,
        title: `${label} Implementation Project`,
        ownerId: user.id,
        accountId: account.id,
        dealId: deal.id,
        primaryContactId: contact.id,
      },
    });

    const taxInvoice = await tx.taxInvoice.create({
      data: {
        tenantId,
        invoiceNumber: `INV-${label}-${suffix}`,
        accountId: account.id,
        projectId: project.id,
        status: 'ISSUED',
        currency: 'ZAR',
        subtotalExclVat: new Prisma.Decimal('10000.00'),
        vatAmount: new Prisma.Decimal('1500.00'),
        totalInclVat: new Prisma.Decimal('11500.00'),
        amountPaid: new Prisma.Decimal('0.00'),
        dueDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
      },
    });

    const sysAudit1 = await insertChainedAuditTrailEntry(tx, {
      tenantId,
      entityType: 'Account',
      entityId: account.id,
      action: 'create',
      performedBy: user.id,
      description: `Created ${label} account`,
      newState: { accountName: account.accountName, tier: 'enterprise' },
      timestamp: new Date(Date.now() - 2000),
    });

    const sysAudit2 = await insertChainedAuditTrailEntry(tx, {
      tenantId,
      entityType: 'TaxInvoice',
      entityId: taxInvoice.id,
      action: 'issue_invoice',
      performedBy: user.id,
      description: `Issued ${label} invoice`,
      previousState: { status: 'DRAFT' },
      newState: { status: 'ISSUED', totalInclVat: '11500.00' },
      timestamp: new Date(Date.now() - 1000),
    });

    return {
      accountId: account.id,
      contactId: contact.id,
      dealId: deal.id,
      crmDocumentId: crmDocument.id,
      projectId: project.id,
      taxInvoiceId: taxInvoice.id,
      systemAuditIds: [sysAudit1.id, sysAudit2.id],
    };
  });

  const popiaSeeded = await withPopiaRlsTx(tenantId, async (tx, tenantUuid) => {
    const consent = await tx.popiaConsentRecord.create({
      data: {
        tenantId: tenantUuid,
        subjectType: 'contact',
        subjectId: seeded.contactId,
        purpose: 'crm_processing',
        lawfulBasis: 'consent',
        granted: true,
        sourceIp: '127.0.0.1',
      },
    });

    const audit1 = await insertChainedPopiaAuditLog(tx, {
      tenantId: tenantUuid,
      actorUserId: user.id,
      actorAgent: 'human',
      action: 'CONSENT_CHANGE',
      entityType: 'contact',
      entityId: seeded.contactId,
      fieldsAccessed: { granted: true, purpose: 'crm_processing', label },
      ipAddress: '127.0.0.1',
      createdAt: new Date(Date.now() - 3000),
    });

    const audit2 = await insertChainedPopiaAuditLog(tx, {
      tenantId: tenantUuid,
      actorUserId: user.id,
      actorAgent: 'Auditor',
      action: 'READ_PII',
      entityType: 'contact',
      entityId: seeded.contactId,
      fieldsAccessed: { fields: ['email', 'firstName'], reason: 'compliance_check' },
      ipAddress: '127.0.0.1',
      createdAt: new Date(Date.now() - 1500),
    });

    return {
      consentId: consent.id,
      popiaAuditLogIds: [audit1.id, audit2.id],
    };
  });

  return {
    tenantId,
    userId: user.id,
    ...seeded,
    ...popiaSeeded,
  };
}

describe('Phase 1 – Tamper-Evident Audit Trails & Cross-Tenant RLS Isolation Gate', () => {
  let tenantA: SeededTenantFixture;
  let tenantB: SeededTenantFixture;

  beforeAll(async () => {
    [tenantA, tenantB] = await Promise.all([
      seedTenantFixture('TenantA'),
      seedTenantFixture('TenantB'),
    ]);
  });

  afterAll(async () => {
    // Clean up mutable domain records; immutable audit rows intentionally remain append-only
    for (const fixture of [tenantA, tenantB]) {
      if (!fixture) continue;
      try {
        await withTenantTx(fixture.tenantId, async (tx) => {
          await tx.taxInvoice.deleteMany({ where: { id: fixture.taxInvoiceId } });
          await tx.crmDocument.deleteMany({ where: { id: fixture.crmDocumentId } });
          await tx.project.deleteMany({ where: { id: fixture.projectId } });
          await tx.deal.deleteMany({ where: { id: fixture.dealId } });
          await tx.contact.deleteMany({ where: { id: fixture.contactId } });
          await tx.account.deleteMany({ where: { id: fixture.accountId } });
        });
        await withPopiaRlsTx(fixture.tenantId, async (tx) => {
          await tx.popiaConsentRecord.deleteMany({ where: { id: fixture.consentId } });
        });
      } catch {
        // Ignore cleanup errors on partial setup
      }
    }

    await disconnectRedis().catch(() => {});
    await prisma.$disconnect();
  });

  it('blocks cross-tenant leakage across Account, Contact, Deal, Project, TaxInvoice, PopiaConsentRecord, PopiaAuditLog, and AuditTrailEntry via PostgreSQL RLS', async () => {
    await withTenantTx(tenantB.tenantId, async (tx) => {
      // Query Tenant A records by exact ID WITHOUT a tenantId filter — PostgreSQL RLS must hide all of them
      const [
        leakedAccount,
        leakedContact,
        leakedDeal,
        leakedCrmDocument,
        leakedProject,
        leakedInvoice,
        leakedConsent,
        leakedPopiaAudit,
        leakedSystemAudit,
      ] = await Promise.all([
        tx.account.findUnique({ where: { id: tenantA.accountId } }),
        tx.contact.findUnique({ where: { id: tenantA.contactId } }),
        tx.deal.findUnique({ where: { id: tenantA.dealId } }),
        tx.crmDocument.findUnique({ where: { id: tenantA.crmDocumentId } }),
        tx.project.findUnique({ where: { id: tenantA.projectId } }),
        tx.taxInvoice.findUnique({ where: { id: tenantA.taxInvoiceId } }),
        tx.popiaConsentRecord.findUnique({ where: { id: tenantA.consentId } }),
        tx.popiaAuditLog.findUnique({ where: { id: tenantA.popiaAuditLogIds[0] } }),
        tx.auditTrailEntry.findUnique({ where: { id: tenantA.systemAuditIds[0] } }),
      ]);

      expect(leakedAccount).toBeNull();
      expect(leakedContact).toBeNull();
      expect(leakedDeal).toBeNull();
      expect(leakedCrmDocument).toBeNull();
      expect(leakedProject).toBeNull();
      expect(leakedInvoice).toBeNull();
      expect(leakedConsent).toBeNull();
      expect(leakedPopiaAudit).toBeNull();
      expect(leakedSystemAudit).toBeNull();

      // Also verify list queries filtered by Tenant A IDs return []
      const [
        leakedAccountsList,
        leakedInvoicesList,
        leakedPopiaAuditsList,
        leakedSystemAuditsList,
      ] = await Promise.all([
        tx.account.findMany({ where: { id: tenantA.accountId } }),
        tx.taxInvoice.findMany({ where: { id: tenantA.taxInvoiceId } }),
        tx.popiaAuditLog.findMany({ where: { id: { in: tenantA.popiaAuditLogIds } } }),
        tx.auditTrailEntry.findMany({ where: { id: { in: tenantA.systemAuditIds } } }),
      ]);

      expect(leakedAccountsList).toEqual([]);
      expect(leakedInvoicesList).toEqual([]);
      expect(leakedPopiaAuditsList).toEqual([]);
      expect(leakedSystemAuditsList).toEqual([]);

      // Confirm Tenant B can still read its own records under RLS
      const ownAccount = await tx.account.findUnique({ where: { id: tenantB.accountId } });
      const ownCrmDocument = await tx.crmDocument.findUnique({
        where: { id: tenantB.crmDocumentId },
      });
      const ownInvoice = await tx.taxInvoice.findUnique({ where: { id: tenantB.taxInvoiceId } });
      const ownPopiaAudit = await tx.popiaAuditLog.findUnique({
        where: { id: tenantB.popiaAuditLogIds[0] },
      });
      expect(ownAccount?.id).toBe(tenantB.accountId);
      expect(ownCrmDocument?.id).toBe(tenantB.crmDocumentId);
      expect(ownInvoice?.id).toBe(tenantB.taxInvoiceId);
      expect(ownPopiaAudit?.id).toBe(tenantB.popiaAuditLogIds[0]);
    });
  });

  it('rejects raw SQL UPDATE and DELETE on popia_audit_logs via PostgreSQL append-only trigger', async () => {
    const targetId = tenantA.popiaAuditLogIds[0];

    await expect(
      prisma.$executeRaw`UPDATE "popia_audit_logs" SET "action" = 'TAMPERED' WHERE "id" = ${targetId}::uuid`
    ).rejects.toThrow(/Audit logs are strictly append-only: UPDATE on popia_audit_logs is prohibited/i);

    await expect(
      prisma.$executeRaw`DELETE FROM "popia_audit_logs" WHERE "id" = ${targetId}::uuid`
    ).rejects.toThrow(/Audit logs are strictly append-only: DELETE on popia_audit_logs is prohibited/i);
  });

  it('rejects raw SQL UPDATE and DELETE on system_audit_trail (AuditTrailEntry) via PostgreSQL append-only trigger', async () => {
    const targetId = tenantA.systemAuditIds[0];

    await expect(
      prisma.$executeRaw`UPDATE "system_audit_trail" SET "action" = 'TAMPERED' WHERE "id" = ${targetId}`
    ).rejects.toThrow(/Audit logs are strictly append-only: UPDATE on system_audit_trail is prohibited/i);

    await expect(
      prisma.$executeRaw`DELETE FROM "system_audit_trail" WHERE "id" = ${targetId}`
    ).rejects.toThrow(/Audit logs are strictly append-only: DELETE on system_audit_trail is prohibited/i);
  });

  it('maintains valid cryptographic SHA-256 hash chains across PopiaAuditLog and AuditTrailEntry', async () => {
    // 1. Verify PopiaAuditLog chain for Tenant A
    const popiaProof = await verifyAuditChain(tenantA.tenantId);
    expect(popiaProof.valid).toBe(true);
    expect(popiaProof.checkedCount).toBe(2);
    expect(popiaProof.brokenLinks).toEqual([]);
    expect(popiaProof.firstRowHash).toMatch(/^[a-f0-9]{64}$/);
    expect(popiaProof.lastRowHash).toMatch(/^[a-f0-9]{64}$/);
    expect(popiaProof.firstRowHash).not.toBe(popiaProof.lastRowHash);

    // Confirm genesis linkage and rowHash formula directly
    const rows = await withPopiaRlsTx(tenantA.tenantId, (tx, tenantUuid) =>
      tx.popiaAuditLog.findMany({
        where: { tenantId: tenantUuid },
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      })
    );
    expect(rows[0].previousRowHash).toBeNull();
    expect(rows[1].previousRowHash).toBe(rows[0].rowHash);
    expect(rows[0].rowHash).toBe(
      computeAuditRowHash({
        previousRowHash: AUDIT_GENESIS_HASH,
        tenantId: rows[0].tenantId,
        actorUserId: rows[0].actorUserId,
        action: rows[0].action,
        entityType: rows[0].entityType,
        entityId: rows[0].entityId,
        payload: rows[0].fieldsAccessed,
        createdAt: rows[0].createdAt,
      })
    );

    // 2. Verify date-window boundary check (starting at second record checks link to first)
    const windowedProof = await verifyAuditChain(tenantA.tenantId, rows[1].createdAt, null);
    expect(windowedProof.valid).toBe(true);
    expect(windowedProof.checkedCount).toBe(1);
    expect(windowedProof.brokenLinks).toEqual([]);

    // 3. Verify AuditTrailEntry (system_audit_trail) chain for Tenant A
    const systemProof = await verifySystemAuditTrailChain(tenantA.tenantId);
    expect(systemProof.valid).toBe(true);
    expect(systemProof.checkedCount).toBe(2);
    expect(systemProof.brokenLinks).toEqual([]);
    expect(systemProof.firstRowHash).toMatch(/^[a-f0-9]{64}$/);
    expect(systemProof.lastRowHash).toMatch(/^[a-f0-9]{64}$/);
  });
});
