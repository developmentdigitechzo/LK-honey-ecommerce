import { dataDir } from "./data-dir";
import fs from "fs";
import path from "path";
import { Customer, CustomerCartItem } from "@/types";
import { getAllOrders } from "@/lib/orders-store";
import { getDbPool } from "./db";
import { hashPassword, verifyPassword, needsRehash } from "./password";
import { fmtShortDate } from "./time";

const DATA_FILE = dataDir("custom-customers.json");

export function mapDbRowToCustomer(c: any): Customer {
  return {
    id: String(c.id),
    name: c.name || "Customer",
    email: c.email || "",
    phone: c.phone || "",
    password: c.password || "",
    address: c.address || "",
    orders: Number(c.orders_count) || 0,
    spent: Number(c.total_spent) || 0,
    status: (c.status as any) || "Active",
    joined: c.joined_date || "",
    createdAt: new Date(c.created_at || Date.now()).getTime(),
    cartItems: Array.isArray(c.cart_items) ? c.cart_items : [],
    cartUpdatedAt: c.cart_updated_at ? new Date(c.cart_updated_at).toISOString() : undefined,
  };
}

let cartColumnsEnsured = false;
async function ensureCustomerCartColumns(): Promise<void> {
  if (cartColumnsEnsured) return;
  const pool = getDbPool();
  if (!pool) return;
  try {
    await pool.query(`ALTER TABLE customers ADD COLUMN IF NOT EXISTS cart_items JSONB DEFAULT '[]'::jsonb;`);
    await pool.query(`ALTER TABLE customers ADD COLUMN IF NOT EXISTS cart_updated_at TIMESTAMP;`);
    cartColumnsEnsured = true;
  } catch (err: any) {
    console.error("ensureCustomerCartColumns error:", err.message);
  }
}

export async function updateCustomerCartInDb(
  customerId: string,
  cartItems: CustomerCartItem[]
): Promise<boolean> {
  const pool = getDbPool();
  if (pool) {
    try {
      await ensureCustomerCartColumns();
      await pool.query(
        `UPDATE customers SET cart_items = $1::jsonb, cart_updated_at = CURRENT_TIMESTAMP WHERE id = $2`,
        [JSON.stringify(cartItems), customerId]
      );
      return true;
    } catch (err: any) {
      console.error("updateCustomerCartInDb error:", err.message);
      return false;
    }
  }
  return false;
}

export async function getCustomersFromDb(): Promise<Customer[]> {
  const pool = getDbPool();
  if (pool) {
    try {
      const res = await pool.query("SELECT * FROM customers ORDER BY created_at DESC");
      return res.rows.map(mapDbRowToCustomer);
    } catch (err: any) {
      console.error("Error fetching customers from DB:", err.message);
    }
  }
  return getAllCustomers();
}

export async function getCustomerByIdFromDb(id: string): Promise<Customer | null> {
  const pool = getDbPool();
  if (pool) {
    try {
      const res = await pool.query("SELECT * FROM customers WHERE id = $1", [id]);
      if (res.rows.length > 0) return mapDbRowToCustomer(res.rows[0]);
      return null;
    } catch (err: any) {
      console.error("Error fetching customer by ID from DB:", err.message);
    }
  }
  return getCustomerById(id) || null;
}

export async function getCustomerByIdentifierFromDb(identifier: string): Promise<Customer | null> {
  const clean = identifier.trim().toLowerCase();
  const digits = identifier.replace(/\D/g, "");
  const pool = getDbPool();

  if (pool) {
    try {
      const res = await pool.query(
        "SELECT * FROM customers WHERE LOWER(TRIM(email)) = $1 OR phone = $2 OR (LENGTH($3) >= 10 AND RIGHT(REGEXP_REPLACE(COALESCE(phone, ''), '\\D', '', 'g'), 10) = RIGHT($3, 10)) LIMIT 1",
        [clean, identifier.trim(), digits]
      );
      if (res.rows.length > 0) return mapDbRowToCustomer(res.rows[0]);

      // Fallback: check recent orders for this email or phone to get address and name
      const ordRes = await pool.query(
        "SELECT customer_name, customer_email, customer_phone, shipping_address, created_at FROM orders WHERE LOWER(TRIM(customer_email)) = $1 OR customer_phone = $2 OR (LENGTH($3) >= 10 AND RIGHT(REGEXP_REPLACE(COALESCE(customer_phone, ''), '\\D', '', 'g'), 10) = RIGHT($3, 10)) ORDER BY created_at DESC LIMIT 1",
        [clean, identifier.trim(), digits]
      );
      if (ordRes.rows.length > 0) {
        const o = ordRes.rows[0];
        return {
          id: `ord-cust-${Date.now()}`,
          name: o.customer_name || "Customer",
          email: o.customer_email || clean,
          phone: o.customer_phone || identifier.trim(),
          password: "",
          address: o.shipping_address || "",
          orders: 1,
          spent: 0,
          status: "Active",
          joined: new Date(o.created_at || Date.now()).toISOString().split("T")[0],
          createdAt: new Date(o.created_at || Date.now()).getTime(),
        };
      }
    } catch (err: any) {
      console.error("Error fetching customer by identifier from DB:", err.message);
    }
  }
  return getCustomerByIdentifier(identifier) || null;
}

export async function addCustomerToDb(data: {
  name: string;
  email: string;
  phone?: string;
  password?: string;
  address?: string;
}): Promise<{ success: boolean; customer?: Customer; error?: string }> {
  const pool = getDbPool();
  const emailClean = data.email.trim().toLowerCase();
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(emailClean)) {
    return {
      success: false,
      error: "Please enter a valid email address (e.g. name@example.com).",
    };
  }

  const existing = await getCustomerByIdentifierFromDb(emailClean);
  if (existing) {
    return {
      success: false,
      error: "An account with this email already exists. Please log in.",
    };
  }

  if (data.phone) {
    const existingPhone = await getCustomerByIdentifierFromDb(data.phone);
    if (existingPhone) {
      return {
        success: false,
        error: "An account with this phone number already exists. Please log in.",
      };
    }
  }

  const now = new Date();
  const joinedDate = fmtShortDate(now);
  const id = `cust-${Date.now()}`;

  if (pool) {
    try {
      const query = `
        INSERT INTO customers (id, name, email, phone, password, address, orders_count, total_spent, status, joined_date)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
        RETURNING *;
      `;
      const res = await pool.query(query, [
        id,
        data.name.trim(),
        emailClean,
        data.phone?.trim() || null,
        data.password?.trim() ? hashPassword(data.password.trim()) : "",
        data.address?.trim() || null,
        0,
        0,
        "New",
        joinedDate,
      ]);
      return { success: true, customer: mapDbRowToCustomer(res.rows[0]) };
    } catch (err: any) {
      console.error("Error inserting customer into DB:", err.message);
    }
  }
  return addCustomer(data);
}

export async function updateCustomerInDb(id: string, updates: Partial<Customer>): Promise<Customer | null> {
  const pool = getDbPool();
  if (pool) {
    try {
      const existingRes = await pool.query("SELECT * FROM customers WHERE id = $1", [id]);
      if (existingRes.rows.length === 0) return null;
      const existing = existingRes.rows[0];

      const name = updates.name !== undefined ? updates.name.trim() : existing.name;
      const phone = updates.phone !== undefined ? updates.phone.trim() : existing.phone;
      const address = updates.address !== undefined ? updates.address.trim() : existing.address;
      const status = updates.status || existing.status;

      const query = `
        UPDATE customers SET
          name = $2,
          phone = $3,
          address = $4,
          status = $5,
          updated_at = CURRENT_TIMESTAMP
        WHERE id = $1
        RETURNING *;
      `;
      const res = await pool.query(query, [id, name, phone, address, status]);
      return mapDbRowToCustomer(res.rows[0]);
    } catch (err: any) {
      console.error("Error updating customer in DB:", err.message);
    }
  }
  return updateCustomer(id, updates);
}

export async function deleteCustomerFromDb(id: string): Promise<boolean> {
  const pool = getDbPool();
  if (pool) {
    try {
      const res = await pool.query("DELETE FROM customers WHERE id = $1 RETURNING id", [id]);
      return res.rows.length > 0;
    } catch (err: any) {
      console.error("Error deleting customer from DB:", err.message);
    }
  }
  return deleteCustomer(id);
}


export function getCustomCustomers(): Customer[] {
  try {
    if (!fs.existsSync(DATA_FILE)) {
      return [];
    }
    const content = fs.readFileSync(DATA_FILE, "utf-8");
    return JSON.parse(content || "[]");
  } catch (err) {
    console.error("Error reading customers DB:", err);
    return [];
  }
}

export function saveCustomCustomers(customers: Customer[]): void {
  try {
    const dir = path.dirname(DATA_FILE);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(DATA_FILE, JSON.stringify(customers, null, 2), "utf-8");
  } catch (err) {
    console.error("Error saving customers DB:", err);
  }
}

// Compute live order counts and total spent for all customers
function attachLiveCustomerStats(customers: Customer[]): Customer[] {
  try {
    const allOrders = getAllOrders();
    return customers.map((c) => {
      const emailLower = (c.email || "").trim().toLowerCase();
      const phoneClean = (c.phone || "").replace(/\D/g, "");

      const matchingOrders = allOrders.filter((o) => {
        const orderEmail = (o.customer?.email || "").trim().toLowerCase();
        const orderPhone = (o.customer?.phone || "").replace(/\D/g, "");
        const emailMatch = emailLower && orderEmail && emailLower === orderEmail;
        const phoneMatch = phoneClean && orderPhone && (phoneClean.endsWith(orderPhone) || orderPhone.endsWith(phoneClean));
        return emailMatch || phoneMatch;
      });

      const ordersCount = matchingOrders.length;
      const totalSpent = matchingOrders
        .filter((o) => o.status !== "Cancelled")
        .reduce((sum, o) => sum + (o.totalAmount || 0), 0);

      let status = c.status || "Active";
      if (status !== "Inactive") {
        if (totalSpent >= 10000) {
          status = "VIP";
        } else if (ordersCount === 0) {
          status = "New";
        } else {
          status = "Active";
        }
      }

      return {
        ...c,
        orders: ordersCount,
        spent: totalSpent,
        status,
      };
    });
  } catch {
    return customers;
  }
}

export function getAllCustomers(): Customer[] {
  const customers = getCustomCustomers();
  const withStats = attachLiveCustomerStats(customers);
  return withStats.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
}

export function getCustomerById(id: string): Customer | undefined {
  const all = getAllCustomers();
  return all.find((c) => c.id === id);
}

export function getCustomerByIdentifier(identifier: string): Customer | undefined {
  const customers = getCustomCustomers();
  const clean = identifier.trim().toLowerCase();
  const digits = identifier.replace(/\D/g, "");

  return customers.find((c) => {
    const emailMatch = c.email && c.email.toLowerCase() === clean;
    const phoneDigits = (c.phone || "").replace(/\D/g, "");
    const phoneMatch = digits && phoneDigits && (phoneDigits.endsWith(digits) || digits.endsWith(phoneDigits));
    return emailMatch || phoneMatch;
  });
}

export function addCustomer(data: {
  name: string;
  email: string;
  phone?: string;
  password?: string;
  address?: string;
}): { success: boolean; customer?: Customer; error?: string } {
  const customers = getCustomCustomers();
  const emailClean = data.email.trim().toLowerCase();

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(emailClean)) {
    return {
      success: false,
      error: "Please enter a valid email address (e.g. name@example.com).",
    };
  }

  const existing = customers.find((c) => c.email.toLowerCase() === emailClean);
  if (existing) {
    return {
      success: false,
      error: "An account with this email already exists. Please log in.",
    };
  }

  const now = new Date();
  const formattedDate = fmtShortDate(now);

  const newCustomer: Customer = {
    id: `cust-${Date.now()}`,
    name: data.name.trim() || "Valued Customer",
    email: emailClean,
    phone: data.phone?.trim() || "",
    password: data.password?.trim() ? hashPassword(data.password.trim()) : "",
    joined: formattedDate,
    createdAt: now.getTime(),
    orders: 0,
    spent: 0,
    status: "New",
    address: data.address?.trim() || "",
  };

  customers.unshift(newCustomer);
  saveCustomCustomers(customers);

  return { success: true, customer: newCustomer };
}

const NO_PASSWORD_ERROR = (c: Customer) =>
  c.provider === "google"
    ? "This account uses Google sign-in. Please use 'Continue with Google', or use Forgot Password to set a password."
    : "This account has no password yet. Please use 'Forgot Password' to set one.";

/** Shared password check for the DB flow. Upgrades legacy plain-text passwords to a hash on success. */
async function checkCustomerPassword(
  customer: Customer,
  attempt: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!customer.password) {
    return { ok: false, error: NO_PASSWORD_ERROR(customer) };
  }
  if (!verifyPassword(attempt, customer.password)) {
    return { ok: false, error: "Incorrect password. Please check your password and try again." };
  }
  if (needsRehash(customer.password)) {
    try {
      await setCustomerPassword(customer.id, attempt);
    } catch (err: any) {
      console.error("customers-store rehash error:", err.message);
    }
  }
  return { ok: true };
}

/** Sets (hashes) a customer's password in the DB, or in the JSON store as a fallback. */
export async function setCustomerPassword(id: string, plain: string): Promise<boolean> {
  const hash = hashPassword(plain);
  const pool = getDbPool();
  if (pool) {
    try {
      const res = await pool.query(
        "UPDATE customers SET password = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2 RETURNING id",
        [hash, id]
      );
      if (res.rows.length > 0) return true;
    } catch (err: any) {
      console.error("Error setting customer password in DB:", err.message);
    }
  }
  const all = getCustomCustomers();
  const idx = all.findIndex((c) => c.id === id);
  if (idx === -1) return false;
  all[idx].password = hash;
  saveCustomCustomers(all);
  return true;
}

/** Removes the password hash before a customer is sent to a browser. */
export function stripPassword<T extends { password?: string }>(customer: T): Omit<T, "password"> {
  const { password, ...rest } = customer;
  return rest;
}

export async function verifyCustomerCredentialsInDb(
  identifier: string,
  passwordAttempt: string
): Promise<{ success: boolean; customer?: Customer; error?: string }> {
  if (!identifier || !identifier.trim()) {
    return { success: false, error: "Please enter your email or mobile number." };
  }
  if (!passwordAttempt) {
    return { success: false, error: "Please enter your password." };
  }

  const customer = await getCustomerByIdentifierFromDb(identifier);
  if (!customer) {
    return {
      success: false,
      error: "No account found with this email. Please create an account first.",
    };
  }

  const check = await checkCustomerPassword(customer, passwordAttempt);
  if (!check.ok) {
    return { success: false, error: check.error };
  }

  const { password, ...safeCustomer } = customer;
  return { success: true, customer: safeCustomer as Customer };
}

export function verifyCustomerCredentials(
  identifier: string,
  passwordAttempt: string
): { success: boolean; customer?: Customer; error?: string } {
  if (!identifier || !identifier.trim()) {
    return { success: false, error: "Please enter your email or mobile number." };
  }
  if (!passwordAttempt) {
    return { success: false, error: "Please enter your password." };
  }

  const customer = getCustomerByIdentifier(identifier);
  if (!customer) {
    return {
      success: false,
      error: "No account found with this email. Please create an account first.",
    };
  }

  // Check password (hashed or legacy plain text; empty password never matches)
  if (!customer.password) {
    return { success: false, error: NO_PASSWORD_ERROR(customer) };
  }
  if (!verifyPassword(passwordAttempt, customer.password)) {
    return {
      success: false,
      error: "Incorrect password. Please check your password and try again.",
    };
  }
  if (needsRehash(customer.password)) {
    const all = getCustomCustomers();
    const idx = all.findIndex((c) => c.id === customer.id);
    if (idx >= 0) {
      all[idx].password = hashPassword(passwordAttempt);
      saveCustomCustomers(all);
    }
  }

  // Return customer without exposing password in response
  const { password, ...safeCustomer } = customer;
  return { success: true, customer: safeCustomer as Customer };
}

export function updateCustomer(
  id: string,
  updates: Partial<Customer>
): Customer | null {
  const customers = getCustomCustomers();
  const index = customers.findIndex((c) => c.id === id);
  if (index === -1) return null;

  const existing = customers[index];
  const updated: Customer = {
    ...existing,
    ...updates,
    name: updates.name?.trim() || existing.name,
    email: updates.email ? updates.email.trim().toLowerCase() : existing.email,
    phone: updates.phone !== undefined ? updates.phone.trim() : existing.phone,
    status: updates.status || existing.status,
    address: updates.address !== undefined ? updates.address.trim() : existing.address,
  };

  customers[index] = updated;
  saveCustomCustomers(customers);
  return updated;
}

export function deleteCustomer(id: string): boolean {
  const customers = getCustomCustomers();
  const filtered = customers.filter((c) => c.id !== id);
  if (filtered.length !== customers.length) {
    saveCustomCustomers(filtered);
    return true;
  }
  return false;
}

export function findOrCreateGoogleCustomer(profile: {
  email: string;
  name: string;
  picture?: string;
  sub?: string;
}): Customer {
  const customers = getCustomCustomers();
  const emailClean = (profile.email || "").trim().toLowerCase();

  const existing = customers.find((c) => c.email && c.email.toLowerCase() === emailClean);
  if (existing) {
    if ((!existing.name || existing.name === "Valued Customer") && profile.name) {
      existing.name = profile.name.trim();
    }
    if (profile.picture) {
      existing.avatar = profile.picture;
    }
    existing.provider = "google";
    saveCustomCustomers(customers);
    return existing;
  }

  const now = new Date();
  const formattedDate = fmtShortDate(now);

  const newCustomer: Customer = {
    id: `cust-g-${Date.now()}`,
    name: profile.name?.trim() || "Google User",
    email: emailClean,
    phone: "",
    password: "",
    joined: formattedDate,
    createdAt: now.getTime(),
    orders: 0,
    spent: 0,
    status: "New",
    address: "",
    avatar: profile.picture || "",
    provider: "google",
  };

  customers.unshift(newCustomer);
  saveCustomCustomers(customers);

  return newCustomer;
}

export async function findOrCreateGoogleCustomerInDb(profile: {
  email: string;
  name: string;
  picture?: string;
  sub?: string;
}): Promise<Customer> {
  const emailClean = (profile.email || "").trim().toLowerCase();
  const pool = getDbPool();
  if (pool) {
    try {
      const checkRes = await pool.query("SELECT * FROM customers WHERE LOWER(email) = $1 LIMIT 1", [emailClean]);
      if (checkRes.rows.length > 0) {
        const existing = mapDbRowToCustomer(checkRes.rows[0]);
        if (profile.picture) existing.avatar = profile.picture;
        existing.provider = "google";
        return existing;
      }

      const id = `cust-g-${Date.now()}`;
      const name = profile.name?.trim() || "Google User";
      const now = new Date();
      const joinedDate = fmtShortDate(now);
      const insertQuery = `
        INSERT INTO customers (id, name, email, phone, password, address, orders_count, total_spent, status, joined_date)
        VALUES ($1, $2, $3, '', '', '', 0, 0, 'New', $4)
        RETURNING *;
      `;
      const res = await pool.query(insertQuery, [id, name, emailClean, joinedDate]);
      const created = mapDbRowToCustomer(res.rows[0]);
      created.avatar = profile.picture || "";
      created.provider = "google";
      return created;
    } catch (err: any) {
      console.error("Error in findOrCreateGoogleCustomerInDb:", err.message);
    }
  }
  return findOrCreateGoogleCustomer(profile);
}

