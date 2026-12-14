-- Security P0 + gated Product P1:
-- superadmin TOTP, account soft-delete, push subscriptions, renewal reminders,
-- payment reconciliation cursor/issues.

ALTER TABLE "users" ADD COLUMN "totp_secret" TEXT;
ALTER TABLE "users" ADD COLUMN "totp_enabled_at" TIMESTAMP(3);
ALTER TABLE "users" ADD COLUMN "totp_recovery_codes" JSONB;
ALTER TABLE "users" ADD COLUMN "deleted_at" TIMESTAMP(3);
ALTER TYPE "subscription_status" ADD VALUE IF NOT EXISTS 'cancelled';

-- Force every superadmin through the new TOTP enrollment on next visit.
DELETE FROM "sessions"
WHERE "user_id" IN (SELECT "id" FROM "users" WHERE "role" = 'superadmin');

CREATE TABLE "push_subscriptions" (
    "id" UUID NOT NULL,
    "order_id" UUID NOT NULL,
    "endpoint" TEXT NOT NULL,
    "p256dh" TEXT NOT NULL,
    "auth" TEXT NOT NULL,
    "user_agent" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_used_at" TIMESTAMP(3),
    CONSTRAINT "push_subscriptions_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "push_subscriptions_endpoint_key" ON "push_subscriptions"("endpoint");
CREATE INDEX "push_subscriptions_order_id_idx" ON "push_subscriptions"("order_id");
ALTER TABLE "push_subscriptions"
  ADD CONSTRAINT "push_subscriptions_order_id_fkey"
  FOREIGN KEY ("order_id") REFERENCES "orders"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "card_renewal_reminders" (
    "id" UUID NOT NULL,
    "card_id" UUID NOT NULL,
    "kind" TEXT NOT NULL,
    "cycle_key" TEXT NOT NULL,
    "recipient" TEXT NOT NULL,
    "sent_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "card_renewal_reminders_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "card_renewal_reminders_card_id_kind_cycle_key_key"
  ON "card_renewal_reminders"("card_id", "kind", "cycle_key");
CREATE INDEX "card_renewal_reminders_sent_at_idx" ON "card_renewal_reminders"("sent_at");
ALTER TABLE "card_renewal_reminders"
  ADD CONSTRAINT "card_renewal_reminders_card_id_fkey"
  FOREIGN KEY ("card_id") REFERENCES "cards"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "payment_reconciliation_cursors" (
    "key" TEXT NOT NULL,
    "cursor_at" TIMESTAMP(3) NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "payment_reconciliation_cursors_pkey" PRIMARY KEY ("key")
);

CREATE TABLE "payment_reconciliation_issues" (
    "id" UUID NOT NULL,
    "provider" TEXT NOT NULL DEFAULT 'razorpay',
    "entity_type" TEXT NOT NULL,
    "entity_id" TEXT NOT NULL,
    "issue" TEXT NOT NULL,
    "details" JSONB,
    "resolved_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "payment_reconciliation_issues_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "payment_reconciliation_issues_provider_entity_type_entity_i_key"
  ON "payment_reconciliation_issues"("provider", "entity_type", "entity_id", "issue");
CREATE INDEX "payment_reconciliation_issues_created_at_idx"
  ON "payment_reconciliation_issues"("created_at" DESC);
