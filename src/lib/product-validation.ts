import { MAX_MONEY, parseMoney } from "./validation";

/**
 * Server-side checks for the admin product form (create and update). Pure, so they are unit-tested directly.
 * Each function returns a user-facing message, or null when the input is fine.
 */

const blank = (v: unknown) => v === undefined || v === null || v === "";

/** Stock: empty / null / "unlimited" = not tracked; otherwise a whole number from 0 to MAX_STOCK. */
export const MAX_STOCK = 1_000_000;
export function stockProblem(v: unknown): string | null {
  if (blank(v)) return null;
  if (typeof v === "string" && v.trim().toLowerCase() === "unlimited") return null;
  const msg = "Stock must be a whole number from 0 (or empty / \"unlimited\" if you don't track stock).";
  if (typeof v === "string" && !/^\s*\d+\s*$/.test(v)) return msg;
  if (typeof v !== "number" && typeof v !== "string") return msg;
  const n = Number(v);
  return Number.isInteger(n) && n >= 0 && n <= MAX_STOCK ? null : msg;
}

function moneyProblem(v: unknown, label: string): string | null {
  if (blank(v)) return null;
  return parseMoney(v) === null ? `${label} must be a number from 0 to ${MAX_MONEY.toLocaleString("en-IN")} (leave the price empty for enquiry-only).` : null;
}

/** Price, MRP, stock and SKU rules for a product body. `otherSkus` = SKUs already used by OTHER products. */
export function productInputProblem(body: any, otherSkus: Iterable<string> = []): string | null {
  const price = moneyProblem(body?.price, "Price") || moneyProblem(body?.mrp, "MRP") || moneyProblem(body?.originalPrice, "MRP");
  if (price) return price;
  if (parseMoney(body?.mrp) !== null && parseMoney(body?.price) !== null && Number(body.mrp) > 0 && Number(body.price) > 0 && Number(body.mrp) < Number(body.price)) {
    return "MRP cannot be lower than the selling price.";
  }
  const stock = stockProblem(body?.stock);
  if (stock) return stock;

  if (body?.variants !== undefined && body.variants !== null) {
    if (!Array.isArray(body.variants)) return "Packs must be a list.";
    const taken = new Set(Array.from(otherSkus, (s) => String(s).trim().toLowerCase()).filter(Boolean));
    const mine = new Set<string>();
    for (const v of body.variants) {
      const p = moneyProblem(v?.price, "Each pack price") || moneyProblem(v?.mrp, "Each pack MRP");
      if (p) return p;
      if (Number(v?.mrp) > 0 && Number(v?.price) > 0 && Number(v.mrp) < Number(v.price)) return `Pack ${v?.size || ""}: MRP cannot be lower than the selling price.`.replace("  ", " ");
      const s = stockProblem(v?.stock);
      if (s) return s;
      const sku = typeof v?.sku === "string" ? v.sku.trim().toLowerCase() : "";
      if (sku) {
        if (mine.has(sku)) return `SKU "${v.sku.trim()}" is used on two packs. Each pack needs its own SKU.`;
        if (taken.has(sku)) return `SKU "${v.sku.trim()}" is already used by another product.`;
        mine.add(sku);
      }
    }
  }
  return null;
}
