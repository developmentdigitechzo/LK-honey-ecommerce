import { NextRequest, NextResponse } from "next/server";
import { BRAND } from "@/config/brand";
import { rateLimit } from "@/lib/rate-limit";
import { suppressEmail, verifyUnsubscribe } from "@/lib/notify-email-consent";

export const dynamic = "force-dynamic";

/**
 * Email unsubscribe, no login. The link in every email carries a signed token for that address.
 *   GET  → a page with one button (so mail scanners that open links cannot unsubscribe anyone)
 *   POST → unsubscribes (the button, and mail apps' one-click "List-Unsubscribe=One-Click" request)
 */
const page = (title: string, body: string, status = 200) =>
  new NextResponse(
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${title}</title></head>` +
      `<body style="font-family:system-ui,sans-serif;max-width:480px;margin:12vh auto;padding:0 20px;line-height:1.5;color:#2b2112"><h1 style="font-size:20px">${title}</h1>${body}</body></html>`,
    { status, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } }
  );

const params = (req: NextRequest) => ({ e: req.nextUrl.searchParams.get("e") || "", t: req.nextUrl.searchParams.get("t") || "" });

export async function GET(req: NextRequest) {
  const { e, t } = params(req);
  const email = verifyUnsubscribe(e, t);
  if (!email) return page("This link is not valid", "<p>The unsubscribe link is incomplete or has been changed. Reply STOP on WhatsApp, or contact us and we will remove you.</p>", 400);
  const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
  return page(
    "Unsubscribe from emails",
    `<p>Stop promotional emails from ${esc(BRAND.name)} to <strong>${esc(email)}</strong>?</p>` +
      `<form method="post" action="/api/unsubscribe?e=${encodeURIComponent(e)}&amp;t=${encodeURIComponent(t)}"><button type="submit" style="font-size:16px;padding:12px 20px;border-radius:8px;border:0;background:#2b2112;color:#fff">Unsubscribe</button></form>` +
      `<p style="font-size:13px;color:#6b5a45">Order updates for orders you place can still be emailed.</p>`
  );
}

export async function POST(req: NextRequest) {
  const limited = rateLimit(req, "unsubscribe", 30, 60 * 60_000);
  if (limited) return limited;
  const { e, t } = params(req);
  const email = verifyUnsubscribe(e, t);
  if (!email) return page("This link is not valid", "<p>The unsubscribe link is incomplete or has been changed.</p>", 400);
  await suppressEmail(email);
  return page("You are unsubscribed", `<p>You will not get promotional emails from ${BRAND.name} any more.</p>`);
}
