import { kvGet, kvPut } from "./kv-store";

export interface TopCollectionItem {
  id: string;
  title: string;
  subtitle?: string;
  coverImage: string;
  videoUrl: string;
  ctaLink?: string;
}

const COLLECTION = "site_sections";
const DOC_ID = "top_collection";

export const DEFAULT_TOP_COLLECTION: TopCollectionItem[] = [
  {
    id: "slot-1",
    title: "Shimmer Organza",
    subtitle: "Festive Drape",
    coverImage: "",
    videoUrl: "/videos/reels/reel-1.mp4",
    ctaLink: "/shop",
  },
  {
    id: "slot-2",
    title: "Malaysian Chiffon",
    subtitle: "Everyday Elegance",
    coverImage: "",
    videoUrl: "/videos/reels/reel-2.mp4",
    ctaLink: "/shop",
  },
  {
    id: "slot-3",
    title: "Luxury Silk",
    subtitle: "Signature Shine",
    coverImage: "",
    videoUrl: "/videos/reels/reel-3.mp4",
    ctaLink: "/shop",
  },
  {
    id: "slot-4",
    title: "Turkish Cotton",
    subtitle: "Breathable Comfort",
    coverImage: "",
    videoUrl: "/videos/reels/reel-4.mp4",
    ctaLink: "/shop",
  },
];

function normalizeItems(raw: unknown): TopCollectionItem[] {
  const list = Array.isArray(raw) ? raw : [];
  if (list.length === 0) return DEFAULT_TOP_COLLECTION;
  return list.map((rawItem, idx) => {
    const item = rawItem as Partial<TopCollectionItem> | undefined;
    const id =
      typeof item?.id === "string" && item.id.trim()
        ? item.id.trim()
        : `slot-${idx + 1}`;
    return {
      id,
      title: typeof item?.title === "string" ? item.title.trim() : "",
      subtitle: typeof item?.subtitle === "string" ? item.subtitle.trim() : "",
      coverImage: typeof item?.coverImage === "string" ? item.coverImage.trim() : "",
      videoUrl: typeof item?.videoUrl === "string" ? item.videoUrl.trim() : "",
      ctaLink: typeof item?.ctaLink === "string" ? item.ctaLink.trim() : "",
    };
  });
}

export async function getTopCollectionFromDb(): Promise<TopCollectionItem[]> {
  try {
    const doc = await kvGet<{ id: string; items?: TopCollectionItem[] }>(COLLECTION, DOC_ID);
    if (doc?.items && Array.isArray(doc.items)) {
      return normalizeItems(doc.items);
    }
  } catch (err) {
    console.error("Failed to load top collection:", err);
  }
  return DEFAULT_TOP_COLLECTION;
}

export async function saveTopCollectionToDb(items: TopCollectionItem[]): Promise<TopCollectionItem[]> {
  const normalized = normalizeItems(items);
  await kvPut(COLLECTION, { id: DOC_ID, items: normalized });
  return normalized;
}
