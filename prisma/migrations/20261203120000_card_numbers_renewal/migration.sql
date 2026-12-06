-- Sequential numeric card numbers while keeping legacy alphanumeric codes.
ALTER TABLE "cards" ADD COLUMN "card_number" INTEGER;
ALTER TABLE "cards" ADD COLUMN "expires_at" TIMESTAMP(3);
ALTER TABLE "cards" ADD COLUMN "plan_tier" TEXT;
CREATE UNIQUE INDEX "cards_card_number_key" ON "cards"("card_number");
