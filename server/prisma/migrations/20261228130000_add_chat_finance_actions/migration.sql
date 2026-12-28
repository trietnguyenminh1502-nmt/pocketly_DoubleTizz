ALTER TABLE "users"
  ADD COLUMN "weeklyDigestEnabled" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "weeklyDigestThrough" VARCHAR(10);

ALTER TABLE "notifications" ADD COLUMN "transactionLinks" JSONB;
ALTER TABLE "chat_messages"
  ADD COLUMN "transactionDraft" JSONB,
  ADD COLUMN "draftSavedAt" TIMESTAMP(3);
