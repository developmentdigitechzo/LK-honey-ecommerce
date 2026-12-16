import { NextRequest, NextResponse } from "next/server";
import { logAudit } from "@/lib/audit";
import { requireAdmin } from "@/lib/admin-guard";
import { listContacts } from "@/lib/contacts";
import { listQueue, listRules, normalizeRule, runQueue, saveRule, TRIGGERS, updateQueueItem, workerStatus, type QueueItem } from "@/lib/automations";
import { DEFAULT_EMAIL_TEMPLATES, DEFAULT_TEMPLATES, listAllTemplates, saveTemplate, templateId, type WaTemplate } from "@/lib/wa-templates";
import { MAIN_VARIABLES, VARIABLES } from "@/lib/notify-template-core";
import { emailLive, previewFor, waMeLink, whatsappLive } from "@/lib/notify-send";
import { flowStats, CONVERSION_DAYS } from "@/lib/notify-stats";
import { getAllCouponsFromDb } from "@/lib/coupons-store";
import { getProductsFromDb } from "@/lib/products-store";
import { isDigitechzo, isDryRun, publicSiteUrl } from "@/lib/whatsapp";
import { DEFAULT_REFILL } from "@/lib/retention-refill";

export const dynamic = "force-dynamic";

const ok = (data: any = {}) => NextResponse.json({ success: true, ...data });
const fail = (error: string, status = 400) => NextResponse.json({ success: false, error }, { status });

const QUEUE_OPS = ["cancel", "retry", "send_now", "mark_sent"] as const;

/** Queue item as the admin screen needs it: the message text and a wa.me link, ready to send by hand. */
async function queueView(items: QueueItem[], names: Map<string, string>) {
  const cache = new Map<string, WaTemplate | null>();
  const out = [];
  for (const q of items) {
    const msg = await previewFor(q, cache);
    out.push({
      id: q.id,
      ruleId: q.ruleId,
      ruleName: q.ruleName,
      channel: q.channel === "email" ? "email" : "whatsapp",
      phone: q.phone,
      customer: names.get(q.phone) || q.vars?.name || "",
      status: q.status === "sending" ? "pending" : q.status,
      reason: q.reason,
      dueAt: q.dueAt,
      createdAt: q.createdAt,
      sentAt: q.sentAt,
      attempts: q.attempts,
      manualSentAt: q.manualSentAt,
      subject: msg?.subject,
      text: msg?.text || "",
      waLink: q.channel !== "email" && msg ? waMeLink(q.phone, msg.text) : undefined,
    });
  }
  return out;
}

export async function GET(req: NextRequest) {
  const denied = await requireAdmin(req, "marketing");
  if (denied) return denied;
  const sp = req.nextUrl.searchParams;
  const view = sp.get("view") || "overview";
  try {
    if (view === "queue") {
      const status = sp.get("status") || "";
      const flow = sp.get("flow") || "";
      const channel = sp.get("channel") || "";
      const search = (sp.get("q") || "").replace(/\D/g, "");
      const limit = Math.min(300, Math.max(1, Number(sp.get("limit")) || 100));
      let items = (await listQueue()).filter((q) => !q.broadcastId);
      const total = items.length;
      if (status) items = items.filter((q) => (status === "pending" ? q.status === "pending" || q.status === "sending" : q.status === status));
      if (flow) items = items.filter((q) => q.ruleId === flow);
      if (channel) items = items.filter((q) => (q.channel === "email" ? "email" : "whatsapp") === channel);
      if (search) items = items.filter((q) => q.phone.includes(search));
      const counts: Record<string, number> = {};
      for (const q of (await listQueue()).filter((x) => !x.broadcastId)) {
        const k = q.status === "sending" ? "pending" : q.status;
        counts[k] = (counts[k] || 0) + 1;
      }
      const names = new Map((await listContacts()).map((c) => [c.phone, c.name || ""]));
      return ok({ queue: await queueView(items.slice(0, limit), names), total, matched: items.length, counts });
    }

    if (view === "results") {
      const [rules, stats] = await Promise.all([listRules(), flowStats()]);
      return ok({ flows: rules.map((r) => ({ id: r.id, name: r.name, kind: r.kind, enabled: r.enabled, group: r.group })), stats, conversionDays: CONVERSION_DAYS });
    }

    const [rules, templates, stats, worker, coupons, products] = await Promise.all([
      listRules(),
      listAllTemplates(),
      flowStats(),
      workerStatus(),
      getAllCouponsFromDb().catch(() => []),
      getProductsFromDb().catch(() => []),
    ]);
    const now = Date.now();
    const usable = coupons.filter((c) => c.status === "Active" && !(c.expiresAt && new Date(c.expiresAt).getTime() < now) && !(c.startsAt && new Date(c.startsAt).getTime() > now) && !(c.usageLimit && (c.usedCount || 0) >= c.usageLimit));
    const wa = whatsappLive();
    const mail = await emailLive();
    return ok({
      status: {
        whatsappLive: wa,
        whatsappProvider: isDigitechzo() ? "gateway" : "meta",
        dryRun: isDryRun(),
        emailLive: mail,
        simulation: !wa || !mail,
        cronSecret: !!process.env.CRON_SECRET,
        worker,
        siteUrl: publicSiteUrl(),
      },
      flows: rules,
      stats,
      templates: templates.map((t) => ({ ...t, channel: t.channel === "email" ? "email" : "whatsapp" })),
      triggers: TRIGGERS,
      variables: VARIABLES,
      mainVariables: MAIN_VARIABLES,
      coupons: usable.map((c) => ({ code: c.code, label: c.discountType === "percentage" ? `${c.discountValue}% off` : `₹${c.discountValue} off` })),
      packs: products
        .filter((p) => p.status !== "Draft")
        .flatMap((p) => (p.variants?.length ? p.variants.map((v) => ({ productId: p.id, product: p.name, size: v.size })) : [{ productId: p.id, product: p.name, size: p.weight }]))
        .filter((x) => x.size),
      refillDefaults: DEFAULT_REFILL,
    });
  } catch (e: any) {
    return fail(e.message || "Could not load automations", 500);
  }
}

export async function POST(req: NextRequest) {
  const denied = await requireAdmin(req, "marketing");
  if (denied) return denied;
  let b: any;
  try {
    b = await req.json();
  } catch {
    return fail("Invalid request");
  }
  try {
    switch (b.action) {
      case "toggle_flow": {
        const r = await saveRule({ id: String(b.id || ""), enabled: !!b.enabled });
        await logAudit(req, b.enabled ? "Turned automation on" : "Turned automation off", r.name);
        return ok({ flow: normalizeRule(r) });
      }
      case "save_flow": {
        const f = b.flow || {};
        if (!f.id) return fail("Missing flow id");
        const r = await saveRule({
          id: String(f.id),
          name: f.name,
          description: f.description,
          delayMinutes: f.delayMinutes,
          channels: f.channels,
          templateKey: f.templateKey,
          language: f.language,
          coupon: f.coupon,
          stopIfOrderedSince: f.stopIfOrderedSince,
          quietHours: f.quietHours,
          capMax: f.capMax,
          capDays: f.capDays,
          minCartValue: f.minCartValue,
          refill: f.refill,
          enabled: f.enabled,
        });
        await logAudit(req, "Saved automation", `${r.name} (${r.enabled ? "on" : "off"})`);
        return ok({ flow: normalizeRule(r) });
      }
      case "save_template": {
        const t = await saveTemplate(b.template || {});
        await logAudit(req, "Saved message template", `${t.key} · ${t.channel === "email" ? "email" : "WhatsApp"} · ${t.language}`);
        return ok({ template: t });
      }
      case "reset_template": {
        const seed = [...DEFAULT_TEMPLATES, ...DEFAULT_EMAIL_TEMPLATES].find((d) => templateId(d.key, d.language, d.channel || "whatsapp") === String(b.id));
        if (!seed) return fail("There is no built-in version of this message to go back to.");
        const t = await saveTemplate({ ...seed, metaName: undefined });
        await logAudit(req, "Reset message template", t.id);
        return ok({ template: t });
      }
      case "queue": {
        if (!QUEUE_OPS.includes(b.op)) return fail("Unknown action");
        const q = await updateQueueItem(String(b.id), b.op);
        if (!q) return fail("Message not found", 404);
        await logAudit(req, `Queue: ${b.op}`, `${q.ruleName} → +${q.phone}`);
        const names = new Map((await listContacts()).map((c) => [c.phone, c.name || ""]));
        return ok({ item: (await queueView([q], names))[0] });
      }
      case "run_now": {
        const r = await runQueue();
        await logAudit(req, "Ran automation worker manually", JSON.stringify(r));
        return ok({ result: r });
      }
      default:
        return fail("Unknown action");
    }
  } catch (e: any) {
    return fail(e.message || "Something went wrong");
  }
}
