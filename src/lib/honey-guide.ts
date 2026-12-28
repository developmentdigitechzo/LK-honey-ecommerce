import type { Product } from "@/types";
import { isEnquiryOnly } from "./catalog";

/**
 * Pure "what did they ask?" logic for the Honey guide chat. No AI API: it matches whole words and answers only
 * from the live catalogue (`products`) or by pointing at a real page. It never quotes a price in prose (the cards do,
 * from the store) and never gives medical advice.
 */
export type GuideGoal = "try" | "family" | "gift" | "nuts" | "compare";

export interface GuideAnswer {
  text: string;
  /** Show product cards for this goal. */
  goal?: GuideGoal;
  /** Limit the cards to these products. */
  slugs?: string[];
  link?: { href: string; label: string };
}

const has = (text: string, words: string[]) => words.some((w) => new RegExp(`(^|[^\\p{L}\\p{M}])${w}($|[^\\p{L}\\p{M}])`, "iu").test(text));

/** Words that are in several product names or too generic to identify one. */
const GENERIC = new Set(["honey", "mixed", "pure", "the", "and", "with", "pack", "jar", "raw"]);

export function matchProducts(text: string, products: Product[]): Product[] {
  return products.filter((p) =>
    p.name
      .toLowerCase()
      .split(/[^\p{L}]+/u)
      .filter((w) => w.length > 3 && !GENERIC.has(w))
      .some((w) => has(text, [w])),
  );
}

export function answerQuestion(raw: string, products: Product[]): GuideAnswer {
  const text = raw.trim().toLowerCase();

  if (has(text, ["diabet\\p{L}*", "sugar level", "cure\\p{L}*", "medicin\\p{L}*", "disease", "doctor", "weight loss", "immun\\p{L}*", "cough", "cold", "pregnan\\p{L}*", "infant", "baby", "babies", "allerg\\p{L}*"]))
    return { text: "I can't give health advice, so please check with your doctor for that. I can help you compare our honeys and packs." };
  if (has(text, ["benefit", "benefits", "health\\p{L}*", "nutrition\\p{L}*", "antioxidant\\p{L}*", "calorie", "calories", "payan", "பயன்\\p{L}*\\p{M}*"]))
    return { text: "Honey gives quick energy and small amounts of plant antioxidants, and has practically no fat. It is still a sugar, so keep it small, and never give it to a baby under 1 year.", link: { href: "/#benefits", label: "What's good about honey" } };
  if (has(text, ["track", "where is my order", "order status", "my order"]))
    return { text: "You can see the live status of your order with your order number.", link: { href: "/track-order", label: "Track my order" } };
  if (has(text, ["refund", "return", "returns", "replace", "damaged", "broken"]))
    return { text: "Here is our returns and refunds policy.", link: { href: "/refund-policy", label: "Returns and refunds" } };
  if (has(text, ["delivery", "deliver", "shipping", "ship", "courier"]))
    return { text: "Delivery charges for your PIN code are shown at checkout before you pay. The full details are here.", link: { href: "/shipping-policy", label: "Delivery details" } };
  if (has(text, ["contact", "phone", "call", "address", "location", "support"]))
    return { text: "You can reach us from the contact page, or on WhatsApp below.", link: { href: "/contact", label: "Contact us" } };

  const named = matchProducts(text, products);
  if (named.length) {
    const buyable = named.filter((p) => !isEnquiryOnly(p));
    if (!buyable.length) return { text: `${named[0].name} is by enquiry only right now. Ask us on WhatsApp for details.`, link: { href: `/product/${named[0].slug}`, label: `View ${named[0].name}` } };
    return { text: "Here you go:", goal: "try", slugs: buyable.map((p) => p.slug) };
  }

  if (has(text, ["nut", "nuts", "dry fruit", "dry fruits"])) return { text: "Honey Mixed Nuts is by enquiry only right now. Ask us on WhatsApp for details.", link: { href: "/category/honey-mixed-nuts", label: "See Honey Mixed Nuts" } };
  if (has(text, ["gift", "gifts", "gifting", "wedding", "festival", "bulk"])) return { text: "Gift and bulk orders are easiest on WhatsApp. These are the honeys you can pick from:", goal: "gift" };
  if (has(text, ["family", "big", "bigger", "large", "value", "kg"])) return { text: "Here is the best-value pack of each honey:", goal: "family" };
  if (has(text, ["price", "prices", "cost", "rate", "cheap", "cheapest", "how much", "vilai", "evlo", "evvalavu", "விலை"])) return { text: "Here are our honeys with today's prices:", goal: "compare" };
  if (has(text, ["try", "first", "small", "sample", "best", "suggest", "recommend", "which", "honey", "then", "thaen", "தேன்"])) return { text: "Here is the smallest pack of each honey, good for a first taste:", goal: "try" };
  if (has(text, ["hi", "hello", "hey", "vanakkam", "வணக்கம்"])) return { text: "Vanakkam! Ask me about a honey, prices, delivery or your order." };
  return { text: "I'm not sure about that one. Try asking about a honey, prices, delivery or your order, or message us on WhatsApp." };
}
