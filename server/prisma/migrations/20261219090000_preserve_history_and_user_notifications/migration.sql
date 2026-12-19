BEGIN;

ALTER TABLE "transactions" DROP CONSTRAINT "transactions_walletId_fkey";
ALTER TABLE "transactions" ALTER COLUMN "walletId" DROP NOT NULL;
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_walletId_fkey"
    FOREIGN KEY ("walletId") REFERENCES "wallets"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "broadcast_receipts" (
    "userId" UUID NOT NULL REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "notificationId" UUID NOT NULL REFERENCES "notifications"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "deleted" BOOLEAN NOT NULL DEFAULT false,
    PRIMARY KEY ("userId", "notificationId")
);

CREATE INDEX "broadcast_receipts_notificationId_idx" ON "broadcast_receipts"("notificationId");

CREATE TABLE IF NOT EXISTS "support_tickets" (
    "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "fullName" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "topic" TEXT NOT NULL DEFAULT 'general',
    "message" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS "idx_support_tickets_status" ON "support_tickets"("status", "createdAt" DESC);

COMMIT;
