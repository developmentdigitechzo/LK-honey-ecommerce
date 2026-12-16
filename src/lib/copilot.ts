/**
 * AI Sales Copilot — turns store data into a short list of revenue opportunities.
 * Numbers are computed here (transparent rules). An LLM, if configured, only rewrites the
 * aggregated numbers into a 3-line brief — it never sees names, phones or addresses.
 */
import { getOrdersFromDb } from "./orders-store";
import { getProductsFromDb } from "./products-store";
import { listContacts } from "./contacts";
import { kvList } from "./kv-store";
import { toneStats } from "./engagement";
import { getOccasions } from "./occasions";
import { listBroadcasts } from "./broadcasts";

export interface Opportunity {
  id: string;
  impact: "high" | "medium" | "low";
  title: string;
  detail: string;
  action?: { label: string; href: string };
  done?: boolean;
}

const DAY = 86_400_000;
const inr = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;
const last10 = (p: string) => String(p || "").replace(/\D/g, "").slice(-10);

export async function buildCopilot() {
  const now = Date.now();
  const [orders, products, contacts, queue, wishlists, tones, occasions, broadcasts] = await Promise.all([
    getOrdersFromDb().catch(() => [] as any[]),
    getProductsFromDb("published").catch(() => [] as any[]),
    listContacts(),
    kvList<any>("wa_queue"),
    kvList<any>("wishlists"),
    toneStats(),
    getOccasions(),
    listBroadcasts(),
  ]);
  const live = (orders as any[]).filter((o) => o.status !== "Cancelled");
  const at = (o: any) => new Date(o.createdAt || o.date || 0).getTime();
  const inWin = (from: number, to: number) => live.filter((o) => at(o) >= now - from * DAY && at(o) < now - to * DAY);
  const sum = (os: any[]) => os.reduce((s, o) => s + (Number(o.totalAmount) || 0), 0);
  const w1 = inWin(7, 0), w0 = inWin(14, 7);
  const rev = sum(w1), revPrev = sum(w0);

  // repeat rate (all time, by phone)
  const byPhone: Record<string, number> = {};
  for (const o of live) {
    const k = last10(o.customer?.phone);
    if (k) byPhone[k] = (byPhone[k] || 0) + 1;
  }
  const buyers = Object.keys(byPhone).length;
  const repeaters = Object.values(byPhone).filter((n) => n >= 2).length;

  // product movement (30 days)
  const sold30: Record<string, number> = {};
  for (const o of inWin(30, 0)) for (const i of o.items || []) sold30[i.id] = (sold30[i.id] || 0) + (Number(i.quantity) || 1);
  const top = (products as any[])
    .map((p) => ({ name: p.name, slug: p.slug, qty: sold30[p.id] || 0, stock: p.stock }))
    .sort((a, b) => b.qty - a.qty);
  const lowBest = top.filter((p) => p.qty >= 2 && typeof p.stock === "number" && p.stock <= 5);
  const slow = top.filter((p) => p.qty === 0 && (p.stock ?? 1) > 0);

  // wishlist demand
  const wishCount: Record<string, number> = {};
  for (const w of wishlists) for (const s of w.slugs || []) wishCount[s] = (wishCount[s] || 0) + 1;
  const topWish = Object.entries(wishCount).sort((a, b) => b[1] - a[1]).slice(0, 3)
    .map(([slug, n]) => ({ slug, n, name: (products as any[]).find((p) => p.slug === slug)?.name || slug }));

  // audience
  const subscribed = contacts.filter((c) => c.optIn && !c.optedOut);
  const atRisk = subscribed.filter((c) => (c.orderCount || 0) >= 1 && c.lastOrderAt && now - new Date(c.lastOrderAt).getTime() > 45 * DAY && now - new Date(c.lastOrderAt).getTime() < 150 * DAY);
  const never = subscribed.filter((c) => !(c.orderCount || 0));
  const vip = subscribed.filter((c) => (c.totalSpent || 0) >= 3000);

  // automations working for you (last 7 days)
  const recent = queue.filter((q) => now - new Date(q.createdAt).getTime() < 7 * DAY);
  const count = (t: string, st?: string) => recent.filter((q) => q.trigger === t && (!st || q.status === st)).length;

  // next occasion
  const todayIst = new Date(now + 330 * 60_000).toISOString().slice(0, 10);
  const next = occasions.filter((o) => (o.endDate || o.date) >= todayIst).sort((a, b) => a.date.localeCompare(b.date))[0];
  const daysToNext = next ? Math.round((new Date(`${next.date}T00:00:00Z`).getTime() - new Date(`${todayIst}T00:00:00Z`).getTime()) / DAY) : null;
  const nextScheduled = next ? broadcasts.filter((b) => (b.source || "").startsWith(`occasion:${next.key}`) && b.status === "scheduled").length : 0;

  const ops: Opportunity[] = [];
  if (atRisk.length) ops.push({ id: "winback", impact: "high", title: `${atRisk.length} past buyers have gone quiet`, detail: "Bought once, nothing in 45–150 days. A personal offer now usually brings 1 in 10 back.", action: { label: "Send a win-back", href: "/admin/whatsapp?tab=broadcasts&segment=at_risk&name=Win-back%20%E2%80%93%20we%20miss%20you&coupon=MODEST10" } });
  if (next && daysToNext !== null && daysToNext <= 45) ops.push({ id: "occasion", impact: "high", title: `${next.name} in ${daysToNext} days`, detail: nextScheduled ? `${nextScheduled} automatic campaign(s) already scheduled.` : `Automatic campaigns go out ${next.leadDays.join(" and ")} days before. Check stock of satins, chiffons and gift hampers now.`, action: { label: "Review calendar", href: "/admin/copilot#occasions" }, done: nextScheduled > 0 });
  if (lowBest.length) ops.push({ id: "restock", impact: "high", title: `Restock ${lowBest.slice(0, 2).map((p) => p.name).join(" & ")}`, detail: `Selling fast with only ${lowBest.map((p) => p.stock).join(" / ")} left. Running out loses repeat buyers.`, action: { label: "Open products", href: "/admin/products" } });
  if (topWish.length) ops.push({ id: "wish", impact: "medium", title: `${topWish[0].n} customers wishlisted ${topWish[0].name}`, detail: "A small price drop sends them an automatic WhatsApp alert.", action: { label: "Edit price", href: "/admin/products" } });
  if (vip.length >= 5) ops.push({ id: "vip", impact: "medium", title: `${vip.length} VIP customers (₹3,000+ spent)`, detail: "Give them first look at new arrivals — VIPs reorder 3× more often.", action: { label: "Message VIPs", href: "/admin/whatsapp?tab=broadcasts&segment=vip&name=VIP%20early%20access" } });
  if (never.length) ops.push({ id: "never", impact: "medium", title: `${never.length} subscribers have never ordered`, detail: `The welcome series is ${count("customer_registered") ? "running" : "ready"} for new sign-ups; nudge the older ones with a first-order code.`, action: { label: "Send first-order offer", href: "/admin/whatsapp?tab=broadcasts&segment=never_ordered&name=First%20order%20offer&coupon=ZUHI50" } });
  if (slow.length >= 3) ops.push({ id: "slow", impact: "low", title: `${slow.length} products had no sales in 30 days`, detail: `e.g. ${slow.slice(0, 3).map((p) => p.name).join(", ")}. Feature them in a bundle or the announcement bar.`, action: { label: "Edit announcement bar", href: "/admin/popups" } });
  if (tones.total >= 10) {
    const dom = (["warm", "cool", "neutral"] as const).map((k) => [k, tones[k]] as const).sort((a, b) => b[1] - a[1])[0];
    ops.push({ id: "tones", impact: "low", title: `${Math.round((dom[1] / tones.total) * 100)}% of Shade Mirror users have a ${dom[0]} undertone`, detail: dom[0] === "warm" ? "Stock more champagne, ivory, sage and cocoa shades." : dom[0] === "cool" ? "Stock more berry, mauve, plum and blush shades." : "Keep a balance of pastels and deep jewel tones." });
  }

  const order = { high: 0, medium: 1, low: 2 };
  ops.sort((a, b) => order[a.impact] - order[b.impact]);

  return {
    kpis: {
      revenue7: rev,
      revenuePrev7: revPrev,
      orders7: w1.length,
      aov7: w1.length ? rev / w1.length : 0,
      repeatRate: buyers ? repeaters / buyers : 0,
      subscribers: subscribed.length,
    },
    automations: {
      cartReminders: count("cart_abandoned"),
      browseNudges: count("browse_abandoned"),
      welcome: count("customer_registered"),
      wishlistAlerts: count("price_drop") + count("low_stock") + count("back_in_stock"),
      newArrivals: count("new_arrival"),
    },
    tones,
    topSellers: top.filter((p) => p.qty > 0).slice(0, 5),
    next: next ? { name: next.name, date: next.date, daysLeft: daysToNext, scheduled: nextScheduled } : null,
    opportunities: ops,
  };
}

let briefCache: { at: number; key: string; text: string; by: string } | null = null;

/** 3-line weekly brief. LLM if configured (aggregates only), else rule-based. Cached 30 minutes. */
export async function copilotBrief(data: Awaited<ReturnType<typeof buildCopilot>>): Promise<{ text: string; by: string }> {
  const k = data.kpis;
  const change = k.revenuePrev7 ? Math.round(((k.revenue7 - k.revenuePrev7) / k.revenuePrev7) * 100) : null;
  const facts = [
    `Revenue last 7 days ${inr(k.revenue7)}${change !== null ? ` (${change >= 0 ? "+" : ""}${change}% vs previous week)` : ""}, ${k.orders7} orders, average order ${inr(k.aov7)}.`,
    `Repeat-customer rate ${Math.round(k.repeatRate * 100)}%. WhatsApp subscribers ${k.subscribers}.`,
    ...data.opportunities.slice(0, 3).map((o) => `${o.title}: ${o.detail}`),
  ];
  const fallback = facts.slice(0, 3).join(" ");
  const cacheKey = JSON.stringify(facts);
  if (briefCache && briefCache.key === cacheKey && Date.now() - briefCache.at < 30 * 60_000) return { text: briefCache.text, by: briefCache.by };
  const prompt = `You are the sales copilot for Zuhi Hijabs, a premium hijab boutique in Coimbatore whose goal is repeat purchases. Using ONLY these facts, write 3 short bullet points (each under 22 words): what happened, the single most valuable action this week, and one quick win. Plain English, no emojis, no invented numbers.\n\nFacts:\n- ${facts.join("\n- ")}`;
  let text = "", by = "rules";
  try {
    if (process.env.OPENAI_API_KEY?.trim()) {
      const { openaiGenerate } = await import("./openai");
      text = (await openaiGenerate(prompt, { maxTokens: 220 })).trim();
      by = "openai";
    } else if (process.env.ANTHROPIC_API_KEY) {
      const r = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "content-type": "application/json", "x-api-key": process.env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01" },
        body: JSON.stringify({ model: process.env.CHAT_MODEL || "claude-haiku-5-5", max_tokens: 220, messages: [{ role: "user", content: prompt }] }),
        signal: AbortSignal.timeout(10000),
      });
      text = (await r.json())?.content?.[0]?.text?.trim() || "";
      by = "claude";
    } else if (process.env.GEMINI_API_KEY) {
      const { geminiGenerate } = await import("./gemini");
      text = (await geminiGenerate(prompt, { maxTokens: 220 })).trim();
      by = "gemini";
    }
  } catch {}
  if (!text) {
    text = fallback;
    by = "rules";
  }
  briefCache = { at: Date.now(), key: cacheKey, text, by };
  return { text, by };
}
