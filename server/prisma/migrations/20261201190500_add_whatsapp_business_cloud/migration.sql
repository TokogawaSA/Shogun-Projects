-- CreateTable
CREATE TABLE "whatsapp_message_logs" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "accountId" TEXT,
    "contactId" TEXT,
    "recipientPhone" TEXT,
    "bsuid" TEXT,
    "waMessageId" TEXT NOT NULL,
    "direction" TEXT NOT NULL,
    "templateName" TEXT,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "deliveryStatus" TEXT NOT NULL DEFAULT 'QUEUED',
    "interactiveActionId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "whatsapp_message_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "whatsapp_message_logs_waMessageId_key" ON "whatsapp_message_logs"("waMessageId");

-- CreateIndex
CREATE INDEX "whatsapp_message_logs_tenantId_idx" ON "whatsapp_message_logs"("tenantId");

-- CreateIndex
CREATE INDEX "whatsapp_message_logs_tenantId_entityType_entityId_idx" ON "whatsapp_message_logs"("tenantId", "entityType", "entityId");

-- CreateIndex
CREATE INDEX "whatsapp_message_logs_tenantId_recipientPhone_idx" ON "whatsapp_message_logs"("tenantId", "recipientPhone");

-- CreateIndex
CREATE INDEX "whatsapp_message_logs_tenantId_bsuid_idx" ON "whatsapp_message_logs"("tenantId", "bsuid");

-- ============================================================================
-- Meta WhatsApp Business Cloud API: Row-Level Security (RLS) Tenant Isolation
-- ============================================================================

ALTER TABLE "whatsapp_message_logs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "whatsapp_message_logs" FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS whatsapp_message_logs_tenant_isolation ON "whatsapp_message_logs";
CREATE POLICY whatsapp_message_logs_tenant_isolation ON "whatsapp_message_logs"
    FOR ALL
    USING ("tenantId"::text = NULLIF(current_setting('app.current_tenant_id', true), ''))
    WITH CHECK ("tenantId"::text = NULLIF(current_setting('app.current_tenant_id', true), ''));

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'shogun_rls_enforced') THEN
        CREATE ROLE shogun_rls_enforced NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
    END IF;
END
$$;

GRANT USAGE ON SCHEMA public TO shogun_rls_enforced;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE "whatsapp_message_logs" TO shogun_rls_enforced;
