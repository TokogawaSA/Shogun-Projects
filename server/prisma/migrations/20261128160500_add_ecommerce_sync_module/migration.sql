-- CreateTable
CREATE TABLE "ecommerce_store_connections" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "platform" TEXT NOT NULL,
    "storeName" TEXT NOT NULL,
    "storeUrl" TEXT NOT NULL,
    "encryptedCredentials" TEXT NOT NULL,
    "syncDirection" TEXT NOT NULL DEFAULT 'ONE_WAY_TO_CRM',
    "autoCreateInvoices" BOOLEAN NOT NULL DEFAULT true,
    "fulfillmentProjectTemplateId" TEXT,
    "lastSyncedAt" TIMESTAMP(3),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ecommerce_store_connections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ecommerce_entity_maps" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "storeId" UUID NOT NULL,
    "entityType" TEXT NOT NULL,
    "externalId" TEXT NOT NULL,
    "internalId" TEXT NOT NULL,
    "lastExternalUpdatedAt" TIMESTAMP(3),
    "syncHash" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ecommerce_entity_maps_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ecommerce_sync_logs" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "storeId" UUID NOT NULL,
    "direction" TEXT NOT NULL,
    "topic" TEXT NOT NULL,
    "externalId" TEXT,
    "status" TEXT NOT NULL,
    "errorMessage" TEXT,
    "latencyMs" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ecommerce_sync_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ecommerce_store_connections_tenantId_idx" ON "ecommerce_store_connections"("tenantId");

-- CreateIndex
CREATE INDEX "ecommerce_store_connections_tenantId_platform_idx" ON "ecommerce_store_connections"("tenantId", "platform");

-- CreateIndex
CREATE INDEX "ecommerce_store_connections_tenantId_isActive_idx" ON "ecommerce_store_connections"("tenantId", "isActive");

-- CreateIndex
CREATE INDEX "ecommerce_entity_maps_tenantId_idx" ON "ecommerce_entity_maps"("tenantId");

-- CreateIndex
CREATE INDEX "ecommerce_entity_maps_storeId_entityType_idx" ON "ecommerce_entity_maps"("storeId", "entityType");

-- CreateIndex
CREATE INDEX "ecommerce_entity_maps_tenantId_internalId_idx" ON "ecommerce_entity_maps"("tenantId", "internalId");

-- CreateIndex
CREATE UNIQUE INDEX "ecommerce_entity_maps_storeId_entityType_externalId_key" ON "ecommerce_entity_maps"("storeId", "entityType", "externalId");

-- CreateIndex
CREATE INDEX "ecommerce_sync_logs_tenantId_idx" ON "ecommerce_sync_logs"("tenantId");

-- CreateIndex
CREATE INDEX "ecommerce_sync_logs_storeId_createdAt_idx" ON "ecommerce_sync_logs"("storeId", "createdAt");

-- CreateIndex
CREATE INDEX "ecommerce_sync_logs_tenantId_status_idx" ON "ecommerce_sync_logs"("tenantId", "status");

-- AddForeignKey
ALTER TABLE "ecommerce_entity_maps" ADD CONSTRAINT "ecommerce_entity_maps_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "ecommerce_store_connections"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ecommerce_sync_logs" ADD CONSTRAINT "ecommerce_sync_logs_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "ecommerce_store_connections"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ============================================================================
-- E-Commerce Sync Module (Shopify & WooCommerce) Row-Level Security (RLS)
-- ============================================================================

ALTER TABLE "ecommerce_store_connections" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ecommerce_store_connections" FORCE ROW LEVEL SECURITY;

ALTER TABLE "ecommerce_entity_maps" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ecommerce_entity_maps" FORCE ROW LEVEL SECURITY;

ALTER TABLE "ecommerce_sync_logs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ecommerce_sync_logs" FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS ecommerce_store_connections_tenant_isolation ON "ecommerce_store_connections";
CREATE POLICY ecommerce_store_connections_tenant_isolation ON "ecommerce_store_connections"
    FOR ALL
    USING ("tenantId"::text = NULLIF(current_setting('app.current_tenant_id', true), ''))
    WITH CHECK ("tenantId"::text = NULLIF(current_setting('app.current_tenant_id', true), ''));

DROP POLICY IF EXISTS ecommerce_entity_maps_tenant_isolation ON "ecommerce_entity_maps";
CREATE POLICY ecommerce_entity_maps_tenant_isolation ON "ecommerce_entity_maps"
    FOR ALL
    USING ("tenantId"::text = NULLIF(current_setting('app.current_tenant_id', true), ''))
    WITH CHECK ("tenantId"::text = NULLIF(current_setting('app.current_tenant_id', true), ''));

DROP POLICY IF EXISTS ecommerce_sync_logs_tenant_isolation ON "ecommerce_sync_logs";
CREATE POLICY ecommerce_sync_logs_tenant_isolation ON "ecommerce_sync_logs"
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
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE "ecommerce_store_connections" TO shogun_rls_enforced;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE "ecommerce_entity_maps" TO shogun_rls_enforced;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE "ecommerce_sync_logs" TO shogun_rls_enforced;
