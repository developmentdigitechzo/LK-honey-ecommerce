const fs = require('fs');
const path = require('path');

// Safe escaping for PostgreSQL strings
function pgEscape(val) {
  if (val === null || val === undefined) return 'NULL';
  if (typeof val === 'boolean') return val ? 'TRUE' : 'FALSE';
  if (typeof val === 'number') return String(val);
  if (typeof val === 'object') {
    // Escape string for JSONB: single quote doubled
    const jsonStr = JSON.stringify(val);
    return "'" + jsonStr.replace(/'/g, "''") + "'::jsonb";
  }
  const str = String(val).replace(/'/g, "''");
  return "'" + str + "'";
}

const dataDir = path.join(__dirname, '..', 'src', 'data');
const outputFile = path.join(__dirname, '..', 'cpanel_ilai_organics_schema.sql');

let sql = `-- =====================================================================
-- ILAI ORGANICS - COMPLETE DATABASE SCHEMA & DATA FOR POSTGRESQL (phpPgAdmin)
-- Target: PostgreSQL 12+ / 13+ / 14+ / 15+ / 16+
-- Server: cPanel phpPgAdmin (ilaiorganics_db)
-- Encoding: UTF8
-- =====================================================================

BEGIN;

-- =====================================================================
-- MODULE 1: ADMIN USERS (Admin Authentication)
-- =====================================================================
CREATE TABLE IF NOT EXISTS admin_users (
  id SERIAL PRIMARY KEY,
  name VARCHAR(100) NOT NULL DEFAULT 'Admin',
  email VARCHAR(191) NOT NULL UNIQUE,
  password VARCHAR(255) NOT NULL,
  role VARCHAR(50) NOT NULL DEFAULT 'super_admin',
  status VARCHAR(20) NOT NULL DEFAULT 'Active',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO admin_users (name, email, password, role, status) VALUES
('Admin', 'admin@ilaiorganics.com', 'Admin@123', 'super_admin', 'Active')
ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name;

-- =====================================================================
-- MODULE 2: CATEGORIES
-- =====================================================================
CREATE TABLE IF NOT EXISTS categories (
  id VARCHAR(50) PRIMARY KEY,
  slug VARCHAR(100) NOT NULL UNIQUE,
  name VARCHAR(150) NOT NULL,
  image VARCHAR(255) DEFAULT NULL,
  description TEXT DEFAULT NULL,
  item_count INT NOT NULL DEFAULT 0,
  status VARCHAR(20) NOT NULL DEFAULT 'Published',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
`;

// Populate Categories
try {
  const cats = JSON.parse(fs.readFileSync(path.join(dataDir, 'custom-categories.json'), 'utf8'));
  if (cats.length > 0) {
    sql += `\nINSERT INTO categories (id, slug, name, image, description, item_count, status) VALUES\n`;
    const catRows = cats.map(c => 
      `(${pgEscape(c.id)}, ${pgEscape(c.slug)}, ${pgEscape(c.name)}, ${pgEscape(c.image)}, ${pgEscape(c.description)}, ${c.itemCount || 0}, ${pgEscape(c.status || 'Published')})`
    );
    sql += catRows.join(',\n') + `\nON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, image = EXCLUDED.image, description = EXCLUDED.description;\n`;
  }
} catch (e) {
  console.error("Error reading categories:", e.message);
}

// Module 3: Products
sql += `
-- =====================================================================
-- MODULE 3: PRODUCTS
-- =====================================================================
CREATE TABLE IF NOT EXISTS products (
  id VARCHAR(50) PRIMARY KEY,
  slug VARCHAR(150) NOT NULL UNIQUE,
  name VARCHAR(255) NOT NULL,
  weight VARCHAR(50) DEFAULT NULL,
  price NUMERIC(10,2) NOT NULL DEFAULT 0.00,
  original_price NUMERIC(10,2) DEFAULT NULL,
  mrp NUMERIC(10,2) DEFAULT NULL,
  image VARCHAR(255) DEFAULT NULL,
  category_name VARCHAR(150) DEFAULT NULL,
  category_slug VARCHAR(100) DEFAULT NULL,
  rating NUMERIC(3,1) NOT NULL DEFAULT 5.0,
  review_count INT NOT NULL DEFAULT 0,
  description TEXT DEFAULT NULL,
  in_stock BOOLEAN NOT NULL DEFAULT TRUE,
  stock INT NOT NULL DEFAULT 50,
  organic_cert VARCHAR(150) DEFAULT NULL,
  badge VARCHAR(50) DEFAULT NULL,
  hsn_code VARCHAR(50) DEFAULT NULL,
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  benefits JSONB DEFAULT NULL,
  nutrition JSONB DEFAULT NULL,
  variants JSONB DEFAULT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'Published',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_products_category ON products(category_slug);
CREATE INDEX IF NOT EXISTS idx_products_status ON products(status);
CREATE INDEX IF NOT EXISTS idx_products_featured ON products(is_featured);
`;

// Populate Products
try {
  const prods = JSON.parse(fs.readFileSync(path.join(dataDir, 'custom-products.json'), 'utf8'));
  if (prods.length > 0) {
    sql += `\nINSERT INTO products (id, slug, name, weight, price, original_price, mrp, image, category_name, category_slug, rating, review_count, description, in_stock, stock, organic_cert, badge, hsn_code, is_featured, benefits, nutrition, variants, status) VALUES\n`;
    const prodRows = prods.map(p => 
      `(${pgEscape(p.id)}, ${pgEscape(p.slug)}, ${pgEscape(p.name)}, ${pgEscape(p.weight)}, ${p.price || 0}, ${p.originalPrice || p.price || 0}, ${p.mrp || p.originalPrice || p.price || 0}, ${pgEscape(p.image)}, ${pgEscape(p.category)}, ${pgEscape(p.categorySlug)}, ${p.rating || 5.0}, ${p.reviewCount || 0}, ${pgEscape(p.description)}, ${p.inStock ? 'TRUE' : 'FALSE'}, ${p.stock !== undefined ? p.stock : 50}, ${pgEscape(p.organicCert)}, ${pgEscape(p.badge)}, ${pgEscape(p.hsnCode)}, ${p.isFeatured ? 'TRUE' : 'FALSE'}, ${pgEscape(p.benefits)}, ${pgEscape(p.nutrition)}, ${pgEscape(p.variants)}, ${pgEscape(p.status || 'Published')})`
    );
    sql += prodRows.join(',\n') + `\nON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, price = EXCLUDED.price, stock = EXCLUDED.stock, status = EXCLUDED.status;\n`;
  }
} catch (e) {
  console.error("Error reading products:", e.message);
}

// Module 4: Customers
sql += `
-- =====================================================================
-- MODULE 4: CUSTOMERS (Registered Users)
-- =====================================================================
CREATE TABLE IF NOT EXISTS customers (
  id VARCHAR(50) PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  email VARCHAR(191) NOT NULL UNIQUE,
  phone VARCHAR(30) DEFAULT NULL,
  password VARCHAR(255) DEFAULT NULL,
  address TEXT DEFAULT NULL,
  orders_count INT NOT NULL DEFAULT 0,
  total_spent NUMERIC(10,2) NOT NULL DEFAULT 0.00,
  status VARCHAR(50) NOT NULL DEFAULT 'New',
  joined_date VARCHAR(50) DEFAULT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_customers_email ON customers(email);
`;

try {
  const custs = JSON.parse(fs.readFileSync(path.join(dataDir, 'custom-customers.json'), 'utf8'));
  if (custs.length > 0) {
    sql += `\nINSERT INTO customers (id, name, email, phone, password, address, orders_count, total_spent, status, joined_date) VALUES\n`;
    const custRows = custs.map(c => 
      `(${pgEscape(c.id)}, ${pgEscape(c.name)}, ${pgEscape(c.email)}, ${pgEscape(c.phone)}, ${pgEscape(c.password)}, ${pgEscape(c.address)}, ${c.orders || 0}, ${c.spent || 0}, ${pgEscape(c.status || 'Active')}, ${pgEscape(c.joined)})`
    );
    sql += custRows.join(',\n') + `\nON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, phone = EXCLUDED.phone;\n`;
  }
} catch (e) {}

// Module 5: Orders & Order Items
sql += `
-- =====================================================================
-- MODULE 5: ORDERS & ORDER ITEMS
-- =====================================================================
CREATE TABLE IF NOT EXISTS orders (
  id VARCHAR(50) PRIMARY KEY,
  customer_name VARCHAR(150) NOT NULL,
  customer_email VARCHAR(191) DEFAULT NULL,
  customer_phone VARCHAR(30) DEFAULT NULL,
  shipping_address TEXT NOT NULL,
  subtotal NUMERIC(10,2) NOT NULL DEFAULT 0.00,
  delivery_charge NUMERIC(10,2) NOT NULL DEFAULT 0.00,
  discount NUMERIC(10,2) NOT NULL DEFAULT 0.00,
  total_amount NUMERIC(10,2) NOT NULL DEFAULT 0.00,
  payment_method VARCHAR(50) NOT NULL DEFAULT 'Cash on Delivery',
  payment_status VARCHAR(50) NOT NULL DEFAULT 'Pending',
  order_status VARCHAR(50) NOT NULL DEFAULT 'Processing',
  notes TEXT DEFAULT NULL,
  order_date VARCHAR(50) DEFAULT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(order_status);

CREATE TABLE IF NOT EXISTS order_items (
  id SERIAL PRIMARY KEY,
  order_id VARCHAR(50) NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id VARCHAR(50) DEFAULT NULL,
  product_name VARCHAR(255) NOT NULL,
  weight VARCHAR(50) DEFAULT NULL,
  price NUMERIC(10,2) NOT NULL DEFAULT 0.00,
  quantity INT NOT NULL DEFAULT 1,
  image VARCHAR(255) DEFAULT NULL
);
`;

try {
  const orders = JSON.parse(fs.readFileSync(path.join(dataDir, 'custom-orders.json'), 'utf8'));
  if (orders.length > 0) {
    sql += `\nINSERT INTO orders (id, customer_name, customer_email, customer_phone, shipping_address, subtotal, delivery_charge, discount, total_amount, payment_method, payment_status, order_status, notes, order_date) VALUES\n`;
    const orderRows = orders.map(o => 
      `(${pgEscape(o.id)}, ${pgEscape(o.customer?.fullName)}, ${pgEscape(o.customer?.email)}, ${pgEscape(o.customer?.phone)}, ${pgEscape(o.customer?.address)}, ${o.subtotal || 0}, ${o.deliveryCharge || 0}, ${o.discount || 0}, ${o.totalAmount || 0}, ${pgEscape(o.paymentMethod)}, ${pgEscape(o.paymentStatus)}, ${pgEscape(o.status)}, ${pgEscape(o.notes)}, ${pgEscape(o.date)})`
    );
    sql += orderRows.join(',\n') + `\nON CONFLICT (id) DO UPDATE SET order_status = EXCLUDED.order_status;\n`;

    let itemRows = [];
    orders.forEach(o => {
      if (Array.isArray(o.items)) {
        o.items.forEach(it => {
          itemRows.push(`(${pgEscape(o.id)}, ${pgEscape(it.id)}, ${pgEscape(it.name)}, ${pgEscape(it.weight)}, ${it.price || 0}, ${it.quantity || 1}, ${pgEscape(it.image)})`);
        });
      }
    });
    if (itemRows.length > 0) {
      sql += `\nINSERT INTO order_items (order_id, product_id, product_name, weight, price, quantity, image) VALUES\n` + itemRows.join(',\n') + `;\n`;
    }
  }
} catch (e) {}

// Module 6: Coupons
sql += `
-- =====================================================================
-- MODULE 6: COUPONS & DISCOUNTS
-- =====================================================================
CREATE TABLE IF NOT EXISTS coupons (
  id VARCHAR(50) PRIMARY KEY,
  code VARCHAR(50) NOT NULL UNIQUE,
  description VARCHAR(255) DEFAULT NULL,
  discount_type VARCHAR(20) NOT NULL DEFAULT 'fixed',
  discount_value NUMERIC(10,2) NOT NULL DEFAULT 0.00,
  min_order_value NUMERIC(10,2) NOT NULL DEFAULT 0.00,
  status VARCHAR(20) NOT NULL DEFAULT 'Active',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_coupons_code ON coupons(code);
`;

try {
  const coupons = JSON.parse(fs.readFileSync(path.join(dataDir, 'custom-coupons.json'), 'utf8'));
  if (coupons.length > 0) {
    sql += `\nINSERT INTO coupons (id, code, description, discount_type, discount_value, min_order_value, status) VALUES\n`;
    const coupRows = coupons.map(c => 
      `(${pgEscape(c.id)}, ${pgEscape(c.code)}, ${pgEscape(c.description)}, ${pgEscape(c.discountType)}, ${c.discountValue || 0}, ${c.minOrderValue || 0}, ${pgEscape(c.status || 'Active')})`
    );
    sql += coupRows.join(',\n') + `\nON CONFLICT (id) DO UPDATE SET discount_value = EXCLUDED.discount_value;\n`;
  }
} catch (e) {}

// Module 7: Contact Messages
sql += `
-- =====================================================================
-- MODULE 7: CONTACT FORM INQUIRIES & MESSAGES
-- =====================================================================
CREATE TABLE IF NOT EXISTS contact_messages (
  id VARCHAR(50) PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  email VARCHAR(191) NOT NULL,
  phone VARCHAR(30) DEFAULT NULL,
  topic VARCHAR(150) DEFAULT NULL,
  message TEXT NOT NULL,
  date_formatted VARCHAR(50) DEFAULT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'Unread',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
`;

try {
  const msgs = JSON.parse(fs.readFileSync(path.join(dataDir, 'custom-messages.json'), 'utf8'));
  if (msgs.length > 0) {
    sql += `\nINSERT INTO contact_messages (id, name, email, phone, topic, message, date_formatted, status) VALUES\n`;
    const msgRows = msgs.map(m => 
      `(${pgEscape(m.id)}, ${pgEscape(m.name)}, ${pgEscape(m.email)}, ${pgEscape(m.phone)}, ${pgEscape(m.topic)}, ${pgEscape(m.message)}, ${pgEscape(m.date)}, ${pgEscape(m.status || 'Unread')})`
    );
    sql += msgRows.join(',\n') + `\nON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status;\n`;
  }
} catch (e) {}

// Module 8: Reviews
sql += `
-- =====================================================================
-- MODULE 8: PRODUCT REVIEWS
-- =====================================================================
CREATE TABLE IF NOT EXISTS reviews (
  id VARCHAR(50) PRIMARY KEY,
  product_id VARCHAR(50) DEFAULT NULL,
  product_name VARCHAR(255) NOT NULL,
  name VARCHAR(150) NOT NULL,
  rating INT NOT NULL DEFAULT 5,
  comment TEXT NOT NULL,
  is_verified BOOLEAN NOT NULL DEFAULT TRUE,
  status VARCHAR(20) NOT NULL DEFAULT 'approved',
  date_formatted VARCHAR(50) DEFAULT 'Just now',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
`;

try {
  const revs = JSON.parse(fs.readFileSync(path.join(dataDir, 'reviews.json'), 'utf8'));
  if (revs.length > 0) {
    sql += `\nINSERT INTO reviews (id, product_name, name, rating, comment, is_verified, status, date_formatted) VALUES\n`;
    const revRows = revs.map(r => 
      `(${pgEscape(r.id)}, ${pgEscape(r.productName)}, ${pgEscape(r.name)}, ${r.rating || 5}, ${pgEscape(r.comment)}, ${r.verified ? 'TRUE' : 'FALSE'}, ${pgEscape(r.status || 'approved')}, ${pgEscape(r.date)})`
    );
    sql += revRows.join(',\n') + `\nON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status;\n`;
  }
} catch (e) {}

// Module 9: Everyday Needs
sql += `
-- =====================================================================
-- MODULE 9: EVERYDAY NEEDS (Homepage Curated Modules)
-- =====================================================================
CREATE TABLE IF NOT EXISTS everyday_needs (
  id VARCHAR(50) PRIMARY KEY,
  title VARCHAR(150) NOT NULL,
  subtitle VARCHAR(255) DEFAULT NULL,
  image VARCHAR(255) NOT NULL,
  icon_name VARCHAR(50) DEFAULT 'leaf',
  href VARCHAR(255) NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
`;

try {
  const needs = JSON.parse(fs.readFileSync(path.join(dataDir, 'everyday-needs.json'), 'utf8'));
  if (needs && Array.isArray(needs.items) && needs.items.length > 0) {
    sql += `\nINSERT INTO everyday_needs (id, title, subtitle, image, icon_name, href, sort_order) VALUES\n`;
    const needRows = needs.items.map((it, idx) => 
      `(${pgEscape(it.id)}, ${pgEscape(it.title)}, ${pgEscape(it.subtitle)}, ${pgEscape(it.image)}, ${pgEscape(it.iconName)}, ${pgEscape(it.href)}, ${idx + 1})`
    );
    sql += needRows.join(',\n') + `\nON CONFLICT (id) DO UPDATE SET title = EXCLUDED.title, image = EXCLUDED.image;\n`;
  }
} catch (e) {}

// Module 10: Spotlight Product
sql += `
-- =====================================================================
-- MODULE 10: SPOTLIGHT PRODUCT (Signature Showcase)
-- =====================================================================
CREATE TABLE IF NOT EXISTS spotlight_product (
  id INT PRIMARY KEY DEFAULT 1,
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  badge VARCHAR(100) DEFAULT 'OUR SIGNATURE PRODUCT',
  title VARCHAR(255) NOT NULL,
  description TEXT NOT NULL,
  image VARCHAR(255) NOT NULL,
  rating NUMERIC(3,1) NOT NULL DEFAULT 4.9,
  review_count INT NOT NULL DEFAULT 200,
  features_json JSONB DEFAULT NULL,
  variants_json JSONB DEFAULT NULL,
  trust_badges_json JSONB DEFAULT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
`;

try {
  const spot = JSON.parse(fs.readFileSync(path.join(dataDir, 'spotlight-product.json'), 'utf8'));
  if (spot) {
    sql += `\nINSERT INTO spotlight_product (id, enabled, badge, title, description, image, rating, review_count, features_json, variants_json, trust_badges_json) VALUES\n`;
    sql += `(1, ${spot.enabled ? 'TRUE' : 'FALSE'}, ${pgEscape(spot.badge)}, ${pgEscape(spot.title)}, ${pgEscape(spot.description)}, ${pgEscape(spot.image)}, ${spot.rating || 4.9}, ${spot.reviewCount || 200}, ${pgEscape(spot.features)}, ${pgEscape(spot.variants)}, ${pgEscape(spot.trustBadges)})\n`;
    sql += `ON CONFLICT (id) DO UPDATE SET title = EXCLUDED.title, image = EXCLUDED.image;\n`;
  }
} catch (e) {}

// Module 11: Subscribers
sql += `
-- =====================================================================
-- MODULE 11: NEWSLETTER SUBSCRIBERS
-- =====================================================================
CREATE TABLE IF NOT EXISTS subscribers (
  id VARCHAR(50) PRIMARY KEY,
  email VARCHAR(191) NOT NULL UNIQUE,
  source VARCHAR(50) NOT NULL DEFAULT 'footer',
  status VARCHAR(20) NOT NULL DEFAULT 'Active',
  subscribed_at VARCHAR(50) DEFAULT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_subscribers_email ON subscribers(email);
`;

try {
  const subs = JSON.parse(fs.readFileSync(path.join(dataDir, 'subscribers.json'), 'utf8'));
  if (subs.length > 0) {
    sql += `\nINSERT INTO subscribers (id, email, source, status, subscribed_at) VALUES\n`;
    const subRows = subs.map(s => 
      `(${pgEscape(s.id)}, ${pgEscape(s.email)}, ${pgEscape(s.source || 'footer')}, ${pgEscape(s.status || 'Active')}, ${pgEscape(s.subscribedAt)})`
    );
    sql += subRows.join(',\n') + `\nON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status;\n`;
  }
} catch (e) {}

// Module 12: Email Campaigns
sql += `
-- =====================================================================
-- MODULE 12: EMAIL MARKETING CAMPAIGNS
-- =====================================================================
CREATE TABLE IF NOT EXISTS email_campaigns (
  id VARCHAR(50) PRIMARY KEY,
  subject VARCHAR(255) NOT NULL,
  campaign_type VARCHAR(50) NOT NULL DEFAULT 'coupon',
  headline VARCHAR(255) DEFAULT NULL,
  coupon_code VARCHAR(50) DEFAULT NULL,
  discount_value VARCHAR(50) DEFAULT NULL,
  message TEXT NOT NULL,
  recipient_count INT NOT NULL DEFAULT 0,
  recipients_json JSONB DEFAULT NULL,
  status VARCHAR(50) NOT NULL DEFAULT 'Sent',
  sent_at VARCHAR(50) DEFAULT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
`;

try {
  const camps = JSON.parse(fs.readFileSync(path.join(dataDir, 'email-campaigns.json'), 'utf8'));
  if (camps.length > 0) {
    sql += `\nINSERT INTO email_campaigns (id, subject, campaign_type, headline, coupon_code, discount_value, message, recipient_count, recipients_json, status, sent_at) VALUES\n`;
    const campRows = camps.map(cm => 
      `(${pgEscape(cm.id)}, ${pgEscape(cm.subject)}, ${pgEscape(cm.type)}, ${pgEscape(cm.headline)}, ${pgEscape(cm.couponCode)}, ${pgEscape(cm.discountValue)}, ${pgEscape(cm.message)}, ${cm.recipientCount || 0}, ${pgEscape(cm.recipients)}, ${pgEscape(cm.status || 'Sent')}, ${pgEscape(cm.sentAt)})`
    );
    sql += campRows.join(',\n') + `\nON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status;\n`;
  }
} catch (e) {}

// Module 13: Store Settings
sql += `
-- =====================================================================
-- MODULE 13: STORE & SMTP SETTINGS
-- =====================================================================
CREATE TABLE IF NOT EXISTS store_settings (
  id INT PRIMARY KEY DEFAULT 1,
  store_name VARCHAR(150) NOT NULL DEFAULT 'Ilai Organics',
  store_email VARCHAR(191) NOT NULL DEFAULT 'care@ilaiorganics.com',
  store_phone VARCHAR(50) DEFAULT '+91 98765 43210',
  store_address TEXT DEFAULT NULL,
  shop_timings VARCHAR(255) DEFAULT NULL,
  smtp_host VARCHAR(100) DEFAULT 'smtp.gmail.com',
  smtp_port INT DEFAULT 465,
  smtp_user VARCHAR(191) DEFAULT NULL,
  smtp_pass VARCHAR(255) DEFAULT NULL,
  sender_name VARCHAR(100) DEFAULT 'Ilai Organics',
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
`;

try {
  const settings = JSON.parse(fs.readFileSync(path.join(dataDir, 'store-settings.json'), 'utf8'));
  if (settings) {
    sql += `\nINSERT INTO store_settings (id, store_name, store_email, store_phone, store_address, shop_timings, smtp_host, smtp_port, smtp_user, smtp_pass, sender_name) VALUES\n`;
    sql += `(1, ${pgEscape(settings.storeName)}, ${pgEscape(settings.storeEmail)}, ${pgEscape(settings.storePhone)}, ${pgEscape(settings.storeAddress)}, ${pgEscape(settings.shopTimings)}, ${pgEscape(settings.smtpHost)}, ${settings.smtpPort || 465}, ${pgEscape(settings.smtpUser)}, ${pgEscape(settings.smtpPass)}, ${pgEscape(settings.senderName)})\n`;
    sql += `ON CONFLICT (id) DO UPDATE SET store_name = EXCLUDED.store_name, store_email = EXCLUDED.store_email;\n`;
  }
} catch (e) {}

sql += `
COMMIT;
`;

fs.writeFileSync(outputFile, sql, 'utf8');
console.log('Successfully generated PostgreSQL schema: ' + outputFile + ' (' + (Buffer.byteLength(sql) / 1024).toFixed(2) + ' KB)');
