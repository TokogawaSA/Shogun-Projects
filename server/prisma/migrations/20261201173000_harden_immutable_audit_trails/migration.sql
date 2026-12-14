-- ============================================================================
-- Phase 1: Tamper-Evident Audit Trails (PostgreSQL Triggers + Hash Chain)
--          & Multi-Tenant Row-Level Security (RLS) Isolation Gate
-- ============================================================================

-- 1. Add Cryptographic Hash-Chain Columns to PopiaAuditLog & AuditTrailEntry
ALTER TABLE "popia_audit_logs"
    ADD COLUMN IF NOT EXISTS "previous_row_hash" VARCHAR(64),
    ADD COLUMN IF NOT EXISTS "row_hash" VARCHAR(64) NOT NULL DEFAULT '0000000000000000000000000000000000000000000000000000000000000000';
ALTER TABLE "popia_audit_logs" ALTER COLUMN "row_hash" DROP DEFAULT;

ALTER TABLE "system_audit_trail"
    ADD COLUMN IF NOT EXISTS "previous_row_hash" VARCHAR(64),
    ADD COLUMN IF NOT EXISTS "row_hash" VARCHAR(64) NOT NULL DEFAULT '0000000000000000000000000000000000000000000000000000000000000000';
ALTER TABLE "system_audit_trail" ALTER COLUMN "row_hash" DROP DEFAULT;

CREATE INDEX IF NOT EXISTS "system_audit_trail_tenantId_timestamp_idx"
    ON "system_audit_trail"("tenantId", "timestamp");

-- 2. Append-Only Immutability Trigger Function (Engine-Level Enforcement)
CREATE OR REPLACE FUNCTION prevent_audit_log_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    RAISE EXCEPTION 'Audit logs are strictly append-only: % on % is prohibited', TG_OP, TG_TABLE_NAME
        USING ERRCODE = 'integrity_constraint_violation';
END;
$$;

-- Replace any legacy trigger on popia_audit_logs with unified canonical triggers
DROP TRIGGER IF EXISTS trg_popia_audit_logs_immutable ON "popia_audit_logs";
DROP TRIGGER IF EXISTS trg_popia_audit_logs_no_truncate ON "popia_audit_logs";
DROP TRIGGER IF EXISTS trg_immutable_popia_audit_logs ON "popia_audit_logs";
CREATE TRIGGER trg_immutable_popia_audit_logs
    BEFORE UPDATE OR DELETE ON "popia_audit_logs"
    FOR EACH ROW
    EXECUTE FUNCTION prevent_audit_log_mutation();

DROP TRIGGER IF EXISTS trg_immutable_popia_audit_logs_no_truncate ON "popia_audit_logs";
CREATE TRIGGER trg_immutable_popia_audit_logs_no_truncate
    BEFORE TRUNCATE ON "popia_audit_logs"
    FOR EACH STATEMENT
    EXECUTE FUNCTION prevent_audit_log_mutation();

-- Install append-only triggers on system_audit_trail (AuditTrailEntry)
DROP TRIGGER IF EXISTS trg_immutable_audit_trail_entries ON "system_audit_trail";
CREATE TRIGGER trg_immutable_audit_trail_entries
    BEFORE UPDATE OR DELETE ON "system_audit_trail"
    FOR EACH ROW
    EXECUTE FUNCTION prevent_audit_log_mutation();

DROP TRIGGER IF EXISTS trg_immutable_audit_trail_entries_no_truncate ON "system_audit_trail";
CREATE TRIGGER trg_immutable_audit_trail_entries_no_truncate
    BEFORE TRUNCATE ON "system_audit_trail"
    FOR EACH STATEMENT
    EXECUTE FUNCTION prevent_audit_log_mutation();

-- 3. Enforce Row-Level Security (ENABLE + FORCE) on Audit Tables & Core Tenant Tables
ALTER TABLE "popia_audit_logs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "popia_audit_logs" FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS popia_audit_tenant_isolation ON "popia_audit_logs";
CREATE POLICY popia_audit_tenant_isolation ON "popia_audit_logs"
    FOR ALL
    USING ("tenantId" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK ("tenantId" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE "system_audit_trail" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "system_audit_trail" FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS system_audit_trail_tenant_isolation ON "system_audit_trail";
CREATE POLICY system_audit_trail_tenant_isolation ON "system_audit_trail"
    FOR ALL
    USING ("tenantId"::text = NULLIF(current_setting('app.current_tenant_id', true), ''))
    WITH CHECK ("tenantId"::text = NULLIF(current_setting('app.current_tenant_id', true), ''));

-- Core multi-tenant domain tables (Account, Contact, Deal, Project)
ALTER TABLE "crm_accounts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "crm_accounts" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS crm_accounts_tenant_isolation ON "crm_accounts";
CREATE POLICY crm_accounts_tenant_isolation ON "crm_accounts"
    FOR ALL
    USING ("tenantId"::text = NULLIF(current_setting('app.current_tenant_id', true), ''))
    WITH CHECK ("tenantId"::text = NULLIF(current_setting('app.current_tenant_id', true), ''));

ALTER TABLE "crm_contacts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "crm_contacts" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS crm_contacts_tenant_isolation ON "crm_contacts";
CREATE POLICY crm_contacts_tenant_isolation ON "crm_contacts"
    FOR ALL
    USING ("tenantId"::text = NULLIF(current_setting('app.current_tenant_id', true), ''))
    WITH CHECK ("tenantId"::text = NULLIF(current_setting('app.current_tenant_id', true), ''));

ALTER TABLE "crm_deals" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "crm_deals" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS crm_deals_tenant_isolation ON "crm_deals";
CREATE POLICY crm_deals_tenant_isolation ON "crm_deals"
    FOR ALL
    USING ("tenantId"::text = NULLIF(current_setting('app.current_tenant_id', true), ''))
    WITH CHECK ("tenantId"::text = NULLIF(current_setting('app.current_tenant_id', true), ''));

ALTER TABLE "projects" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "projects" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS projects_tenant_isolation ON "projects";
CREATE POLICY projects_tenant_isolation ON "projects"
    FOR ALL
    USING ("tenantId"::text = NULLIF(current_setting('app.current_tenant_id', true), ''))
    WITH CHECK ("tenantId"::text = NULLIF(current_setting('app.current_tenant_id', true), ''));

-- 4. Ensure non-superuser RLS enforcement role has table/sequence grants
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'shogun_rls_enforced') THEN
        CREATE ROLE shogun_rls_enforced NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
    END IF;
END
$$;

GRANT USAGE ON SCHEMA public TO shogun_rls_enforced;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO shogun_rls_enforced;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO shogun_rls_enforced;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO shogun_rls_enforced;
