-- =====================================================================
-- LK Honey Products: PostgreSQL schema
-- Apply with:  npm run db:setup   (or: psql "$DATABASE_URL" -f db/schema.sql)
-- Idempotent: safe to run again. Seeds ONLY the LK catalogue (2 categories, 4 products);
-- no admin users, customers, orders, coupons or reviews are created.
-- The admin account is created on first login from ADMIN_EMAIL / ADMIN_PASSWORD (stored hashed).
-- =====================================================================

BEGIN;

-- Admin owner credentials (scrypt hash). Team members live in lk_kv (collection "admin_team").
CREATE TABLE IF NOT EXISTS admin_credentials (
  id SERIAL PRIMARY KEY,
  email VARCHAR(255) NOT NULL UNIQUE,
  password VARCHAR(255) NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Categories
CREATE TABLE IF NOT EXISTS categories (
  id VARCHAR(50) PRIMARY KEY,
  slug VARCHAR(100) NOT NULL UNIQUE,
  name VARCHAR(150) NOT NULL,
  image VARCHAR(255) DEFAULT NULL,
  description TEXT DEFAULT NULL,
  item_count INT NOT NULL DEFAULT 0,
  status VARCHAR(20) NOT NULL DEFAULT 'Published',
  sort_order INT DEFAULT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Products. Pack sizes live in `variants` (JSONB array of {size, price, mrp?, sku?, stock?, weightGrams?}).
-- stock NULL = not tracked (unlimited); a number is enforced and reduced atomically on paid orders.
-- price 0 on every pack = enquiry only (cannot be bought).
CREATE TABLE IF NOT EXISTS products (
  id VARCHAR(50) PRIMARY KEY,
  slug VARCHAR(150) NOT NULL UNIQUE,
  name VARCHAR(255) NOT NULL,
  weight VARCHAR(50) DEFAULT NULL,
  price NUMERIC(10,2) NOT NULL DEFAULT 0,
  original_price NUMERIC(10,2) DEFAULT NULL,
  mrp NUMERIC(10,2) DEFAULT NULL,
  image VARCHAR(255) DEFAULT NULL,
  images JSONB DEFAULT '[]'::jsonb,
  category_name VARCHAR(150) DEFAULT NULL,
  category_slug VARCHAR(100) DEFAULT NULL,
  rating NUMERIC(3,1) NOT NULL DEFAULT 0,          -- real reviews only; never seeded
  review_count INT NOT NULL DEFAULT 0,
  description TEXT DEFAULT NULL,
  in_stock BOOLEAN NOT NULL DEFAULT TRUE,
  stock INT DEFAULT NULL CHECK (stock IS NULL OR stock >= 0),
  certification VARCHAR(150) DEFAULT NULL,           -- e.g. FSSAI licence no. (pending; never invented)
  badge VARCHAR(50) DEFAULT NULL,
  hsn_code VARCHAR(50) DEFAULT NULL,
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  benefits JSONB DEFAULT '[]'::jsonb,
  highlights JSONB DEFAULT '[]'::jsonb,
  nutrition JSONB DEFAULT NULL,
  variants JSONB DEFAULT '[]'::jsonb,
  status VARCHAR(20) NOT NULL DEFAULT 'Draft',       -- Published | Draft | Unpublished
  sales_count_mode VARCHAR(20) DEFAULT 'website',
  manual_sales_count INT DEFAULT 0,
  max_order_quantity INT DEFAULT NULL,
  price_tiers JSONB DEFAULT '[]'::jsonb,
  sort_order INT DEFAULT NULL,
  weight_grams INT DEFAULT NULL,
  meta_title VARCHAR(255) DEFAULT NULL,
  meta_description TEXT DEFAULT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_products_category ON products(category_slug);
CREATE INDEX IF NOT EXISTS idx_products_status ON products(status);

-- Customers
CREATE TABLE IF NOT EXISTS customers (
  id VARCHAR(50) PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  email VARCHAR(191) NOT NULL UNIQUE,
  phone VARCHAR(30) DEFAULT NULL,
  password VARCHAR(255) DEFAULT NULL,                -- scrypt hash; NULL for Google sign-in
  address TEXT DEFAULT NULL,
  orders_count INT NOT NULL DEFAULT 0,
  total_spent NUMERIC(10,2) NOT NULL DEFAULT 0,
  status VARCHAR(50) NOT NULL DEFAULT 'New',
  joined_date VARCHAR(50) DEFAULT NULL,
  cart_items JSONB DEFAULT '[]'::jsonb,
  cart_updated_at TIMESTAMPTZ DEFAULT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Orders. razorpay_order_id is UNIQUE: verify-payment and the webhook can both run for one payment,
-- and INSERT ... ON CONFLICT DO NOTHING makes sure only one order is created.
CREATE TABLE IF NOT EXISTS orders (
  id VARCHAR(50) PRIMARY KEY,
  customer_name VARCHAR(150) NOT NULL,
  customer_email VARCHAR(191) DEFAULT NULL,
  customer_phone VARCHAR(30) DEFAULT NULL,
  shipping_address TEXT NOT NULL,
  shipping_state VARCHAR(80) DEFAULT NULL,
  shipping_city VARCHAR(120) DEFAULT NULL,
  shipping_pincode VARCHAR(12) DEFAULT NULL,
  subtotal NUMERIC(10,2) NOT NULL DEFAULT 0,
  delivery_charge NUMERIC(10,2) NOT NULL DEFAULT 0,
  discount NUMERIC(10,2) NOT NULL DEFAULT 0,
  total_amount NUMERIC(10,2) NOT NULL DEFAULT 0,
  payment_method VARCHAR(50) NOT NULL DEFAULT 'Online (Razorpay)',
  payment_status VARCHAR(20) NOT NULL DEFAULT 'Pending',   -- Pending | Paid | Failed | Refunded
  order_status VARCHAR(20) NOT NULL DEFAULT 'Placed',      -- Placed | Processing | Packed | Shipped | Delivered | Cancelled
  notes TEXT DEFAULT NULL,
  coupon_code VARCHAR(50) DEFAULT NULL,
  razorpay_order_id VARCHAR(64) DEFAULT NULL,
  razorpay_payment_id VARCHAR(64) DEFAULT NULL,
  needs_review BOOLEAN NOT NULL DEFAULT FALSE,             -- paid but stock/coupon ran out etc.: refund or restock
  review_reason TEXT DEFAULT NULL,
  tracking_id VARCHAR(120) DEFAULT NULL,
  tracking_courier VARCHAR(80) DEFAULT NULL,
  order_date VARCHAR(50) DEFAULT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_orders_razorpay_order_id ON orders(razorpay_order_id) WHERE razorpay_order_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(order_status);
CREATE INDEX IF NOT EXISTS idx_orders_created ON orders(created_at);

CREATE TABLE IF NOT EXISTS order_items (
  id SERIAL PRIMARY KEY,
  order_id VARCHAR(50) NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id VARCHAR(50) DEFAULT NULL,
  product_name VARCHAR(255) NOT NULL,
  weight VARCHAR(50) DEFAULT NULL,                   -- pack size, e.g. "500 g"
  sku VARCHAR(60) DEFAULT NULL,
  price NUMERIC(10,2) NOT NULL DEFAULT 0,            -- unit price computed by the server
  quantity INT NOT NULL DEFAULT 1 CHECK (quantity > 0),
  image VARCHAR(255) DEFAULT NULL
);
CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);

-- Coupons (none seeded). used_count is incremented atomically together with coupon_redemptions.
CREATE TABLE IF NOT EXISTS coupons (
  id VARCHAR(50) PRIMARY KEY,
  code VARCHAR(50) NOT NULL UNIQUE,
  description VARCHAR(255) DEFAULT NULL,
  discount_type VARCHAR(20) NOT NULL DEFAULT 'fixed',      -- fixed | percentage
  discount_value NUMERIC(10,2) NOT NULL DEFAULT 0,
  min_order_value NUMERIC(10,2) NOT NULL DEFAULT 0,
  max_discount NUMERIC(10,2) DEFAULT NULL,
  expires_at TIMESTAMPTZ DEFAULT NULL,
  applicable_categories TEXT DEFAULT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'Active',
  usage_limit INT DEFAULT NULL,                      -- NULL = unlimited
  per_customer_limit INT DEFAULT NULL,
  used_count INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS coupon_redemptions (
  order_id VARCHAR(50) PRIMARY KEY,                  -- one redemption per order (idempotent)
  code VARCHAR(50) NOT NULL,
  customer_key VARCHAR(200) NOT NULL,                -- "p:<last 10 digits>" or "e:<email>"
  created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_coupon_redemptions_code ON coupon_redemptions(code, customer_key);

-- Contact form and WhatsApp inquiries
CREATE TABLE IF NOT EXISTS contact_messages (
  id VARCHAR(50) PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  email VARCHAR(191) NOT NULL,
  phone VARCHAR(30) DEFAULT NULL,
  topic VARCHAR(150) DEFAULT NULL,
  message TEXT NOT NULL,
  date_formatted VARCHAR(50) DEFAULT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'New',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Reviews (real customer reviews only; visitor reviews start as 'pending')
CREATE TABLE IF NOT EXISTS reviews (
  id VARCHAR(50) PRIMARY KEY,
  product_id VARCHAR(50) DEFAULT NULL,
  product_name VARCHAR(255) NOT NULL DEFAULT '',
  name VARCHAR(150) NOT NULL,
  rating INT NOT NULL DEFAULT 5 CHECK (rating BETWEEN 1 AND 5),
  comment TEXT NOT NULL,
  is_verified BOOLEAN NOT NULL DEFAULT FALSE,
  status VARCHAR(20) NOT NULL DEFAULT 'pending',
  date_formatted VARCHAR(50) DEFAULT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Newsletter
CREATE TABLE IF NOT EXISTS subscribers (
  id VARCHAR(50) PRIMARY KEY,
  email VARCHAR(191) NOT NULL UNIQUE,
  source VARCHAR(50) NOT NULL DEFAULT 'footer',
  status VARCHAR(20) NOT NULL DEFAULT 'Active',
  subscribed_at VARCHAR(50) DEFAULT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS email_campaigns (
  id VARCHAR(50) PRIMARY KEY,
  subject VARCHAR(255) NOT NULL,
  campaign_type VARCHAR(50) NOT NULL DEFAULT 'general',
  headline VARCHAR(255) DEFAULT NULL,
  coupon_code VARCHAR(50) DEFAULT NULL,
  discount_value VARCHAR(50) DEFAULT NULL,
  message TEXT NOT NULL,
  recipient_count INT NOT NULL DEFAULT 0,
  recipients_json JSONB DEFAULT NULL,
  status VARCHAR(50) NOT NULL DEFAULT 'Sent',
  sent_at VARCHAR(50) DEFAULT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Editable site images (Admin → Site images)
CREATE TABLE IF NOT EXISTS site_images (
  image_key VARCHAR(100) PRIMARY KEY,
  url TEXT NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Uploaded files when the server disk is read-only (served by /uploads/<name>)
CREATE TABLE IF NOT EXISTS lk_uploads (
  name VARCHAR(160) PRIMARY KEY,
  mime VARCHAR(80) NOT NULL,
  data BYTEA NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Document store for settings and smaller collections:
-- store settings, team, audit log, WhatsApp automations/queue/contacts, popups, announcements, blog,
-- password resets, login rate limits, pending checkouts, wishlists, notify-me requests.
CREATE TABLE IF NOT EXISTS lk_kv (
  collection VARCHAR(60) NOT NULL,
  id VARCHAR(120) NOT NULL,
  data JSONB NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  PRIMARY KEY (collection, id)
);
CREATE INDEX IF NOT EXISTS idx_lk_kv_collection ON lk_kv(collection);

-- ---------------------------------------------------------------------
-- Additive migrations (idempotent; safe on databases created from older versions of this file)
-- ---------------------------------------------------------------------
ALTER TABLE orders ADD COLUMN IF NOT EXISTS customer_id VARCHAR(50) DEFAULT NULL;
-- TRUE = stock was taken (cancel restocks), FALSE = not taken, NULL = older order (assumed taken)
ALTER TABLE orders ADD COLUMN IF NOT EXISTS stock_deducted BOOLEAN DEFAULT NULL;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS idempotency_key VARCHAR(120) DEFAULT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_orders_idempotency_key ON orders(idempotency_key) WHERE idempotency_key IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_orders_customer_id ON orders(customer_id);
CREATE INDEX IF NOT EXISTS idx_orders_customer_email ON orders(LOWER(customer_email));
-- One-time backfill for orders created before stock_deducted existed
UPDATE orders SET stock_deducted = FALSE WHERE stock_deducted IS NULL AND review_reason LIKE '%Stock was NOT reduced%';

ALTER TABLE products ADD COLUMN IF NOT EXISTS related_ids JSONB DEFAULT '[]'::jsonb;
ALTER TABLE products ADD COLUMN IF NOT EXISTS taste_note VARCHAR(200) DEFAULT NULL;
ALTER TABLE coupons ADD COLUMN IF NOT EXISTS show_on_site BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE coupons ADD COLUMN IF NOT EXISTS starts_at TIMESTAMPTZ DEFAULT NULL;
ALTER TABLE coupon_redemptions ADD COLUMN IF NOT EXISTS phone_key VARCHAR(20) DEFAULT NULL;
ALTER TABLE coupon_redemptions ADD COLUMN IF NOT EXISTS email_key VARCHAR(200) DEFAULT NULL;
UPDATE coupon_redemptions SET phone_key = SUBSTRING(customer_key FROM 3) WHERE phone_key IS NULL AND customer_key LIKE 'p:%';
UPDATE coupon_redemptions SET email_key = SUBSTRING(customer_key FROM 3) WHERE email_key IS NULL AND customer_key LIKE 'e:%';
CREATE INDEX IF NOT EXISTS idx_coupon_redemptions_phone ON coupon_redemptions(code, phone_key);
CREATE INDEX IF NOT EXISTS idx_coupon_redemptions_email ON coupon_redemptions(code, email_key);

ALTER TABLE customers ADD COLUMN IF NOT EXISTS session_version INT NOT NULL DEFAULT 0;
-- The email is proven to belong to the account owner (Google sign-in / emailed reset link). Orders are linked to an
-- account by customer id, and by email ONLY when this is TRUE (pre-registration squatting, review F-01).
ALTER TABLE customers ADD COLUMN IF NOT EXISTS email_verified BOOLEAN NOT NULL DEFAULT FALSE;
UPDATE customers SET email_verified = TRUE WHERE email_verified = FALSE AND id LIKE 'cust-g-%';

-- ---------------------------------------------------------------------
-- Performance indexes (idempotent). Each matches an actual query in src/lib (see docs/PERFORMANCE.md).
-- Expression indexes must use the exact expression the query uses, or Postgres cannot use them.
-- ---------------------------------------------------------------------
-- products: detail page lookup (LOWER(slug)), storefront list (status, sort_order)
CREATE INDEX IF NOT EXISTS idx_products_slug_lower ON products(LOWER(slug));
CREATE INDEX IF NOT EXISTS idx_products_status_sort ON products(status, sort_order);
-- customers: login / lookup by email and by the last 10 digits of the phone (customers-store.ts)
CREATE INDEX IF NOT EXISTS idx_customers_email_norm ON customers(LOWER(TRIM(email)));
CREATE INDEX IF NOT EXISTS idx_customers_phone10 ON customers((RIGHT(REGEXP_REPLACE(COALESCE(phone, ''), '\D', '', 'g'), 10)));
-- orders: tracking by id (UPPER(id)), my orders by customer, lookups by phone / email, newest first, review queue
CREATE INDEX IF NOT EXISTS idx_orders_id_upper ON orders(UPPER(id));
CREATE INDEX IF NOT EXISTS idx_orders_email_norm ON orders(LOWER(TRIM(customer_email)));
CREATE INDEX IF NOT EXISTS idx_orders_phone10 ON orders((RIGHT(REGEXP_REPLACE(COALESCE(customer_phone, ''), '\D', '', 'g'), 10)));
CREATE INDEX IF NOT EXISTS idx_orders_customer_created ON orders(customer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_needs_review ON orders(created_at DESC) WHERE needs_review;
-- coupons: validate by code (UPPER(code))
CREATE INDEX IF NOT EXISTS idx_coupons_code_upper ON coupons(UPPER(code));
-- reviews: approved list per product, moderation queue
CREATE INDEX IF NOT EXISTS idx_reviews_status_created ON reviews(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_reviews_product ON reviews(product_id);
-- lk_kv: automation queue / claims filter on data->>'status' within a collection; newest-first listings
CREATE INDEX IF NOT EXISTS idx_lk_kv_collection_status ON lk_kv(collection, (data->>'status'));
CREATE INDEX IF NOT EXISTS idx_lk_kv_collection_updated ON lk_kv(collection, updated_at DESC);

-- Shared rate-limit windows (only used when RATE_LIMIT_STORE=postgres; also created on demand)
CREATE TABLE IF NOT EXISTS lk_rate_limits (
  key VARCHAR(160) NOT NULL,
  window_start BIGINT NOT NULL,
  hits INT NOT NULL DEFAULT 0,
  expires_at BIGINT NOT NULL,
  PRIMARY KEY (key, window_start)
);
CREATE INDEX IF NOT EXISTS idx_lk_rate_limits_expires ON lk_rate_limits(expires_at);

-- =====================================================================
-- Seed: LK Honey catalogue only (from src/data/custom-categories.json and custom-products.json).
-- Prices as confirmed by the client. Honey Mixed Nuts has no price yet → enquiry only.
-- Stock is NULL (not tracked) until the owner enters real quantities.
-- =====================================================================
INSERT INTO categories (id, slug, name, image, description, item_count, status, sort_order) VALUES
  ('cat-lk-honey', 'honey', 'Honey', '/images/lk/categories/honey.webp', 'Eucalyptus, Wild Forest and Kashmir Saffron honey in 500 g and 1 kg packs.', 3, 'Published', 1),
  ('cat-lk-nuts', 'honey-mixed-nuts', 'Honey Mixed Nuts', '/images/lk/categories/honey-mixed-nuts.webp', 'Nuts with honey, in a 350 g pack.', 1, 'Published', 2)
ON CONFLICT (id) DO NOTHING;

INSERT INTO products (id, slug, name, weight, price, mrp, image, images, category_name, category_slug, rating, review_count,
  description, in_stock, stock, badge, is_featured, benefits, highlights, variants, status, sort_order, meta_title, meta_description) VALUES
  ('lk-eucalyptus-honey', 'eucalyptus-honey', 'Eucalyptus Honey', '500 g', 750, NULL, '/images/lk/products/eucalyptus-honey.webp', '["/images/lk/products/eucalyptus-honey.webp"]'::jsonb, 'Honey', 'honey', 0, 0, 'Eucalyptus Honey from LK Honey Products, Tirunelveli. Available in 500 g and 1 kg packs.', TRUE, NULL, NULL, TRUE, '[]'::jsonb, '[]'::jsonb, '[{"size": "500 g", "price": 750, "sku": "LK-EUC-500"}, {"size": "1 kg", "price": 1499, "sku": "LK-EUC-1KG"}]'::jsonb, 'Published', 1, 'Eucalyptus Honey | LK Honey Products', 'Buy Eucalyptus Honey online from LK Honey Products, Tirunelveli. Available in 500 g and 1 kg packs.'),
  ('lk-wild-forest-honey', 'wild-forest-honey', 'Wild Forest Honey', '500 g', 850, NULL, '/images/lk/products/wild-forest-honey.webp', '["/images/lk/products/wild-forest-honey.webp"]'::jsonb, 'Honey', 'honey', 0, 0, 'Wild Forest Honey from LK Honey Products, Tirunelveli. Available in 500 g and 1 kg packs.', TRUE, NULL, NULL, TRUE, '[]'::jsonb, '[]'::jsonb, '[{"size": "500 g", "price": 850, "sku": "LK-WIL-500"}, {"size": "1 kg", "price": 1700, "sku": "LK-WIL-1KG"}]'::jsonb, 'Published', 2, 'Wild Forest Honey | LK Honey Products', 'Buy Wild Forest Honey online from LK Honey Products, Tirunelveli. Available in 500 g and 1 kg packs.'),
  ('lk-kashmir-saffron-honey', 'kashmir-saffron-honey', 'Kashmir Saffron Honey', '500 g', 950, NULL, '/images/lk/products/kashmir-saffron-honey.webp', '["/images/lk/products/kashmir-saffron-honey.webp"]'::jsonb, 'Honey', 'honey', 0, 0, 'Kashmir Saffron Honey from LK Honey Products, Tirunelveli. Available in 500 g and 1 kg packs.', TRUE, NULL, NULL, TRUE, '[]'::jsonb, '[]'::jsonb, '[{"size": "500 g", "price": 950, "sku": "LK-KAS-500"}, {"size": "1 kg", "price": 1900, "sku": "LK-KAS-1KG"}]'::jsonb, 'Published', 3, 'Kashmir Saffron Honey | LK Honey Products', 'Buy Kashmir Saffron Honey online from LK Honey Products, Tirunelveli. Available in 500 g and 1 kg packs.'),
  ('lk-honey-mixed-nuts', 'honey-mixed-nuts', 'Honey Mixed Nuts', '350 g', 0, NULL, '/images/lk/products/honey-mixed-nuts.webp', '["/images/lk/products/honey-mixed-nuts.webp"]'::jsonb, 'Honey Mixed Nuts', 'honey-mixed-nuts', 0, 0, 'Honey Mixed Nuts from LK Honey Products, Tirunelveli, in a 350 g pack. Price coming soon: ask us on WhatsApp.', FALSE, NULL, 'Coming soon', TRUE, '[]'::jsonb, '[]'::jsonb, '[{"size": "350 g", "sku": "LK-HMN-350"}]'::jsonb, 'Published', 4, 'Honey Mixed Nuts | LK Honey Products', 'Honey Mixed Nuts from LK Honey Products, Tirunelveli, 350 g pack.')
ON CONFLICT (id) DO NOTHING;

COMMIT;
