import { NextRequest, NextResponse } from "next/server";
import { logAudit } from "@/lib/audit";
import { listContacts, setOptOut, upsertContact } from "@/lib/contacts";
import {
  deleteRule, listQueue, listRules, ruleStats, runQueue, saveRule, TRIGGERS, updateQueueItem, workerStatus,
} from "@/lib/automations";
import {
  deleteTemplate, getTemplate, listTemplates, previewText, saveTemplate, submitTemplate, syncTemplates, VARIABLES,
} from "@/lib/wa-templates";
import { isDigitechzo, isDryRun,isTemplateApiConfigured, isWhatsAppConfigured, sendWhatsAppTemplate } from "@/lib/whatsapp";
import { isGeminiConfigured } from "@/lib/gemini";
import { requireAdmin } from "@/lib/admin-guard";

export const dynamic = "force-dynamic";

const ok = (data: any = {}) => NextResponse.json({ success: true, ...data });
const fail = (error: string, status = 400) => NextResponse.json({ success: false, error }, { status });

// GET /api/admin/whatsapp?view=overview|queue|contacts
export async function GET(req: NextRequest) {
  const denied = await requireAdmin(req, "marketing");
  if (denied) return denied;
  const view = req.nextUrl.searchParams.get("view") || "overview";
  try {
    if (view === "queue") return ok({ queue: (await listQueue()).slice(0, 400) });
    if (view === "contacts") return ok({ contacts: await listContacts() });
    const [templates, rules, stats, worker, contacts] = await Promise.all([listTemplates(), listRules(), ruleStats(), workerStatus(), listContacts()]);
    return ok({
      status: {
        whatsapp: isWhatsAppConfigured(),
        dryRun: isDryRun(),
        templateApi: isTemplateApiConfigured(),
        webhook: !!(process.env.WHATSAPP_VERIFY_TOKEN && process.env.WHATSAPP_APP_SECRET),
        gemini: isGeminiConfigured(),
        cronSecret: !!process.env.CRON_SECRET,
        worker,
      },
      audience: {
        total: contacts.length,
        optedIn: contacts.filter((c) => c.optIn && !c.optedOut).length,
        optedOut: contacts.filter((c) => c.optedOut).length,
        repeatBuyers: contacts.filter((c) => (c.orderCount || 0) >= 2).length,
      },
      templates: templates.map((t) => ({ ...t, preview: previewText(t.body) })),
      rules,
      stats,
      triggers: TRIGGERS,
      variables: VARIABLES,
    });
  } catch (e: any) {
    return fail(e.message || "Could not load WhatsApp data", 500);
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
      case "save_template": {
        const t = await saveTemplate(b.template || {});
        await logAudit(req, "Saved WhatsApp template", t.key);
        return ok({ template: { ...t, preview: previewText(t.body) } });
      }
      case "delete_template": {
        await deleteTemplate(String(b.id));
        await logAudit(req, "Deleted WhatsApp template", b.id);
        return ok();
      }
      case "submit_template": {
        const t = await submitTemplate(String(b.id));
        await logAudit(req, "Submitted template to Meta", `${t.key} → ${t.status}`);
        return ok({ template: t });
      }
      case "sync_templates": {
        const r = await syncTemplates();
        return ok(r);
      }
      case "save_rule": {
        const r = await saveRule(b.rule || {});
        await logAudit(req, "Saved automation", `${r.name} (${r.enabled ? "on" : "off"})`);
        return ok({ rule: r });
      }
      case "toggle_rule": {
        const r = await saveRule({ id: String(b.id), enabled: !!b.enabled });
        await logAudit(req, b.enabled ? "Turned automation on" : "Turned automation off", r.name);
        return ok({ rule: r });
      }
      case "delete_rule": {
        await deleteRule(String(b.id));
        await logAudit(req, "Deleted automation", b.id);
        return ok();
      }
      case "queue": {
        const q = await updateQueueItem(String(b.id), b.op);
        if (!q) return fail("Message not found", 404);
        await logAudit(req, `Queue: ${b.op}`, `${q.ruleName} → +${q.phone}`);
        return ok({ item: q });
      }
      case "run_now": {
        const r = await runQueue();
        await logAudit(req, "Ran automation worker manually", JSON.stringify(r));
        return ok({ result: r });
      }
      case "test_send": {
        const t = await getTemplate(String(b.key), String(b.language || "en"));
        if (!t) return fail("Template not found");
        if (t.status !== "APPROVED" && !isDryRun() && !isDigitechzo()) return fail("Only Meta-approved templates can be sent. Submit it and wait for approval.");
        const params = t.paramOrder.map((k) => VARIABLES.find((v) => v.key === k)?.sample || "-");
        const r = await sendWhatsAppTemplate(String(b.phone || ""), t.key, params, t.language);
        await logAudit(req, "Sent test WhatsApp", `${t.key} → ${b.phone} (${r.ok ? "ok" : r.error})`);
        return r.ok ? ok({ messageId: r.messageId, dryRun: isDryRun() }) : fail(r.error || "Send failed");
      }
      case "set_optout": {
        const c = await setOptOut(String(b.phone), !!b.optedOut, "admin");
        if (!c) return fail("Invalid phone number");
        await logAudit(req, b.optedOut ? "Opted customer out" : "Re-subscribed customer", `+${c.phone}`);
        return ok({ contact: c });
      }
      case "add_contact": {
        if (b.consentConfirmed !== true) return fail("Confirm the customer agreed to receive WhatsApp messages.");
        const c = await upsertContact({ phone: String(b.phone || ""), name: b.name, email: b.email, optIn: true, source: "added by admin", confirmed: true });
        if (!c) return fail("Enter a valid 10-digit mobile number");
        await logAudit(req, "Added WhatsApp contact", `+${c.phone}`);
        return ok({ contact: c });
      }
      default:
        return fail("Unknown action");
    }
  } catch (e: any) {
    return fail(e.message || "Something went wrong");
  }
}
