import { NextRequest, NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { getAdminSession } from "@/lib/session";
import { requireAdmin } from "@/lib/admin-guard";

export const dynamic = "force-dynamic";

/**
 * GET /api/test-db — admin-only database health check (middleware also blocks non-admins).
 * Read-only: it never alters tables and never returns credentials or their length.
 * Schema changes belong in db/schema.sql (run `npm run db:setup`).
 */
export async function GET(req: NextRequest) {
  const denied = await requireAdmin(req, "settings");
  if (denied) return denied;
  if (!getAdminSession(req)) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }
  const pool = getDbPool();
  if (!pool) {
    return NextResponse.json({
      success: false,
      mode: "json-files",
      error: "No database configured (DATABASE_URL / DB_PASSWORD not set). The store is using local JSON files.",
    });
  }
  try {
    const info = await pool.query("SELECT current_database() AS database, NOW() AS server_time");
    const tables = await pool.query(
      `SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name`
    );
    const names = tables.rows.map((r: any) => r.table_name as string);
    const required = ["products", "categories", "orders", "order_items", "coupons", "coupon_redemptions", "lk_kv"];
    return NextResponse.json({
      success: true,
      mode: "postgres",
      dbInfo: info.rows[0],
      tables: names,
      missingTables: required.filter((t) => !names.includes(t)),
    });
  } catch (err: any) {
    console.error("test-db:", err);
    return NextResponse.json({ success: false, mode: "postgres", error: "Could not connect to the database.", code: err?.code });
  }
}
