import fs from "fs";
import path from "path";
import { Order } from "@/types";
import { getDbPool } from "./db";
import { fmtOrderDate } from "./time";

const DATA_FILE = path.join(process.cwd(), "src", "data", "custom-orders.json");

let trackingColumnsEnsured = false;

async function ensureTrackingColumns(pool: NonNullable<ReturnType<typeof getDbPool>>) {
  if (trackingColumnsEnsured) return;
  try {
    await pool.query(`
      ALTER TABLE orders ADD COLUMN IF NOT EXISTS tracking_id VARCHAR(120) DEFAULT NULL;
      ALTER TABLE orders ADD COLUMN IF NOT EXISTS tracking_courier VARCHAR(80) DEFAULT NULL;
      ALTER TABLE orders ADD COLUMN IF NOT EXISTS shipping_state VARCHAR(80) DEFAULT NULL;
      ALTER TABLE orders ADD COLUMN IF NOT EXISTS shipping_city VARCHAR(80) DEFAULT NULL;
      ALTER TABLE orders ADD COLUMN IF NOT EXISTS shipping_pincode VARCHAR(10) DEFAULT NULL;
    `);
    trackingColumnsEnsured = true;
  } catch (err: any) {
    console.error("Failed ensuring tracking columns on orders:", err.message);
  }
}

export function mapDbRowToOrder(o: any, items: any[] = []): Order {
  return {
    id: String(o.id),
    // always worked out from the saved time (older rows stored a UTC-formatted text)
    date: o.created_at ? fmtOrderDate(o.created_at) : String(o.order_date || ""),
    createdAt: new Date(o.created_at || Date.now()).getTime(),
    customer: {
      fullName: o.customer_name || "Guest Customer",
      email: o.customer_email || "guest@example.com",
      phone: o.customer_phone || "",
      address: o.shipping_address || "",
      ...(o.shipping_state ? { state: String(o.shipping_state) } : {}),
      ...(o.shipping_city ? { city: String(o.shipping_city) } : {}),
      ...(o.shipping_pincode ? { pincode: String(o.shipping_pincode) } : {}),
    },
    items: items.map((it) => ({
      id: String(it.product_id || it.id || `item-${Date.now()}`),
      name: it.product_name,
      weight: it.weight || undefined,
      price: Number(it.price) || 0,
      quantity: Number(it.quantity) || 1,
      image: it.image || "/images/zuhi/cat-modal-hijabs.svg",
    })),
    subtotal: Number(o.subtotal) || 0,
    deliveryCharge: Number(o.delivery_charge) || 0,
    discount: Number(o.discount) || 0,
    totalAmount: Number(o.total_amount) || 0,
    paymentMethod: o.payment_method || "Cash on Delivery",
    paymentStatus: o.payment_status || "Pending",
    status: o.order_status || "Processing",
    trackingId: o.tracking_id || undefined,
    trackingCourier: o.tracking_courier || undefined,
    notes: o.notes || undefined,
  };
}

export async function getOrdersFromDb(): Promise<Order[]> {
  const pool = getDbPool();
  if (pool) {
    try {
      const ordersRes = await pool.query("SELECT * FROM orders ORDER BY created_at DESC");
      const itemsRes = await pool.query("SELECT * FROM order_items");
      
      const itemsByOrder: Record<string, any[]> = {};
      for (const it of itemsRes.rows) {
        if (!itemsByOrder[it.order_id]) itemsByOrder[it.order_id] = [];
        itemsByOrder[it.order_id].push(it);
      }

      return ordersRes.rows.map((row) => mapDbRowToOrder(row, itemsByOrder[row.id] || []));
    } catch (err: any) {
      console.error("Error fetching orders from DB:", err.message);
    }
  }
  return getAllOrders();
}

export async function getOrderByIdFromDb(id: string): Promise<Order | null> {
  const pool = getDbPool();
  if (pool) {
    try {
      const cleanId = id.trim();
      const res = await pool.query(
        "SELECT * FROM orders WHERE id = $1 OR REPLACE(id, '#', '') = REPLACE($1, '#', '') LIMIT 1",
        [cleanId]
      );
      if (res.rows.length === 0) return null;
      const o = res.rows[0];
      const itemsRes = await pool.query("SELECT * FROM order_items WHERE order_id = $1", [o.id]);
      return mapDbRowToOrder(o, itemsRes.rows);
    } catch (err: any) {
      console.error("Error fetching order by ID from DB:", err.message);
    }
  }
  return getOrderById(id) || null;
}

export async function addOrderToDb(data: Partial<Order>): Promise<Order> {
  const pool = getDbPool();
  const nextId = `#${Date.now().toString().slice(-6)}`;
  const id = data.id || nextId;
  const now = new Date();
  const formattedDate = fmtOrderDate(now);

  if (pool) {
    try {
      // Ensure tables exist on live database
      await pool.query(`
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
      `);

      await pool.query(`
        CREATE TABLE IF NOT EXISTS order_items (
          id SERIAL PRIMARY KEY,
          order_id VARCHAR(50) NOT NULL,
          product_id VARCHAR(50) DEFAULT NULL,
          product_name VARCHAR(255) NOT NULL,
          weight VARCHAR(50) DEFAULT NULL,
          price NUMERIC(10,2) NOT NULL DEFAULT 0.00,
          quantity INT NOT NULL DEFAULT 1,
          image VARCHAR(255) DEFAULT NULL
        );
      `);
      await ensureTrackingColumns(pool);

      const orderQuery = `
        INSERT INTO orders (
          id, customer_name, customer_email, customer_phone, shipping_address,
          subtotal, delivery_charge, discount, total_amount, payment_method,
          payment_status, order_status, notes, order_date,
          shipping_state, shipping_city, shipping_pincode
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17
        )
        RETURNING *;
      `;
      const values = [
        id,
        data.customer?.fullName?.trim() || "Guest Customer",
        data.customer?.email?.trim() || "guest@example.com",
        data.customer?.phone?.trim() || "",
        data.customer?.address?.trim() || "",
        Number(data.subtotal) || 0,
        Number(data.deliveryCharge) || 0,
        Number(data.discount) || 0,
        Number(data.totalAmount) || 0,
        data.paymentMethod || "Cash on Delivery",
        data.paymentStatus || "Pending",
        data.status || "Processing",
        data.notes || null,
        data.date || formattedDate,
        data.customer?.state?.trim() || null,
        data.customer?.city?.trim() || null,
        data.customer?.pincode?.trim() || null,
      ];
      const res = await pool.query(orderQuery, values);
      const insertedOrder = res.rows[0];

      const insertedItems: any[] = [];
      if (Array.isArray(data.items) && data.items.length > 0) {
        for (const it of data.items) {
          const qty = Math.max(1, Number(it.quantity) || 1);

          // Insert item into order_items safely (stock decrement is handled centrally by decrementProductStockInDb in /api/orders)
          try {
            const itemRes = await pool.query(
              `INSERT INTO order_items (order_id, product_id, product_name, weight, price, quantity, image)
               VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
              [id, it.id || null, it.name, it.weight || null, Number(it.price) || 0, qty, it.image || null]
            );
            insertedItems.push(itemRes.rows[0]);
          } catch (itemErr: any) {
            console.error("Failed to insert into order_items:", itemErr.message);
            insertedItems.push({
              order_id: id,
              product_id: it.id || null,
              product_name: it.name,
              weight: it.weight || null,
              price: Number(it.price) || 0,
              quantity: qty,
              image: it.image || null,
            });
          }
        }
      }

      return mapDbRowToOrder(insertedOrder, insertedItems);
    } catch (err: any) {
      console.error("Error inserting order into DB:", err.message);
    }
  }
  return addOrder(data);
}

export async function updateOrderStatusInDb(
  id: string,
  status?: Order["status"],
  paymentStatus?: Order["paymentStatus"],
  tracking?: { trackingId?: string; trackingCourier?: string }
): Promise<Order | null> {
  const pool = getDbPool();
  if (pool) {
    try {
      await ensureTrackingColumns(pool);
      const updates: string[] = [];
      const values: any[] = [id];
      let idx = 2;

      if (status) {
        updates.push(`order_status = $${idx++}`);
        values.push(status);
      }
      if (paymentStatus) {
        updates.push(`payment_status = $${idx++}`);
        values.push(paymentStatus);
      }
      if (tracking && tracking.trackingId !== undefined) {
        updates.push(`tracking_id = $${idx++}`);
        values.push(tracking.trackingId.trim() || null);
      }
      if (tracking && tracking.trackingCourier !== undefined) {
        updates.push(`tracking_courier = $${idx++}`);
        values.push(tracking.trackingCourier.trim() || null);
      }
      updates.push("updated_at = CURRENT_TIMESTAMP");

      const query = `
        UPDATE orders SET ${updates.join(", ")}
        WHERE id = $1
        RETURNING *;
      `;
      const res = await pool.query(query, values);
      if (res.rows.length === 0) return null;
      const itemsRes = await pool.query("SELECT * FROM order_items WHERE order_id = $1", [id]);
      return mapDbRowToOrder(res.rows[0], itemsRes.rows);
    } catch (err: any) {
      console.error("Error updating order in DB:", err.message);
    }
  }
  return updateOrderStatus(id, status, paymentStatus, tracking);
}

export async function deleteOrderFromDb(id: string): Promise<boolean> {
  const pool = getDbPool();
  if (pool) {
    try {
      await pool.query("DELETE FROM order_items WHERE order_id = $1", [id]);
      const res = await pool.query("DELETE FROM orders WHERE id = $1 RETURNING id", [id]);
      return res.rows.length > 0;
    } catch (err: any) {
      console.error("Error deleting order from DB:", err.message);
    }
  }
  return deleteOrder(id);
}

export function getCustomOrders(): Order[] {
  try {
    if (!fs.existsSync(DATA_FILE)) {
      fs.writeFileSync(DATA_FILE, "[]", "utf-8");
      return [];
    }
    const content = fs.readFileSync(DATA_FILE, "utf-8");
    return JSON.parse(content || "[]");
  } catch (err) {
    console.error("Error reading orders DB:", err);
    return [];
  }
}

export function saveCustomOrders(orders: Order[]): void {
  try {
    const dir = path.dirname(DATA_FILE);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(DATA_FILE, JSON.stringify(orders, null, 2), "utf-8");
  } catch (err) {
    console.error("Error saving orders DB:", err);
  }
}

export function getAllOrders(): Order[] {
  const orders = getCustomOrders();
  // Sort latest first
  return orders.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
}

export function getOrderById(id: string): Order | undefined {
  const orders = getCustomOrders();
  const cleanId = id.trim().toLowerCase();
  return orders.find(
    (o) =>
      o.id.toLowerCase() === cleanId ||
      o.id.replace("#", "").toLowerCase() === cleanId.replace("#", "")
  );
}

function generateNextOrderId(orders: Order[]): string {
  let maxNum = 1000;
  for (const o of orders) {
    const numPart = parseInt(o.id.replace(/\D/g, ""), 10);
    if (!isNaN(numPart) && numPart > maxNum) {
      maxNum = numPart;
    }
  }
  return `#${maxNum + 1}`;
}

export function addOrder(data: Partial<Order>): Order {
  const orders = getCustomOrders();
  const nextId = generateNextOrderId(orders);
  const now = new Date();

  // Format date like "Oct 14, 2026, 12:35 PM"
  const formattedDate = fmtOrderDate(now);

  const newOrder: Order = {
    id: data.id || nextId,
    date: data.date || formattedDate,
    createdAt: data.createdAt || now.getTime(),
    customer: {
      fullName: data.customer?.fullName?.trim() || "Guest Customer",
      email: data.customer?.email?.trim() || "guest@example.com",
      phone: data.customer?.phone?.trim() || "",
      address: data.customer?.address?.trim() || "",
      ...(data.customer?.state ? { state: data.customer.state } : {}),
      ...(data.customer?.city ? { city: data.customer.city } : {}),
      ...(data.customer?.pincode ? { pincode: data.customer.pincode } : {}),
    },
    items: data.items || [],
    subtotal: Number(data.subtotal) || 0,
    deliveryCharge: Number(data.deliveryCharge) || 0,
    discount: Number(data.discount) || 0,
    totalAmount: Number(data.totalAmount) || 0,
    paymentMethod: data.paymentMethod || "Cash on Delivery",
    paymentStatus: data.paymentStatus || "Pending",
    status: data.status || "Processing",
    notes: data.notes?.trim() || "",
  };

  orders.unshift(newOrder);
  saveCustomOrders(orders);
  return newOrder;
}

export function updateOrderStatus(
  id: string,
  status?: Order["status"],
  paymentStatus?: Order["paymentStatus"],
  tracking?: { trackingId?: string; trackingCourier?: string }
): Order | null {
  const orders = getCustomOrders();
  const index = orders.findIndex(
    (o) =>
      o.id === id ||
      o.id.replace("#", "") === id.replace("#", "")
  );

  if (index === -1) return null;

  if (status) {
    orders[index].status = status;
  }
  if (paymentStatus) {
    orders[index].paymentStatus = paymentStatus;
  }
  if (tracking && tracking.trackingId !== undefined) {
    orders[index].trackingId = tracking.trackingId.trim() || undefined;
  }
  if (tracking && tracking.trackingCourier !== undefined) {
    orders[index].trackingCourier = tracking.trackingCourier.trim() || undefined;
  }
  saveCustomOrders(orders);
  return orders[index];
}

export function deleteOrder(id: string): boolean {
  const orders = getCustomOrders();
  const filtered = orders.filter(
    (o) =>
      o.id !== id &&
      o.id.replace("#", "") !== id.replace("#", "")
  );

  if (filtered.length !== orders.length) {
    saveCustomOrders(filtered);
    return true;
  }
  return false;
}

/**
 * Returns a dictionary mapping productId / slug / lowercased productName
 * to the total count of purchased items from completed/processing orders.
 */
/** Units sold per product in the last `days` days (default 7), cancelled orders excluded. */
export async function getProductSalesCountMap(days = 7): Promise<Record<string, number>> {
  const map: Record<string, number> = {};
  const pool = getDbPool();
  const sinceMs = Date.now() - days * 24 * 60 * 60 * 1000;

  if (pool) {
    try {
      const res = await pool.query(
        `
        SELECT
          COALESCE(oi.product_id, '') AS pid,
          LOWER(TRIM(oi.product_name)) AS pname,
          SUM(oi.quantity) AS total_sold
        FROM order_items oi
        JOIN orders o ON o.id = oi.order_id
        WHERE o.created_at >= to_timestamp($1 / 1000.0)
          AND o.order_status <> 'Cancelled'
        GROUP BY oi.product_id, LOWER(TRIM(oi.product_name))
      `,
        [sinceMs]
      );
      for (const row of res.rows) {
        const qty = Number(row.total_sold) || 0;
        if (row.pid) {
          map[row.pid] = (map[row.pid] || 0) + qty;
        }
        if (row.pname) {
          map[row.pname] = (map[row.pname] || 0) + qty;
        }
      }
      return map;
    } catch (err: any) {
      console.warn("Could not query order_items for sales count map:", err.message);
    }
  }

  // Fallback to JSON orders file
  try {
    const orders = getAllOrders();
    for (const order of orders) {
      if (order.status === "Cancelled" || (order.createdAt || 0) < sinceMs) continue;
      if (Array.isArray(order.items)) {
        for (const item of order.items) {
          const qty = Number(item.quantity) || 1;
          if (item.id) {
            map[item.id] = (map[item.id] || 0) + qty;
          }
          if (item.name) {
            const cleanName = item.name.toLowerCase().trim();
            map[cleanName] = (map[cleanName] || 0) + qty;
          }
        }
      }
    }
  } catch (err: any) {
    console.warn("Could not read custom-orders.json for sales count map:", err.message);
  }

  return map;
}
