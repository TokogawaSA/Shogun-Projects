-- CreateTable
CREATE TABLE "crm_documents" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "documentNumber" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "documentType" TEXT NOT NULL DEFAULT 'contractual_agreement',
    "status" TEXT NOT NULL DEFAULT 'draft',
    "version" TEXT NOT NULL DEFAULT '1.0',
    "parentDocumentId" TEXT,
    "accountId" TEXT,
    "dealId" TEXT,
    "storageMode" TEXT NOT NULL DEFAULT 'external',
    "storageKey" TEXT,
    "fileName" TEXT,
    "fileUrl" TEXT,
    "mimeType" TEXT,
    "fileSize" INTEGER NOT NULL DEFAULT 0,
    "effectiveDate" TIMESTAMP(3),
    "expiryDate" TIMESTAMP(3),
    "signedDate" TIMESTAMP(3),
    "signatoryName" TEXT,
    "signatoryEmail" TEXT,
    "internalSignatory" TEXT,
    "notes" TEXT,
    "uploadedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "crm_documents_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "crm_documents_tenantId_idx" ON "crm_documents"("tenantId");
CREATE INDEX "crm_documents_tenantId_accountId_idx" ON "crm_documents"("tenantId", "accountId");
CREATE INDEX "crm_documents_tenantId_dealId_idx" ON "crm_documents"("tenantId", "dealId");
CREATE INDEX "crm_documents_tenantId_status_idx" ON "crm_documents"("tenantId", "status");
CREATE INDEX "crm_documents_tenantId_documentType_idx" ON "crm_documents"("tenantId", "documentType");
CREATE INDEX "crm_documents_tenantId_expiryDate_idx" ON "crm_documents"("tenantId", "expiryDate");
CREATE INDEX "crm_documents_parentDocumentId_idx" ON "crm_documents"("parentDocumentId");

-- AddForeignKey
ALTER TABLE "crm_documents" ADD CONSTRAINT "crm_documents_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "crm_documents" ADD CONSTRAINT "crm_documents_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "crm_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "crm_documents" ADD CONSTRAINT "crm_documents_dealId_fkey" FOREIGN KEY ("dealId") REFERENCES "crm_deals"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "crm_documents" ADD CONSTRAINT "crm_documents_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "crm_documents" ADD CONSTRAINT "crm_documents_parentDocumentId_fkey" FOREIGN KEY ("parentDocumentId") REFERENCES "crm_documents"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- ============================================================================
-- CRM Documentation: Row-Level Security (RLS) Tenant Isolation
-- ============================================================================

ALTER TABLE "crm_documents" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "crm_documents" FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS crm_documents_tenant_isolation ON "crm_documents";
CREATE POLICY crm_documents_tenant_isolation ON "crm_documents"
    FOR ALL
    USING ("tenantId"::text = NULLIF(current_setting('app.current_tenant_id', true), ''))
    WITH CHECK ("tenantId"::text = NULLIF(current_setting('app.current_tenant_id', true), ''));

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'shogun_rls_enforced') THEN
        CREATE ROLE shogun_rls_enforced NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
    END IF;
    GRANT USAGE ON SCHEMA public TO shogun_rls_enforced;
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE "crm_documents" TO shogun_rls_enforced;
EXCEPTION
    WHEN insufficient_privilege THEN
        RAISE NOTICE 'Skipping shogun_rls_enforced role/grant setup due to managed DB privileges';
END
$$;
