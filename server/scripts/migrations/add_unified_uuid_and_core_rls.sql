-- ============================================================================
-- Unified Multi-Tenant RLS Coverage for UUIDv5 & Core Tables
-- Bridges canonical `app.current_tenant_id` (CUID/TEXT) and `app.current_tenant_uuid` (UUID)
-- ============================================================================

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'shogun_rls_enforced') THEN
        CREATE ROLE shogun_rls_enforced NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
    END IF;
END
$$;

GRANT USAGE ON SCHEMA public TO shogun_rls_enforced;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO shogun_rls_enforced;

-- Upgrade POPIA UUID tables to accept either app.current_tenant_uuid or app.current_tenant_id
DROP POLICY IF EXISTS popia_consent_tenant_isolation ON "popia_consent_records";
CREATE POLICY popia_consent_tenant_isolation ON "popia_consent_records"
    FOR ALL
    USING ("tenantId"::text = COALESCE(NULLIF(current_setting('app.current_tenant_uuid', true), ''), NULLIF(current_setting('app.current_tenant_id', true), '')))
    WITH CHECK ("tenantId"::text = COALESCE(NULLIF(current_setting('app.current_tenant_uuid', true), ''), NULLIF(current_setting('app.current_tenant_id', true), '')));

DROP POLICY IF EXISTS popia_retention_tenant_isolation ON "popia_retention_policies";
CREATE POLICY popia_retention_tenant_isolation ON "popia_retention_policies"
    FOR ALL
    USING ("tenantId"::text = COALESCE(NULLIF(current_setting('app.current_tenant_uuid', true), ''), NULLIF(current_setting('app.current_tenant_id', true), '')))
    WITH CHECK ("tenantId"::text = COALESCE(NULLIF(current_setting('app.current_tenant_uuid', true), ''), NULLIF(current_setting('app.current_tenant_id', true), '')));

DROP POLICY IF EXISTS popia_audit_tenant_isolation ON "popia_audit_logs";
CREATE POLICY popia_audit_tenant_isolation ON "popia_audit_logs"
    FOR ALL
    USING ("tenantId"::text = COALESCE(NULLIF(current_setting('app.current_tenant_uuid', true), ''), NULLIF(current_setting('app.current_tenant_id', true), '')))
    WITH CHECK ("tenantId"::text = COALESCE(NULLIF(current_setting('app.current_tenant_uuid', true), ''), NULLIF(current_setting('app.current_tenant_id', true), '')));

-- Enforce RLS across E-Commerce, AI Metering, Email Exchange & WhatsApp @db.Uuid tables
DO $$
DECLARE
    tbl TEXT;
BEGIN
    FOREACH tbl IN ARRAY ARRAY[
        'ecommerce_store_connections',
        'ecommerce_entity_maps',
        'ecommerce_sync_logs',
        'tenant_ai_quotas',
        'mcp_execution_ledgers',
        'user_email_accounts',
        'email_threads',
        'email_messages',
        'email_message_contacts',
        'whatsapp_message_logs'
    ]
    LOOP
        IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = tbl) THEN
            EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', tbl);
            EXECUTE format('DROP POLICY IF EXISTS unified_uuid_tenant_isolation ON %I', tbl);
            EXECUTE format(
                'CREATE POLICY unified_uuid_tenant_isolation ON %I FOR ALL USING ("tenantId"::text = COALESCE(NULLIF(current_setting(''app.current_tenant_uuid'', true), ''''), NULLIF(current_setting(''app.current_tenant_id'', true), ''''))) WITH CHECK ("tenantId"::text = COALESCE(NULLIF(current_setting(''app.current_tenant_uuid'', true), ''''), NULLIF(current_setting(''app.current_tenant_id'', true), '''')))',
                tbl
            );
        END IF;
    END LOOP;
END
$$;
