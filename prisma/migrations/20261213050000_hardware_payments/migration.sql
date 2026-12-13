-- Online hardware payments (cards/netbanking/wallet; UPI disabled by the client).
ALTER TABLE "hardware_orders" ADD COLUMN "payment_status" TEXT NOT NULL DEFAULT 'unpaid';
ALTER TABLE "hardware_orders" ADD COLUMN "razorpay_order_id" TEXT;
ALTER TABLE "hardware_orders" ADD COLUMN "razorpay_payment_id" TEXT;
CREATE UNIQUE INDEX "hardware_orders_razorpay_order_id_key" ON "hardware_orders"("razorpay_order_id");
