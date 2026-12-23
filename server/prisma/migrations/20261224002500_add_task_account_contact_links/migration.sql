-- AlterTable
ALTER TABLE "tasks" ADD COLUMN IF NOT EXISTS "accountId" TEXT;
ALTER TABLE "tasks" ADD COLUMN IF NOT EXISTS "contactId" TEXT;

-- CreateIndex
CREATE INDEX IF NOT EXISTS "tasks_tenantId_accountId_idx" ON "tasks"("tenantId", "accountId");
CREATE INDEX IF NOT EXISTS "tasks_tenantId_contactId_idx" ON "tasks"("tenantId", "contactId");
CREATE INDEX IF NOT EXISTS "tasks_accountId_idx" ON "tasks"("accountId");
CREATE INDEX IF NOT EXISTS "tasks_contactId_idx" ON "tasks"("contactId");

-- AddForeignKey
ALTER TABLE "tasks"
  ADD CONSTRAINT "tasks_accountId_fkey"
  FOREIGN KEY ("accountId") REFERENCES "crm_accounts"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "tasks"
  ADD CONSTRAINT "tasks_contactId_fkey"
  FOREIGN KEY ("contactId") REFERENCES "crm_contacts"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
