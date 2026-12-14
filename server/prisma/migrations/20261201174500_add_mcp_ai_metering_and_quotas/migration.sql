-- ============================================================================
-- Phase 2: MCP AI Metering, Monthly Quotas & BYOK Isolation
-- ============================================================================

-- CreateTable
CREATE TABLE "tenant_ai_quotas" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "billingPeriodStart" TIMESTAMP(3) NOT NULL,
    "billingPeriodEnd" TIMESTAMP(3) NOT NULL,
    "monthlyCreditsIncluded" INTEGER NOT NULL DEFAULT 1500,
    "creditsUsed" INTEGER NOT NULL DEFAULT 0,
    "topUpCreditsBalance" INTEGER NOT NULL DEFAULT 0,
    "byokEnabled" BOOLEAN NOT NULL DEFAULT false,
    "byokProvider" TEXT,
    "encryptedByokApiKey" TEXT,
    "alert80PercentSent" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tenant_ai_quotas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "mcp_execution_ledger" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "userId" TEXT,
    "agentActor" TEXT NOT NULL,
    "toolName" TEXT NOT NULL,
    "promptTokens" INTEGER NOT NULL DEFAULT 0,
    "completionTokens" INTEGER NOT NULL DEFAULT 0,
    "creditsCharged" INTEGER NOT NULL DEFAULT 0,
    "usedByok" BOOLEAN NOT NULL DEFAULT false,
    "redactedFieldCount" INTEGER NOT NULL DEFAULT 0,
    "latencyMs" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "mcp_execution_ledger_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "tenant_ai_quotas_tenantId_key" ON "tenant_ai_quotas"("tenantId");
CREATE INDEX "tenant_ai_quotas_tenantId_idx" ON "tenant_ai_quotas"("tenantId");

CREATE INDEX "mcp_execution_ledger_tenantId_idx" ON "mcp_execution_ledger"("tenantId");
CREATE INDEX "mcp_execution_ledger_tenantId_createdAt_idx" ON "mcp_execution_ledger"("tenantId", "createdAt");
CREATE INDEX "mcp_execution_ledger_tenantId_agentActor_idx" ON "mcp_execution_ledger"("tenantId", "agentActor");

-- ============================================================================
-- Row-Level Security (RLS) Enforcement
-- ============================================================================
ALTER TABLE "tenant_ai_quotas" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "tenant_ai_quotas" FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenant_ai_quotas_isolation ON "tenant_ai_quotas";
CREATE POLICY tenant_ai_quotas_isolation ON "tenant_ai_quotas"
    FOR ALL
    USING ("tenantId" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK ("tenantId" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE "mcp_execution_ledger" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "mcp_execution_ledger" FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS mcp_execution_ledger_isolation ON "mcp_execution_ledger";
CREATE POLICY mcp_execution_ledger_isolation ON "mcp_execution_ledger"
    FOR ALL
    USING ("tenantId" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK ("tenantId" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'shogun_rls_enforced') THEN
        CREATE ROLE shogun_rls_enforced NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
    END IF;
END
$$;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE "tenant_ai_quotas" TO shogun_rls_enforced;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE "mcp_execution_ledger" TO shogun_rls_enforced;
