-- ============================================================================
-- Phase 3: Two-Way CRM Email Exchange (OAuth / IMAP-SMTP + RFC 5322 Threading)
-- ============================================================================

-- CreateTable
CREATE TABLE "user_email_accounts" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "userId" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "emailAddress" TEXT NOT NULL,
    "displayName" TEXT,
    "encryptedCredentials" TEXT NOT NULL,
    "syncCursor" TEXT,
    "defaultVisibility" TEXT NOT NULL DEFAULT 'SHARED',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "lastSyncedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "user_email_accounts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "email_threads" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "accountId" TEXT,
    "dealId" TEXT,
    "subject" TEXT NOT NULL,
    "normalizedSubject" TEXT NOT NULL,
    "needsReply" BOOLEAN NOT NULL DEFAULT false,
    "lastMessageAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "isPrivate" BOOLEAN NOT NULL DEFAULT false,
    "ownerUserId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "email_threads_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "email_messages" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "threadId" UUID NOT NULL,
    "userEmailAccountId" UUID NOT NULL,
    "providerMessageId" TEXT NOT NULL,
    "rfcMessageId" TEXT NOT NULL,
    "inReplyTo" TEXT,
    "direction" TEXT NOT NULL,
    "fromAddress" TEXT NOT NULL,
    "toAddresses" TEXT[],
    "ccAddresses" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "subject" TEXT NOT NULL,
    "bodyText" TEXT NOT NULL,
    "bodyHtmlSanitized" TEXT,
    "status" TEXT NOT NULL DEFAULT 'RECEIVED',
    "sentOrReceivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "email_messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "email_message_contacts" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "emailMessageId" UUID NOT NULL,
    "contactId" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'PARTICIPANT',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "email_message_contacts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "user_email_accounts_tenantId_userId_emailAddress_key" ON "user_email_accounts"("tenantId", "userId", "emailAddress");
CREATE INDEX "user_email_accounts_tenantId_idx" ON "user_email_accounts"("tenantId");
CREATE INDEX "user_email_accounts_tenantId_userId_idx" ON "user_email_accounts"("tenantId", "userId");
CREATE INDEX "user_email_accounts_tenantId_isActive_idx" ON "user_email_accounts"("tenantId", "isActive");

CREATE INDEX "email_threads_tenantId_idx" ON "email_threads"("tenantId");
CREATE INDEX "email_threads_tenantId_needsReply_lastMessageAt_idx" ON "email_threads"("tenantId", "needsReply", "lastMessageAt");
CREATE INDEX "email_threads_tenantId_accountId_idx" ON "email_threads"("tenantId", "accountId");
CREATE INDEX "email_threads_tenantId_dealId_idx" ON "email_threads"("tenantId", "dealId");
CREATE INDEX "email_threads_tenantId_normalizedSubject_idx" ON "email_threads"("tenantId", "normalizedSubject");

CREATE UNIQUE INDEX "email_messages_tenantId_userEmailAccountId_providerMessageId_key" ON "email_messages"("tenantId", "userEmailAccountId", "providerMessageId");
CREATE INDEX "email_messages_tenantId_idx" ON "email_messages"("tenantId");
CREATE INDEX "email_messages_threadId_sentOrReceivedAt_idx" ON "email_messages"("threadId", "sentOrReceivedAt");
CREATE INDEX "email_messages_tenantId_rfcMessageId_idx" ON "email_messages"("tenantId", "rfcMessageId");

CREATE UNIQUE INDEX "email_message_contacts_emailMessageId_contactId_key" ON "email_message_contacts"("emailMessageId", "contactId");
CREATE INDEX "email_message_contacts_tenantId_idx" ON "email_message_contacts"("tenantId");
CREATE INDEX "email_message_contacts_tenantId_contactId_idx" ON "email_message_contacts"("tenantId", "contactId");

-- AddForeignKey
ALTER TABLE "email_messages" ADD CONSTRAINT "email_messages_threadId_fkey" FOREIGN KEY ("threadId") REFERENCES "email_threads"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "email_messages" ADD CONSTRAINT "email_messages_userEmailAccountId_fkey" FOREIGN KEY ("userEmailAccountId") REFERENCES "user_email_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "email_message_contacts" ADD CONSTRAINT "email_message_contacts_emailMessageId_fkey" FOREIGN KEY ("emailMessageId") REFERENCES "email_messages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ============================================================================
-- Row-Level Security (RLS) Enforcement on All 4 Email Exchange Tables
-- ============================================================================
ALTER TABLE "user_email_accounts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "user_email_accounts" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS user_email_accounts_isolation ON "user_email_accounts";
CREATE POLICY user_email_accounts_isolation ON "user_email_accounts"
    FOR ALL
    USING ("tenantId" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK ("tenantId" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE "email_threads" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "email_threads" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS email_threads_isolation ON "email_threads";
CREATE POLICY email_threads_isolation ON "email_threads"
    FOR ALL
    USING ("tenantId" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK ("tenantId" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE "email_messages" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "email_messages" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS email_messages_isolation ON "email_messages";
CREATE POLICY email_messages_isolation ON "email_messages"
    FOR ALL
    USING ("tenantId" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK ("tenantId" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE "email_message_contacts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "email_message_contacts" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS email_message_contacts_isolation ON "email_message_contacts";
CREATE POLICY email_message_contacts_isolation ON "email_message_contacts"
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

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE "user_email_accounts" TO shogun_rls_enforced;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE "email_threads" TO shogun_rls_enforced;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE "email_messages" TO shogun_rls_enforced;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE "email_message_contacts" TO shogun_rls_enforced;
