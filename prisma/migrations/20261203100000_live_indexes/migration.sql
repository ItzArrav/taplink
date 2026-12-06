-- Composite indexes for live board, kitchen, and menu availability reads.
CREATE INDEX "orders_venue_id_status_created_at_idx" ON "orders"("venue_id", "status", "created_at" DESC);
CREATE INDEX "orders_branch_id_created_at_idx" ON "orders"("branch_id", "created_at" DESC);
CREATE INDEX "menu_items_venue_id_available_sort_order_idx" ON "menu_items"("venue_id", "available", "sort_order");
