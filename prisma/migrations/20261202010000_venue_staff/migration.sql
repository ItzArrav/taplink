CREATE TABLE "venue_staff" (
    "id" UUID NOT NULL,
    "venue_id" UUID NOT NULL,
    "user_id" UUID,
    "name" TEXT NOT NULL,
    "email" TEXT,
    "phone" TEXT,
    "role" TEXT NOT NULL DEFAULT 'waiter',
    "permissions" JSONB,
    "pin_hash" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "venue_staff_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "venue_staff_user_id_key" ON "venue_staff"("user_id");
CREATE UNIQUE INDEX "venue_staff_email_key" ON "venue_staff"("email");
CREATE INDEX "venue_staff_venue_id_idx" ON "venue_staff"("venue_id");
CREATE INDEX "venue_staff_phone_idx" ON "venue_staff"("phone");

ALTER TABLE "venue_staff" ADD CONSTRAINT "venue_staff_venue_id_fkey" FOREIGN KEY ("venue_id") REFERENCES "venues"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "venue_staff" ADD CONSTRAINT "venue_staff_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
