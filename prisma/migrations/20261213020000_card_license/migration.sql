-- Per-card license: two years free with the card, then ₹50/year.
ALTER TABLE "cards" ADD COLUMN "license_status" TEXT NOT NULL DEFAULT 'free';
ALTER TABLE "cards" ADD COLUMN "free_until" TIMESTAMP(3);
ALTER TABLE "cards" ADD COLUMN "renews_at" TIMESTAMP(3);

-- Existing cards keep working: give them the same two-year window.
UPDATE "cards"
SET "free_until" = now() + interval '2 years',
    "renews_at" = now() + interval '2 years',
    "license_status" = 'free'
WHERE "renews_at" IS NULL;
