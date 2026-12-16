/**
 * Islamic occasion calendar → automatic festive theme on the site + automatic WhatsApp/push campaigns.
 *
 * Dates are EXPECTED dates for India (moon sighting decides the final day) — the admin can correct them
 * in Admin → Zuhi Petals & Occasions. Campaigns are created as normal broadcasts, so they show up in
 * Admin → WhatsApp → Broadcasts where they can be cancelled, and they respect consent, STOP,
 * quiet hours and the weekly cap.
 */
import { kvGet, kvPut } from "./kv-store";

export interface Occasion {
  key: string;
  name: string; // "Eid al-Fitr"
  greeting: string; // "Eid Mubarak"
  date: string; // YYYY-MM-DD (first day, India, expected)
  endDate?: string; // last day (Ramadan)
  leadDays: number[]; // campaign N days before `date`
  campaign: boolean; // send automatic campaigns
  theme: boolean; // festive banner + lanterns on the site
  coupon?: string; // optional code to mention
  pushBody?: string;
}

const SETTINGS = "site_settings";
const ID = "occasions";

// Expected India dates (Ramadan 1448 ≈ 9 Feb 2027, Eid al-Fitr ≈ 11 Mar 2027, Eid al-Adha ≈ 16–17 May 2027).
export const DEFAULT_OCCASIONS: Occasion[] = [
  { key: "ramadan_2027", name: "Ramadan", greeting: "Ramadan Kareem", date: "2027-02-09", endDate: "2027-03-10", leadDays: [7], campaign: true, theme: true, pushBody: "Prayer-ready hijabs, soft and breathable for long taraweeh nights." },
  { key: "eid_fitr_2027", name: "Eid al-Fitr", greeting: "Eid Mubarak", date: "2027-03-11", leadDays: [14, 4], campaign: true, theme: true, pushBody: "Our Eid edit is here: satins, chiffons and gift hampers." },
  { key: "eid_adha_2027", name: "Eid al-Adha", greeting: "Eid Mubarak", date: "2027-05-17", leadDays: [10, 3], campaign: true, theme: true, pushBody: "Celebrate Eid al-Adha in a fresh shade. Festive picks are live." },
];

const istToday = () => new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);
const addDays = (ymd: string, n: number) => {
  const d = new Date(`${ymd}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const daysBetween = (a: string, b: string) => Math.round((new Date(`${b}T00:00:00Z`).getTime() - new Date(`${a}T00:00:00Z`).getTime()) / 86_400_000);

export async function getOccasions(): Promise<Occasion[]> {
  const doc = await kvGet<{ id: string; list: Occasion[] }>(SETTINGS, ID);
  return doc?.list?.length ? doc.list : DEFAULT_OCCASIONS;
}

export async function saveOccasions(list: Partial<Occasion>[]): Promise<Occasion[]> {
  const clean: Occasion[] = [];
  for (const o of list.slice(0, 20)) {
    const name = String(o.name || "").trim().slice(0, 40);
    const date = String(o.date || "");
    if (!name || !/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error("Each occasion needs a name and a date.");
    const endDate = o.endDate && /^\d{4}-\d{2}-\d{2}$/.test(o.endDate) ? o.endDate : undefined;
    if (endDate && endDate < date) throw new Error(`${name}: the end date is before the start date.`);
    clean.push({
      key: String(o.key || `${name.toLowerCase().replace(/[^a-z0-9]+/g, "_")}_${date.slice(0, 4)}`).slice(0, 40),
      name,
      greeting: String(o.greeting || name).trim().slice(0, 40),
      date,
      endDate,
      leadDays: Array.from(new Set((o.leadDays || []).map(Number).filter((n) => n >= 1 && n <= 45))).sort((a, b) => b - a).slice(0, 3),
      campaign: o.campaign !== false,
      theme: o.theme !== false,
      coupon: String(o.coupon || "").trim().toUpperCase().slice(0, 30) || undefined,
      pushBody: String(o.pushBody || "").trim().slice(0, 140) || undefined,
    });
  }
  await kvPut(SETTINGS, { id: ID, list: clean });
  return clean;
}

export interface ActiveOccasion {
  key: string;
  name: string;
  greeting: string;
  phase: "before" | "during" | "after";
  daysLeft: number; // to `date` (0 on the day)
}

/** The occasion to theme the site for today: 21 days before → (end or day) + 2 days after. */
export async function currentOccasion(today = istToday()): Promise<ActiveOccasion | null> {
  for (const o of await getOccasions()) {
    if (!o.theme) continue;
    const start = addDays(o.date, -21);
    const end = addDays(o.endDate || o.date, 2);
    if (today < start || today > end) continue;
    const phase = today < o.date ? "before" : today <= (o.endDate || o.date) ? "during" : "after";
    return { key: o.key, name: o.name, greeting: o.greeting, phase, daysLeft: Math.max(0, daysBetween(today, o.date)) };
  }
  return null;
}

/**
 * Daily job: on each lead day, create + schedule a broadcast (WhatsApp + push) for 11:00 AM IST.
 * Idempotent per occasion/lead-day. Returns what happened, for the worker log.
 */
export async function runOccasionCampaigns(today = istToday()): Promise<string[]> {
  const log: string[] = [];
  const { listBroadcasts, saveBroadcast, scheduleBroadcast, cancelBroadcast } = await import("./broadcasts");
  const existing = await listBroadcasts();
  for (const o of await getOccasions()) {
    if (!o.campaign) continue;
    for (const d of o.leadDays) {
      if (addDays(o.date, -d) !== today) continue;
      const source = `occasion:${o.key}:${d}`;
      if (existing.some((b) => b.source === source)) continue;
      // 11:00 AM IST today, or 15 minutes from now if that has passed
      const eleven = new Date(`${today}T05:30:00.000Z`);
      const at = eleven.getTime() > Date.now() + 5 * 60_000 ? eleven : new Date(Date.now() + 15 * 60_000);
      const draft = await saveBroadcast(
        {
          name: `${o.name} – ${d} days to go (automatic)`,
          channel: "both",
          templateKey: "occasion_campaign",
          coupon: o.coupon,
          segment: { type: "all" } as any,
          extraVars: { occasion: o.name },
          source,
          push: { title: `${o.greeting} 🌙`, body: o.pushBody || `Our ${o.name} edit is here.`, url: "/shop" },
          scheduledAt: at.toISOString(),
        },
        "automation"
      );
      try {
        const b = await scheduleBroadcast(draft.id);
        log.push(`${o.name}: scheduled for ${b.audience} customers`);
      } catch (e: any) {
        // keep the draft so the team sees it, and say why it did not go out
        log.push(`${o.name}: not scheduled – ${e?.message}`);
        await cancelBroadcast(draft.id).catch(() => {});
      }
    }
  }
  return log;
}
