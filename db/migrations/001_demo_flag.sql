-- =====================================================================
-- 001: demo-data flag. Applied by `npm run db:setup` after db/schema.sql (idempotent).
--
-- Rows created by `npm run db:seed-demo` carry is_demo = TRUE AND a recognisable id prefix
-- (orders "DEMO-", customers "demo-cust-", coupons "demo-coupon-", subscribers "demo-sub-",
-- contact messages "demo-msg-"; lk_kv documents have id "demo-..." and data.demo = true).
-- `npm run db:purge-demo` deletes exactly those rows. Real data always has is_demo = FALSE.
--
-- Kept out of db/schema.sql on purpose: the app never REQUIRES this column. Mappers read it as
-- `row.is_demo === true` (missing column = not demo) and the public "most ordered" query excludes demo
-- orders by id prefix, so a database that never ran this file keeps working.
-- =====================================================================
BEGIN;
ALTER TABLE IF EXISTS orders           ADD COLUMN IF NOT EXISTS is_demo BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE IF EXISTS customers        ADD COLUMN IF NOT EXISTS is_demo BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE IF EXISTS coupons          ADD COLUMN IF NOT EXISTS is_demo BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE IF EXISTS subscribers      ADD COLUMN IF NOT EXISTS is_demo BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE IF EXISTS contact_messages ADD COLUMN IF NOT EXISTS is_demo BOOLEAN NOT NULL DEFAULT FALSE;
-- Small partial indexes: only demo rows are indexed (purge and "show demo only" filters).
CREATE INDEX IF NOT EXISTS idx_orders_is_demo ON orders(created_at DESC) WHERE is_demo;
CREATE INDEX IF NOT EXISTS idx_customers_is_demo ON customers(id) WHERE is_demo;
COMMIT;
