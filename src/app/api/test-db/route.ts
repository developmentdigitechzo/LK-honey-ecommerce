import { NextRequest, NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { Pool } from "pg";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  // Admin-only diagnostic. Connection settings come from the environment only
  // (the URL can no longer redirect the DB password to another host).
  const host = process.env.DB_HOST || "127.0.0.1";
  const port = parseInt(process.env.DB_PORT || "5432", 10);
  const database = process.env.DB_NAME || "zuhihijabs_db";
  const user = process.env.DB_USER || "zuhihijabs";
  const rawPassword = process.env.DB_PASSWORD || "";
  const cleanPassword = rawPassword.trim().replace(/^["']|["']$/g, "");
  const sslParam = searchParams.get("ssl");
  const useSsl = sslParam === "true" || process.env.DB_SSL === "true" || process.env.DB_SSL === "require";

  // If specific query params given, test that specific pool
  if (searchParams.has("user") || searchParams.has("host") || searchParams.has("ssl")) {
    const testPool = new Pool({
      host: host.toLowerCase() === "localhost" ? "127.0.0.1" : host,
      port,
      database,
      user,
      password: cleanPassword,
      ssl: useSsl ? { rejectUnauthorized: false } : undefined,
      connectionTimeoutMillis: 4000,
    });
    try {
      const client = await testPool.connect();
      const res = await client.query("SELECT current_user, current_database(), NOW() as server_time;");
      client.release();
      await testPool.end();
      return NextResponse.json({
        success: true,
        message: "Connected with custom params!",
        dbInfo: res.rows[0],
        tested: { host, port, database, user, ssl: useSsl },
      });
    } catch (err: any) {
      await testPool.end().catch(() => {});
      return NextResponse.json({
        success: false,
        error: err.message,
        code: err.code,
        tested: { host, port, database, user, ssl: useSsl },
      });
    }
  }

  // Otherwise, test default getDbPool()
  const pool = getDbPool();
  if (!pool) {
    return NextResponse.json({
      success: false,
      error: "Pool is null. DB_PASSWORD or DATABASE_URL not set in environment.",
      envDetails: { host, port, database, user, hasPassword: !!cleanPassword, passwordLength: cleanPassword.length },
    });
  }

  try {
    const client = await pool.connect();
    const result = await client.query("SELECT current_user, current_database(), NOW() as server_time;");
    const countResult = await client.query("SELECT COUNT(*) FROM products;");

    let alterResult = "not attempted";
    try {
      await client.query("ALTER TABLE products ADD COLUMN IF NOT EXISTS images JSONB DEFAULT '[]'::jsonb;");
      await client.query("ALTER TABLE products ADD COLUMN IF NOT EXISTS meta_title VARCHAR(255) DEFAULT NULL;");
      await client.query("ALTER TABLE products ADD COLUMN IF NOT EXISTS meta_description TEXT DEFAULT NULL;");
      alterResult = "success";
    } catch (alterErr: any) {
      alterResult = alterErr.message;
    }

    const columnsResult = await client.query(`
      SELECT column_name, data_type 
      FROM information_schema.columns 
      WHERE table_name = 'products' 
      ORDER BY ordinal_position;
    `);

    let testOrderResult: any = "not run";
    try {
      const testOrderRes = await client.query(
        `SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'orders'`
      );
      const testOrderItemsRes = await client.query(
        `SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'order_items'`
      );
      testOrderResult = {
        ordersColumns: testOrderRes.rows,
        orderItemsColumns: testOrderItemsRes.rows,
      };
    } catch (e: any) {
      testOrderResult = { error: e.message };
    }

    client.release();

    return NextResponse.json({
      success: true,
      message: "PostgreSQL connected successfully!",
      dbInfo: result.rows[0],
      productsCount: countResult.rows[0].count,
      alterResult,
      testOrderResult,
      columns: columnsResult.rows.map((r: any) => r.column_name),
      envDetails: { host, port, database, user, ssl: useSsl },
    });
  } catch (err: any) {
    // If primary pool failed, test diagnostic candidates automatically to guide user
    const candidates = [
      { label: "127.0.0.1 with current user (No SSL)", h: "127.0.0.1", u: user, s: false },
      { label: "127.0.0.1 with current user (With SSL)", h: "127.0.0.1", u: user, s: true },
      { label: "127.0.0.1 with 'zuhihijabs' (No SSL)", h: "127.0.0.1", u: "zuhihijabs", s: false },
      { label: "127.0.0.1 with 'zuhihijabs' (With SSL)", h: "127.0.0.1", u: "zuhihijabs", s: true },
    ];

    const candidateResults = [];
    for (const cand of candidates) {
      const p = new Pool({
        host: cand.h,
        port,
        database,
        user: cand.u,
        password: cleanPassword,
        ssl: cand.s ? { rejectUnauthorized: false } : undefined,
        connectionTimeoutMillis: 3000,
      });
      try {
        const c = await p.connect();
        const r = await c.query("SELECT current_user, current_database();");
        c.release();
        await p.end();
        candidateResults.push({ label: cand.label, success: true, info: r.rows[0] });
      } catch (e: any) {
        await p.end().catch(() => {});
        candidateResults.push({ label: cand.label, success: false, error: e.message, code: e.code });
      }
    }

    return NextResponse.json({
      success: false,
      primaryError: err.message,
      primaryCode: err.code,
      envDetails: { host, port, database, user, passwordLength: cleanPassword.length },
      diagnostics: candidateResults,
    });
  }
}
