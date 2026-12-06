-- Organizations and branches
CREATE TABLE "organizations" (
    "id" UUID NOT NULL,
    "owner_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "organizations_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "branches" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "address" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "branches_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "organizations_slug_key" ON "organizations"("slug");
CREATE INDEX "organizations_owner_id_idx" ON "organizations"("owner_id");
CREATE UNIQUE INDEX "branches_slug_key" ON "branches"("slug");
CREATE UNIQUE INDEX "branches_organization_id_name_key" ON "branches"("organization_id", "name");
CREATE INDEX "branches_organization_id_idx" ON "branches"("organization_id");

ALTER TABLE "organizations" ADD CONSTRAINT "organizations_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "branches" ADD CONSTRAINT "branches_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Venue branch configuration
ALTER TABLE "venues" ADD COLUMN "organization_id" UUID;
ALTER TABLE "venues" ADD COLUMN "branch_id" UUID;
ALTER TABLE "venues" ADD COLUMN "google_review_url" TEXT;
ALTER TABLE "venues" ADD COLUMN "accepting_orders" BOOLEAN NOT NULL DEFAULT true;

CREATE INDEX "venues_organization_id_idx" ON "venues"("organization_id");
CREATE INDEX "venues_branch_id_idx" ON "venues"("branch_id");
ALTER TABLE "venues" ADD CONSTRAINT "venues_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "venues" ADD CONSTRAINT "venues_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Short links
CREATE TABLE "short_links" (
    "id" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "target_url" TEXT,
    "venue_id" UUID,
    "table_id" UUID,
    "branch_id" UUID,
    "label" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "tap_count" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "short_links_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "short_links_slug_key" ON "short_links"("slug");
CREATE INDEX "short_links_venue_id_idx" ON "short_links"("venue_id");
CREATE INDEX "short_links_branch_id_idx" ON "short_links"("branch_id");
CREATE INDEX "short_links_created_at_idx" ON "short_links"("created_at" DESC);
ALTER TABLE "short_links" ADD CONSTRAINT "short_links_venue_id_fkey" FOREIGN KEY ("venue_id") REFERENCES "venues"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "short_links" ADD CONSTRAINT "short_links_table_id_fkey" FOREIGN KEY ("table_id") REFERENCES "venue_tables"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "short_links" ADD CONSTRAINT "short_links_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Order aggregator fields
ALTER TABLE "orders" ADD COLUMN "branch_id" UUID;
ALTER TABLE "orders" ADD COLUMN "external_order_id" TEXT;
ALTER TABLE "orders" ADD COLUMN "packing_amount" DECIMAL(10,2) NOT NULL DEFAULT 0;
ALTER TABLE "orders" ADD COLUMN "discount_amount" DECIMAL(10,2) NOT NULL DEFAULT 0;

CREATE UNIQUE INDEX "orders_external_order_id_key" ON "orders"("external_order_id");
CREATE INDEX "orders_branch_id_idx" ON "orders"("branch_id");
ALTER TABLE "orders" ADD CONSTRAINT "orders_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Aggregator orders
CREATE TABLE "aggregator_orders" (
    "id" UUID NOT NULL,
    "provider" TEXT NOT NULL,
    "external_order_id" TEXT NOT NULL,
    "venue_id" UUID NOT NULL,
    "branch_id" UUID,
    "order_id" UUID,
    "status" TEXT NOT NULL DEFAULT 'received',
    "payload" JSONB NOT NULL,
    "last_callback_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "aggregator_orders_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "aggregator_orders_order_id_key" ON "aggregator_orders"("order_id");
CREATE UNIQUE INDEX "aggregator_orders_provider_external_order_id_key" ON "aggregator_orders"("provider", "external_order_id");
CREATE INDEX "aggregator_orders_venue_id_created_at_idx" ON "aggregator_orders"("venue_id", "created_at" DESC);
CREATE INDEX "aggregator_orders_branch_id_idx" ON "aggregator_orders"("branch_id");
ALTER TABLE "aggregator_orders" ADD CONSTRAINT "aggregator_orders_venue_id_fkey" FOREIGN KEY ("venue_id") REFERENCES "venues"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "aggregator_orders" ADD CONSTRAINT "aggregator_orders_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "aggregator_orders" ADD CONSTRAINT "aggregator_orders_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Notification log
CREATE TABLE "notification_logs" (
    "id" UUID NOT NULL,
    "channel" TEXT NOT NULL,
    "recipient" TEXT NOT NULL,
    "template" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "provider" TEXT,
    "provider_message_id" TEXT,
    "error" TEXT,
    "venue_id" UUID,
    "metadata" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notification_logs_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "notification_logs_channel_created_at_idx" ON "notification_logs"("channel", "created_at" DESC);
CREATE INDEX "notification_logs_venue_id_idx" ON "notification_logs"("venue_id");
