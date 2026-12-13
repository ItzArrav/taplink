-- Hardware commerce + reseller attribution.
ALTER TABLE "cards" ADD COLUMN "reseller_id" UUID;
CREATE INDEX "cards_reseller_id_idx" ON "cards"("reseller_id");

CREATE TABLE "hardware_products" (
    "id" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "price" DECIMAL(10,2) NOT NULL,
    "wholesale_price" DECIMAL(10,2),
    "unit" TEXT NOT NULL DEFAULT 'piece',
    "image_url" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "hardware_products_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "hardware_products_slug_key" ON "hardware_products"("slug");

CREATE TABLE "hardware_orders" (
    "id" UUID NOT NULL,
    "order_no" SERIAL NOT NULL,
    "customer_name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "company" TEXT,
    "address" TEXT NOT NULL,
    "notes" TEXT,
    "status" TEXT NOT NULL DEFAULT 'new',
    "total" DECIMAL(10,2) NOT NULL,
    "items" JSONB NOT NULL,
    "reseller_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "hardware_orders_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "hardware_orders_order_no_key" ON "hardware_orders"("order_no");
CREATE INDEX "hardware_orders_status_created_at_idx" ON "hardware_orders"("status", "created_at" DESC);
CREATE INDEX "hardware_orders_reseller_id_idx" ON "hardware_orders"("reseller_id");
