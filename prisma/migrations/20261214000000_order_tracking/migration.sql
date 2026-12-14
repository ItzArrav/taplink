-- Order tracking: public token, status timestamps and a status event log.
ALTER TABLE "orders" ADD COLUMN "track_token" TEXT;
ALTER TABLE "orders" ADD COLUMN "accepted_at" TIMESTAMP(3);
ALTER TABLE "orders" ADD COLUMN "ready_at" TIMESTAMP(3);
ALTER TABLE "orders" ADD COLUMN "served_at" TIMESTAMP(3);
CREATE UNIQUE INDEX "orders_track_token_key" ON "orders"("track_token");

CREATE TABLE "order_status_events" (
    "id" UUID NOT NULL,
    "order_id" UUID NOT NULL,
    "from_status" "order_status",
    "to_status" "order_status" NOT NULL,
    "actor_id" UUID,
    "actor_role" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "order_status_events_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "order_status_events_order_id_created_at_idx" ON "order_status_events"("order_id", "created_at");
ALTER TABLE "order_status_events"
  ADD CONSTRAINT "order_status_events_order_id_fkey"
  FOREIGN KEY ("order_id") REFERENCES "orders"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
