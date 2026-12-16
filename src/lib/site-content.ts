import { kvDelete, kvGet, kvList, kvPut, newId } from "./kv-store";
import { contentPlainText, isHtmlContent, sanitizeHtml } from "./rich-html";

/* =====================================================================
   Popups — built in Admin → Popups & Bar, shown by <PopupHost/> on the store
   ===================================================================== */
export interface Popup {
  id: string;
  name: string;
  type: "whatsapp_optin" | "offer" | "announcement" | "push_optin";
  title: string;
  text: string;
  buttonText: string;
  buttonLink?: string;
  couponCode?: string;
  trigger: "delay" | "scroll" | "exit";
  triggerValue: number; // seconds for delay, % for scroll
  pages: "all" | "home" | "shop" | "product" | "custom";
  customPaths?: string;
  audience: "all" | "new" | "returning";
  frequencyDays: number; // 0 = once per visit
  startAt?: string;
  endAt?: string;
  active: boolean;
  views: number;
  conversions: number;
  updatedAt: string;
}
const POPUPS = "popups";

export const POPUP_DEFAULTS: Omit<Popup, "id" | "updatedAt"> = {
  name: "WhatsApp welcome offer",
  type: "whatsapp_optin",
  title: "Get 10% off on WhatsApp",
  text: "Join the Zuhi circle for new drops, styling tips and members-only offers. Max 2 messages a week. Reply STOP anytime.",
  buttonText: "Send my code",
  couponCode: "MODEST10",
  trigger: "delay",
  triggerValue: 8,
  pages: "all",
  audience: "new",
  frequencyDays: 7,
  active: false,
  views: 0,
  conversions: 0,
};

export async function listPopups(): Promise<Popup[]> {
  return (await kvList<Popup>(POPUPS)).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

function inWindow(p: { startAt?: string; endAt?: string }, now = new Date().toISOString()) {
  return (!p.startAt || p.startAt <= now) && (!p.endAt || p.endAt >= now);
}

export async function activePopups(): Promise<Omit<Popup, "views" | "conversions">[]> {
  return (await listPopups())
    .filter((p) => p.active && inWindow(p))
    .map(({ views, conversions, ...p }) => p);
}

export async function savePopup(input: Partial<Popup>): Promise<Popup> {
  const existing = input.id ? await kvGet<Popup>(POPUPS, input.id) : null;
  const p: Popup = { ...POPUP_DEFAULTS, ...(existing || {}), ...input, id: existing?.id || newId("pp_"), updatedAt: new Date().toISOString() } as Popup;
  if (!p.title?.trim()) throw new Error("Add a headline.");
  if (!p.buttonText?.trim()) throw new Error("Add button text.");
  if (p.type !== "whatsapp_optin" && p.buttonLink && !/^(https:\/\/|\/)/.test(p.buttonLink)) throw new Error("Button link must start with / or https://");
  p.triggerValue = Math.max(0, Math.min(p.trigger === "scroll" ? 100 : 600, Number(p.triggerValue) || 0));
  p.frequencyDays = Math.max(0, Math.min(365, Number(p.frequencyDays) || 0));
  p.views = existing?.views || 0;
  p.conversions = existing?.conversions || 0;
  return kvPut(POPUPS, p);
}

export async function deletePopup(id: string) {
  return kvDelete(POPUPS, id);
}

export async function trackPopup(id: string, event: "view" | "convert") {
  const p = await kvGet<Popup>(POPUPS, id);
  if (!p) return;
  if (event === "view") p.views = (p.views || 0) + 1;
  else p.conversions = (p.conversions || 0) + 1;
  await kvPut(POPUPS, p);
}

/* =====================================================================
   Announcement bar — the rotating strip above the header
   ===================================================================== */
export interface Announcement {
  id: string;
  text: string;
  link?: string;
  active: boolean;
  order: number;
  startAt?: string;
  endAt?: string;
}
const ANN = "announcements";
const SETTINGS = "site_settings";

export async function listAnnouncements(): Promise<Announcement[]> {
  return (await kvList<Announcement>(ANN)).sort((a, b) => a.order - b.order);
}

export async function getBarSettings(): Promise<{ id: string; rotateSeconds: number; enabled: boolean }> {
  return (await kvGet<any>(SETTINGS, "announcement_bar")) || { id: "announcement_bar", rotateSeconds: 4, enabled: true };
}

export async function saveBarSettings(s: { rotateSeconds?: number; enabled?: boolean }) {
  const cur = await getBarSettings();
  return kvPut(SETTINGS, { ...cur, ...s, rotateSeconds: Math.max(2, Math.min(30, Number(s.rotateSeconds ?? cur.rotateSeconds))) });
}

export async function activeAnnouncements() {
  const settings = await getBarSettings();
  if (!settings.enabled) return { enabled: false, rotateSeconds: settings.rotateSeconds, messages: [] };
  const messages = (await listAnnouncements()).filter((a) => a.active && inWindow(a)).map(({ id, text, link }) => ({ id, text, link }));
  return { enabled: true, rotateSeconds: settings.rotateSeconds, messages };
}

export async function saveAnnouncement(input: Partial<Announcement>): Promise<Announcement> {
  if (!input.text?.trim()) throw new Error("Message text is required.");
  if (input.text.length > 140) throw new Error("Keep it under 140 characters so it fits on phones.");
  if (input.link && !/^(https:\/\/|\/)/.test(input.link)) throw new Error("Link must start with / or https://");
  const existing = input.id ? await kvGet<Announcement>(ANN, input.id) : null;
  const all = await listAnnouncements();
  const a: Announcement = {
    order: existing?.order ?? all.length,
    active: true,
    ...(existing || {}),
    ...input,
    text: input.text.trim(),
    id: existing?.id || newId("an_"),
  } as Announcement;
  return kvPut(ANN, a);
}

export async function deleteAnnouncement(id: string) {
  return kvDelete(ANN, id);
}

/* =====================================================================
   Blog
   ===================================================================== */
export interface BlogPost {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  content: string; // HTML from the rich editor (older posts: Markdown); a paragraph containing only [[product:slug]] embeds a product card
  featureImage: string;
  category: string;
  tags: string[];
  author: string;
  status: "draft" | "scheduled" | "published";
  publishAt?: string;
  metaTitle?: string;
  metaDescription?: string;
  createdAt: string;
  updatedAt: string;
}
const BLOG = "blog_posts";
export const BLOG_CATEGORIES = ["Styling Guides", "Fabric & Care", "Eid & Festive", "Trend Perspectives", "Brand Stories"];

export const DEFAULT_BLOG_POSTS: BlogPost[] = [
  {
    id: "bp_satin_care",
    slug: "silk-satin-hijab-care-guide",
    title: "The Ultimate Silk & Satin Hijab Care Guide: Washing, Steaming & Pin Safety",
    excerpt: "Discover how to maintain the liquid sheen of pure modal and satin hijabs without snagging, watermarks, or fabric discoloration.",
    content: "## Caring for Your Luxury Satin Hijabs\n\nSatin and silk hijabs are cherished for their radiant sheen and graceful drape, but their fine weave requires a gentle touch. Here is our complete boutique care routine to keep your wraps looking brand new.\n\n### 1. Hand Washing Technique\n- Always use cold or lukewarm water with a mild, pH-neutral detergent.\n- Avoid aggressive scrubbing or wringing. Gently swirl the fabric in water and rinse thoroughly.\n\n### 2. Drying & Ironing\n- Lay flat on a clean dry towel and roll gently to absorb excess moisture.\n- Iron on low heat on the reverse matte side, preferably using a pressing cloth.\n\n### 3. Pin Protection\n- Replace traditional safety pins with snag-free **magnetic pins** to protect delicate threads from fraying.",
    featureImage: "/images/zuhi/cat-satin-collection.png",
    category: "Fabric & Care",
    tags: ["Satin", "Fabric Care", "Maintenance"],
    author: "Zuhi Style Editor",
    status: "published",
    publishAt: "2026-11-20T10:00:00.000Z",
    metaTitle: "Silk & Satin Hijab Care Guide | Zuhi Hijabs",
    metaDescription: "Essential washing, ironing, and pin safety tips to keep your silk and satin hijabs pristine.",
    createdAt: "2026-11-20T10:00:00.000Z",
    updatedAt: "2026-11-20T10:00:00.000Z",
  },
  {
    id: "bp_modal_draping",
    slug: "everyday-modal-draping-styles",
    title: "5 Everyday Draping Styles with Breathable Modal Hijabs for College & Work",
    excerpt: "Effortless, no-slip wrap tutorials using our featherlight modal collection tailored for everyday elegance in warm weather.",
    content: "## The Versatility of Modal Hijabs\n\nModal has quickly become a modern wardrobe staple for modest women. Breathable, lightweight, and offering a natural grip without pins, here are 5 fast draping styles you can master in seconds.\n\n### Style 1: The Relaxed Parisian Drape\nThrow one side loosely over the opposite shoulder for an airy, effortless silhouette that stays put all day.\n\n### Style 2: The Double Wrap Tuck\nPerfect for active workdays. Wrap both sides around the crown and tuck securely behind the neck for complete coverage.",
    featureImage: "/images/zuhi/cat-cotton-collection.png",
    category: "Styling Guides",
    tags: ["Modal", "Everyday Style", "Tutorial"],
    author: "Zuhi Team",
    status: "published",
    publishAt: "2026-11-15T09:30:00.000Z",
    metaTitle: "5 Everyday Modal Hijab Draping Styles | Zuhi Hijabs",
    metaDescription: "Learn 5 quick and elegant ways to drape modal hijabs without slipping during busy days.",
    createdAt: "2026-11-15T09:30:00.000Z",
    updatedAt: "2026-11-15T09:30:00.000Z",
  },
  {
    id: "bp_festive_organza",
    slug: "festive-organza-styling-edit",
    title: "Festive Elegance: How to Style Shimmer Organza Hijabs for Weddings & Celebrations",
    excerpt: "Pairing metallic pins, magnetic brooches, and pastel underscarves with luxury organza for memorable festive moments.",
    content: "## Elevate Your Celebration Looks\n\nShimmer organza brings regal glamour to festive abayas and wedding ensembles. Because organza holds its shape with structured volume, styling it requires a few secret styling tricks.\n\n### Matching Underscarves\nAlways pair organza with an opaque tube underscarf in a complementary tone to ensure full opacity and grip.\n\n### Accessorize with Intention\nAdd a touch of sparkle with pearl pins or subtle gold brooch accents at the shoulder fold.",
    featureImage: "/images/zuhi/cat-shimmer-organza-collection.png",
    category: "Eid & Festive",
    tags: ["Organza", "Festive", "Weddings"],
    author: "Zuhi Curators",
    status: "published",
    publishAt: "2026-11-08T11:00:00.000Z",
    metaTitle: "Festive Shimmer Organza Styling Guide | Zuhi Hijabs",
    metaDescription: "Complete guide on styling shimmer organza hijabs for weddings and celebrations with luxury pins.",
    createdAt: "2026-11-08T11:00:00.000Z",
    updatedAt: "2026-11-08T11:00:00.000Z",
  },
  {
    id: "bp_magnetic_pins",
    slug: "why-magnetic-pins-are-essential",
    title: "Why Magnetic Hijab Pins are a Game Changer for Delicate Fabrics",
    excerpt: "Say goodbye to pinholes and fabric tears. Here is how snag-free magnetic pins keep your favourite wraps pristine.",
    content: "## The End of Pinhole Tears\n\nEvery hijab wearer knows the pain of seeing a small puncture hole ruin an expensive silk or modal scarf. Magnetic pins solve this forever.\n\n### 1. Ultra-Strong Neodymium Grip\nModern magnetic pins hold even through thick layering without slipping during wind or movement.\n\n### 2. Zero Fabric Damage\nSmooth rounded surfaces clamp fabric tightly without piercing or catching fine threads.",
    featureImage: "/images/zuhi/cat-hijab-essentials.png",
    category: "Styling Guides",
    tags: ["Accessories", "Magnetic Pins", "Essentials"],
    author: "Zuhi Style Editor",
    status: "published",
    publishAt: "2026-10-28T14:00:00.000Z",
    metaTitle: "Why Magnetic Pins Are Essential | Zuhi Hijabs",
    metaDescription: "Protect your delicate chiffon, satin, and modal hijabs with snag-free magnetic pins.",
    createdAt: "2026-10-28T14:00:00.000Z",
    updatedAt: "2026-10-28T14:00:00.000Z",
  }
];

export const slugify = (s: string) =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80);

export async function listPosts(): Promise<BlogPost[]> {
  const posts = await kvList<BlogPost>(BLOG);
  if (!posts || posts.length === 0) {
    // Seed default posts for immediate CMS viewing
    for (const dp of DEFAULT_BLOG_POSTS) {
      await kvPut(BLOG, dp).catch(() => {});
    }
    return [...DEFAULT_BLOG_POSTS].sort((a, b) => (b.publishAt || b.updatedAt).localeCompare(a.publishAt || a.updatedAt));
  }
  return posts.sort((a, b) => (b.publishAt || b.updatedAt).localeCompare(a.publishAt || a.updatedAt));
}

export function isLive(p: BlogPost, now = new Date().toISOString()) {
  return (p.status === "published" || p.status === "scheduled") && !!p.publishAt && p.publishAt <= now;
}

export async function publishedPosts(): Promise<BlogPost[]> {
  return (await listPosts()).filter((p) => isLive(p));
}

export async function getPostBySlug(slug: string): Promise<BlogPost | null> {
  return (await listPosts()).find((p) => p.slug === slug) || null;
}

export async function savePost(input: Partial<BlogPost>, author: string): Promise<BlogPost> {
  const existing = input.id ? await kvGet<BlogPost>(BLOG, input.id) : null;
  const now = new Date().toISOString();
  const title = (input.title ?? existing?.title ?? "").trim();
  if (title.length < 5) throw new Error("Add a title (at least 5 characters).");
  const slug = slugify(input.slug || existing?.slug || title);
  const clash = (await listPosts()).find((p) => p.slug === slug && p.id !== existing?.id);
  if (clash) throw new Error("Another post already uses this URL slug.");
  const p: BlogPost = {
    excerpt: "",
    content: "",
    featureImage: "",
    category: BLOG_CATEGORIES[0],
    tags: [],
    status: "draft",
    createdAt: now,
    ...(existing || {}),
    ...input,
    id: existing?.id || newId("bp_"),
    title,
    slug,
    author: existing?.author || author,
    updatedAt: now,
  } as BlogPost;
  if (isHtmlContent(p.content)) p.content = sanitizeHtml(p.content);
  p.tags = (Array.isArray(p.tags) ? p.tags : String(p.tags || "").split(",")).map((t) => String(t).trim()).filter(Boolean).slice(0, 10);
  if (p.status !== "draft") {
    // House rule: nothing goes live without a feature image
    if (!p.featureImage) throw new Error("Add a feature image before publishing.");
    // No minimum length: short posts are fine, but the body cannot be completely empty
    if (!contentPlainText(p.content) && !/<(img|table)\b/i.test(p.content)) throw new Error("Write something in the article body before publishing.");
    if (p.status === "published" && (!p.publishAt || p.publishAt > now)) p.publishAt = now;
    if (p.status === "scheduled" && !p.publishAt) throw new Error("Pick a date and time to schedule the post.");
  }
  if (!p.excerpt) p.excerpt = contentPlainText(p.content).replace(/[#*_>\[\]()!`-]/g, "").replace(/\s+/g, " ").trim().slice(0, 160);
  return kvPut(BLOG, p);
}

export async function deletePost(id: string) {
  return kvDelete(BLOG, id);
}
