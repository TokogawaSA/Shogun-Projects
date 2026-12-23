-- ============================================================================
-- Harden @db.Uuid Table RLS Policies for Dual CUID/UUID Session Context
-- Compatible with both withTenantTx() (sets app.current_tenant_uuid) and
-- withPopiaRlsTx() (sets both app.current_tenant_id and app.current_tenant_uuid).
-- Eliminates `invalid input syntax for type uuid` when CUID tenantId is bound.
-- ============================================================================

-- 1. POPIA Compliance Tables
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

-- 2. MCP AI Metering & Quotas
DROP POLICY IF EXISTS tenant_ai_quotas_isolation ON "tenant_ai_quotas";
CREATE POLICY tenant_ai_quotas_isolation ON "tenant_ai_quotas"
    FOR ALL
    USING ("tenantId"::text = COALESCE(NULLIF(current_setting('app.current_tenant_uuid', true), ''), NULLIF(current_setting('app.current_tenant_id', true), '')))
    WITH CHECK ("tenantId"::text = COALESCE(NULLIF(current_setting('app.current_tenant_uuid', true), ''), NULLIF(current_setting('app.current_tenant_id', true), '')));

DROP POLICY IF EXISTS mcp_execution_ledger_isolation ON "mcp_execution_ledger";
CREATE POLICY mcp_execution_ledger_isolation ON "mcp_execution_ledger"
    FOR ALL
    USING ("tenantId"::text = COALESCE(NULLIF(current_setting('app.current_tenant_uuid', true), ''), NULLIF(current_setting('app.current_tenant_id', true), '')))
    WITH CHECK ("tenantId"::text = COALESCE(NULLIF(current_setting('app.current_tenant_uuid', true), ''), NULLIF(current_setting('app.current_tenant_id', true), '')));

-- 3. CRM Email Exchange
DROP POLICY IF EXISTS user_email_accounts_isolation ON "user_email_accounts";
CREATE POLICY user_email_accounts_isolation ON "user_email_accounts"
    FOR ALL
    USING ("tenantId"::text = COALESCE(NULLIF(current_setting('app.current_tenant_uuid', true), ''), NULLIF(current_setting('app.current_tenant_id', true), '')))
    WITH CHECK ("tenantId"::text = COALESCE(NULLIF(current_setting('app.current_tenant_uuid', true), ''), NULLIF(current_setting('app.current_tenant_id', true), '')));

DROP POLICY IF EXISTS email_threads_isolation ON "email_threads";
CREATE POLICY email_threads_isolation ON "email_threads"
    FOR ALL
    USING ("tenantId"::text = COALESCE(NULLIF(current_setting('app.current_tenant_uuid', true), ''), NULLIF(current_setting('app.current_tenant_id', true), '')))
    WITH CHECK ("tenantId"::text = COALESCE(NULLIF(current_setting('app.current_tenant_uuid', true), ''), NULLIF(current_setting('app.current_tenant_id', true), '')));

DROP POLICY IF EXISTS email_messages_isolation ON "email_messages";
CREATE POLICY email_messages_isolation ON "email_messages"
    FOR ALL
    USING ("tenantId"::text = COALESCE(NULLIF(current_setting('app.current_tenant_uuid', true), ''), NULLIF(current_setting('app.current_tenant_id', true), '')))
    WITH CHECK ("tenantId"::text = COALESCE(NULLIF(current_setting('app.current_tenant_uuid', true), ''), NULLIF(current_setting('app.current_tenant_id', true), '')));

DROP POLICY IF EXISTS email_message_contacts_isolation ON "email_message_contacts";
CREATE POLICY email_message_contacts_isolation ON "email_message_contacts"
    FOR ALL
    USING ("tenantId"::text = COALESCE(NULLIF(current_setting('app.current_tenant_uuid', true), ''), NULLIF(current_setting('app.current_tenant_id', true), '')))
    WITH CHECK ("tenantId"::text = COALESCE(NULLIF(current_setting('app.current_tenant_uuid', true), ''), NULLIF(current_setting('app.current_tenant_id', true), '')));

-- 4. WhatsApp Business Cloud
DROP POLICY IF EXISTS whatsapp_message_logs_tenant_isolation ON "whatsapp_message_logs";
CREATE POLICY whatsapp_message_logs_tenant_isolation ON "whatsapp_message_logs"
    FOR ALL
    USING ("tenantId"::text = COALESCE(NULLIF(current_setting('app.current_tenant_uuid', true), ''), NULLIF(current_setting('app.current_tenant_id', true), '')))
    WITH CHECK ("tenantId"::text = COALESCE(NULLIF(current_setting('app.current_tenant_uuid', true), ''), NULLIF(current_setting('app.current_tenant_id', true), '')));

-- 5. Privilege-safe role/grant verification for managed PostgreSQL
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
