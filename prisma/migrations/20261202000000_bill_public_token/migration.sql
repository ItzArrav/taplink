-- Add a durable, unguessable public receipt token to settled bills.
-- Existing rows are backfilled before the column becomes required.

ALTER TABLE "bills" ADD COLUMN "public_token" TEXT;

UPDATE "bills"
SET "public_token" = replace(gen_random_uuid()::text, '-', '')
WHERE "public_token" IS NULL;

ALTER TABLE "bills" ALTER COLUMN "public_token" SET NOT NULL;

CREATE UNIQUE INDEX "bills_public_token_key" ON "bills"("public_token");
