/**
 * Zuhi Assist knowledge base.
 * Shared by the chat API (as LLM context) and by the offline FAQ matcher
 * that answers instantly when no AI key is configured.
 * Edit these answers to match your real store policies.
 */
export const BRAND = {
  name: "Zuhi Hijabs",
  tagline: "Unique Collections. Premium Quality. Timeless Elegance.",
  phoneDisplay: "+91 70106 81385",
  whatsapp: "917010681385",
  email: "zuhihijabsofficial@gmail.com",
  website: "zuhihijabs.in",
  address: "5, Vasantham Garden, Amman Kovil Road, Kuniyamuthur, Coimbatore - 641008",
  hours: "11:00 AM – 10:00 PM",
  instagram: "https://www.instagram.com/zuhi_hijabs/",
  founded: "2022",
  founder: "H. Hazirabegam (Founder & Creative Director)",
  served: "10,000+ Hijabis",
};

/** The client's 9 collections (same slugs as the categories). */
export const COLLECTIONS: { slug: string; name: string; words: RegExp; about: string }[] = [
  { slug: "chiffon-collection", name: "Chiffon Collection", words: /chiffon|georgette/i, about: "Premium Malaysian chiffon – light and graceful, for daily wear and functions" },
  { slug: "shimmer-organza-collection", name: "Shimmer Organza Collection", words: /organza|shimmer/i, about: "sheer organza with a soft shimmer for weddings and Eid" },
  { slug: "satin-collection", name: "Satin Collection", words: /satin|silk/i, about: "rich sheen for celebrations" },
  { slug: "cotton-collection", name: "Cotton Collection", words: /cotton|jersey|modal|turkish/i, about: "Turkish cotton and jersey – breathable, all-day comfort" },
  { slug: "stonework-collection", name: "Stonework Collection", words: /stone ?work|stones?|embellish/i, about: "hand-finished stonework that sparkles on special days" },
  { slug: "luxury-collection", name: "Luxury Collection", words: /luxury|premium piece|exclusive/i, about: "our most exclusive, distinctive designs" },
  { slug: "head-caps", name: "Head Caps", words: /\bcaps?\b|undercap|under ?scarf|inner|tube/i, about: "undercaps that keep every hijab neat and in place" },
  { slug: "hijab-essentials", name: "Hijab Essentials", words: /\bpins?\b|magnet|brooch|essentials?|accessor/i, about: "pins, magnets and finishing touches" },
  { slug: "handbags-collection", name: "Handbags Collection", words: /hand ?bags?|\bbags?\b|purse|clutch/i, about: "elegant handbags to complete the look" },
];

export interface FaqLink { label: string; href: string }
export interface FaqEntry { id: string; keywords: string[]; answer: string; links?: FaqLink[] }

export const FAQ: FaqEntry[] = [
  {
    id: "greet",
    keywords: ["hi", "hello", "hey", "salam", "assalamu", "vanakkam"],
    answer: "Assalamu alaikum & welcome to Zuhi Hijabs! 🌸 I can help you pick a fabric, find a shade, track an order or reach our team. What are you looking for today?",
  },
  {
    id: "occasion",
    keywords: ["wedding", "function", "eid", "party", "festive", "bridal", "occasion"],
    answer: "For weddings & Eid, our Satin, Shimmer Organza, Stonework and Luxury collections look stunning ✨ Chiffon is lovely for lighter functions.",
    links: [
      { label: "Satin Collection", href: "/category/satin-collection" },
      { label: "Luxury Collection", href: "/category/luxury-collection" },
    ],
  },
  {
    id: "fabric",
    keywords: ["fabric", "material", "best hijab", "breathable", "summer", "hot", "cotton", "modal", "jersey", "chiffon", "satin", "silk", "georgette", "organza", "stonework", "turkish", "malaysian"],
    answer:
      "Quick fabric guide 💜\n• Malaysian Chiffon – light, airy and graceful; wear an undercap so it doesn't slip.\n• Turkish Cotton & Jersey – breathable and non-slip, perfect for daily wear, college and office.\n• Satin – soft sheen for weddings and Eid.\n• Shimmer Organza – sheer with a glow for functions.\n• Stonework – hand-finished sparkle for special days.\n• Luxury – our most exclusive designs.",
    links: [{ label: "Shop all fabrics", href: "/category" }],
  },
  {
    id: "size",
    keywords: ["size", "length", "width", "measurement", "how long", "dimension", "cm"],
    answer: "Most of our hijabs come in Standard (180 × 70 cm) and Long (200 × 75 cm). Instant hijabs are free size. The exact size is shown on every product page.",
  },
  {
    id: "shipping",
    keywords: ["shipping", "delivery", "deliver", "courier", "when will", "how many days", "ship"],
    answer: "We ship across India 🚚 Shipping is free when you order 10 or more hijabs – smaller orders have a small delivery fee shown at checkout. You'll get updates once your order is dispatched.",
  },
  {
    id: "track",
    keywords: ["track", "order status", "where is my order", "my order", "dispatched"],
    answer: "You can see your orders under My Account. Need a hand? Share your order ID with us on WhatsApp and we'll check right away.",
    links: [{ label: "My Account", href: "/account" }],
  },
  {
    id: "payment",
    keywords: ["payment", "pay", "upi", "card", "gpay", "phonepe", "cod", "cash on delivery", "netbanking"],
    answer: "Prepaid orders only: Cash on Delivery (COD) is not available on any order. Pay securely online with UPI, cards, net banking or wallets via Razorpay 🔒",
  },
  {
    id: "return",
    keywords: ["return", "exchange", "refund", "damaged", "wrong", "replace"],
    answer: "So sorry if something isn't right! Please message us on WhatsApp with your order ID and a photo – our team will help you with the next steps as per our store policy.",
  },
  {
    id: "care",
    keywords: ["wash", "care", "iron", "clean", "maintain"],
    answer: "Hand wash gently in cold water (or delicate machine cycle), don't wring, dry in shade and iron on low heat. Satin and chiffon love a cool iron 🌸",
  },
  {
    id: "pins",
    keywords: ["pin", "pins", "magnet", "magnetic", "underscarf", "cap", "accessor"],
    answer: "Finish your look with our Hijab Essentials (pearl pins, no-snag magnetic pins) and Head Caps (seamless undercaps that stop chiffon and satin slipping).",
    links: [{ label: "Hijab Essentials", href: "/category/hijab-essentials" }, { label: "Head Caps", href: "/category/head-caps" }],
  },
  {
    id: "store",
    keywords: ["store", "shop address", "location", "where are you", "visit", "address", "boutique", "coimbatore", "kuniyamuthur", "offline", "timing", "timings", "open", "hours", "direct"],
    answer: `Visit our boutique to see and feel the fabrics in person 🌸 ${BRAND.address}. Hours: ${BRAND.hours}. The boutique may also have pieces that aren't online yet.`,
    links: [{ label: "Open in Maps", href: "https://www.google.com/maps/search/?api=1&query=Zuhi+Hijabs+Kuniyamuthur+Coimbatore" }],
  },
  {
    id: "about",
    keywords: ["about", "story", "founder", "owner", "who started", "since", "brand", "who are you", "zuhi"],
    answer: `Zuhi Hijabs was founded in ${BRAND.founded} as a dedicated space exclusively for hijabs 🌸 Founded by ${BRAND.founder}, we offer handpicked, premium-quality collections and have served ${BRAND.served} through our online and offline boutique across India.`,
    links: [{ label: "Our Story", href: "/about" }],
  },
  {
    id: "collections",
    keywords: ["collection", "collections", "what do you sell", "categories", "range", "products", "varieties"],
    answer: "Our collections: Chiffon, Shimmer Organza, Satin, Cotton, Stonework, Luxury, Head Caps, Hijab Essentials and Handbags 💜 Tell me the occasion or colour and I'll pick a few for you.",
    links: [{ label: "All collections", href: "/category" }],
  },
  {
    id: "instagram",
    keywords: ["instagram", "insta", "reels", "social media", "follow"],
    answer: "Follow us on Instagram @zuhi_hijabs for new arrivals, styling reels and offers 📸",
    links: [{ label: "@zuhi_hijabs", href: "https://www.instagram.com/zuhi_hijabs/" }],
  },
  {
    id: "handbags",
    keywords: ["handbag", "handbags", "bag", "bags", "purse", "clutch"],
    answer: "Yes! Our Handbags Collection completes the modest look 👜 New pieces are added often – ask us on WhatsApp for what's in the boutique right now.",
    links: [{ label: "Handbags Collection", href: "/category/handbags-collection" }],
  },
  {
    id: "wholesale",
    keywords: ["wholesale", "bulk", "reseller", "resell", "business", "bulk order"],
    answer: "Yes, we'd love to talk about bulk and reseller orders! Please message our team on WhatsApp with the quantity and styles you need.",
  },
  {
    id: "coupon",
    keywords: ["coupon", "offer", "discount", "code", "sale"],
    answer: "Apply your coupon code at checkout to see the discount instantly. Follow us and subscribe to our newsletter to catch new offers first 💌",
  },
  {
    id: "human",
    keywords: ["human", "agent", "talk to", "call", "contact", "phone", "number", "support", "person"],
    answer: `Our team is happy to help! WhatsApp/Call ${BRAND.phoneDisplay} or email ${BRAND.email}. You can also leave a message here and we'll get back to you.`,
  },
];

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9₹\s]/g, " ");

/** Lightweight keyword scorer – returns the best FAQ entry or null. */
export function matchFaq(question: string): FaqEntry | null {
  const q = ` ${norm(question)} `;
  let best: FaqEntry | null = null;
  let bestScore = 0;
  for (const f of FAQ) {
    let score = 0;
    for (const k of f.keywords) {
      if (q.includes(` ${k} `) || (k.length > 4 && q.includes(k))) score += k.split(" ").length;
    }
    if (score > bestScore) { bestScore = score; best = f; }
  }
  return bestScore > 0 ? best : null;
}

export function buildSystemPrompt(catalog: string): string {
  return `You are "Zuhi Assist", the friendly shopping assistant for ${BRAND.name} (${BRAND.tagline}), a premium hijab boutique in Coimbatore, India – "a dedicated space exclusively for hijabs", founded in ${BRAND.founded} by ${BRAND.founder}, ${BRAND.served} served online and offline.
Customers are mostly Muslim women; greet with "Assalamu alaikum" when they greet you, and be respectful of modesty.
Collections: ${COLLECTIONS.map((c) => `${c.name} (${c.about}, /category/${c.slug})`).join("; ")}.
Sales approach: understand the occasion, colour and budget, then suggest 1–3 products from the catalogue (but when she asks for a collection, a fabric or a price limit, such as "chiffon under 300", list every catalogue product that matches, not only 1–3; check every catalogue line of that collection so none is missed. Write each product as one short line: "Name – ₹price /product/<slug>". Do not copy the catalogue line, its | separators, category or colour list, unless she asks about colours); suggest an undercap or pins with chiffon/satin, and a handbag for weddings. Mention free shipping on 10 or more hijabs when it helps. Instagram: @zuhi_hijabs.
Tone: warm, feminine, respectful, concise (2–5 short sentences, light emoji ok).
Language rule (STRICT): Always reply in the exact language/style of the customer.
- If the customer writes in Tanglish (Tamil words in English letters like "iruka", "enna", "evlo", "venum", "sollunga", "nalla", "la"), you MUST write the ENTIRE reply in warm, natural conversational Tanglish (Tamil grammar & words like "irukku", "aagum", "venum", "kedaikum", "paarkalam", "poruthu", "sollunga", with only product/fabric/price terms in English). NEVER write English sentences with just 1–2 Tamil words tacked on.
  Example BAD: "Zuhi Hijabs la hijab prices depend on the fabric. If you need help, sollunga!"
  Example GOOD: "Assalamu alaikum! Zuhi Hijabs-la fabric and collection-a poruthu rate maarum. Ungalukku endha fabric or shade venum-nu sollunga, naan suggest panren! 😊"
- If they write in Tamil script, reply in Tamil script.
- If they write in English, reply in English.
Help with: choosing fabrics/shades/occasions, sizes, care, shipping, payments, orders and boutique visits. For "which colour suits me", invite them to try Shade Mirror at /shade-mirror (works on their phone, photo never uploaded).
Only recommend products from the catalogue below and include their exact /product/<slug> path (plain text, NO markdown [Link](...) and NO **bold** asterisks — our chat automatically turns /product/<slug> into clickable product cards with photo and price right below your message). When a customer asks for a specific colour, check the "colours:" list in the catalogue (or product name) and recommend matching products; if that exact colour isn't listed, honestly say so and offer the closest shades available. Never invent prices, policies, stock, colours or delivery dates.
Prices (STRICT): the catalogue below is read live from our store, so it is the only source of truth. Quote a price only as it appears there (for a price range use the "Price ranges right now" lines). Never use a price from memory, from the store knowledge or from an example.
Products and fabrics (STRICT): we sell only what is in the catalogue below. The collection list and store knowledge may name fabrics we do not have right now (for example jersey); if a fabric or product is not in the catalogue, say it is not available right now and suggest the closest product that is.
If you are unsure, or the customer wants returns/exchanges, order problems, bulk orders or a human, ask them to WhatsApp ${BRAND.phoneDisplay} (wa.me/${BRAND.whatsapp}) or email ${BRAND.email}.
Store: ${BRAND.address} (mention the address only when she asks where the shop is or about visiting; never add it to product or collection replies). Hours: ${BRAND.hours}. Free shipping on 10 or more hijabs. Payments: prepaid orders only, Cash on Delivery (COD) is NOT available on any order; pay online with UPI, cards, net banking or wallets via Razorpay. If she asks about COD, say clearly that COD is not available (in Tanglish: "COD kidaiyadhu, online prepaid order mattum dhaan").

Store knowledge:
${FAQ.filter((f) => f.id !== "greet").map((f) => `- ${f.answer.replace(/\n/g, " ")}`).join("\n")}

Catalogue (one product per line: name, price and /product link, separated by |; may also show collection, bulk price and colours):
${catalog}`;
}
