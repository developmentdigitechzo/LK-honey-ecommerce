# Client pending information: LK Honey Products

Client contact: Kishore, +91 90806 29743, kishoremadhuram@gmail.com, KTC Nagar, Tirunelveli.
Rule: nothing in this list may be invented. Until answered, the site uses the default shown and the item stays configurable.

## Pending items

| # | Item | Why needed | Where it plugs in | Default until answered |
|---|---|---|---|---|
| 1 | Domain name (and who controls DNS) | SSL, canonical URLs, sitemap, emails, WhatsApp links, Razorpay webhook URL | `NEXT_PUBLIC_APP_URL`, `src/config/brand.ts`, Vercel domain settings | Staging `*.vercel.app` URL, `noindex` |
| 2 | Google account (for Analytics, Search Console, Business Profile) | GA4 property, Search Console verification, Google Business Profile link | `NEXT_PUBLIC_GA_ID`, `brand.ts` GBP URL | No analytics; no GBP link |
| 3 | Brand colour confirmation (honey amber/gold palette from logo) | Final theme tokens | `src/theme/` lk-honey Astryx theme | Palette sampled from the logo, marked provisional |
| 4 | Honey Mixed Nuts: price, sizes (350 g confirmed?), variants | Cannot sell without price | Product seed / admin Products | Enquiry-only, "Enquire on WhatsApp", not purchasable |
| 5 | Stock quantity per product and size | Out-of-stock handling and low-stock alerts | Admin Products > variant stock | Stock "not tracked" (always available) |
| 6 | GST: are prices inclusive? GSTIN and rate | Invoice, checkout wording, tax lines | `brand.ts` (GSTIN), pricing settings, invoice email | Prices shown as listed, no tax wording |
| 7 | Real product photos (all sizes, jar, label, lifestyle) | PDP, shop, ads | `public/images/lk/products/` or admin upload | Illustrative AI visuals only (clearly generic, no fake packaging) |
| 8 | Lab/purity certificates and test reports | Trust section, FSSAI-safe claims | PDP "Quality" tab, `public/docs/` | Section hidden; no purity claims |
| 9 | FSSAI licence number and GSTIN | Legal footer, labels, invoices | `brand.ts`, footer, policy pages | FSSAI received 28 Dec 2026 (label file) and shown; GSTIN not shown |
| 10 | Payments: online-only or COD allowed (and COD charge/limits) | Checkout options, server rules | `brand.ts` `codEnabled`, checkout | Online (Razorpay test mode) only, COD off |
| 11 | Razorpay account and KYC status | Live payments | Env: `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | Test keys only; no live payments |
| 12 | Delivery area (all India or selected states), charges, free-shipping threshold, delivery time, courier | Shipping calculation, delivery promise text | Admin Settings > Shipping, `brand.ts` | Placeholder flat fee in admin, "delivery details on confirmation" text |
| 13 | Return/refund/cancellation policy (honey is food: usually no returns except damaged/wrong) | Policy pages | `/shipping-policy`, `/refund-policy`, `/terms` | Draft clearly marked "to be confirmed", not published |
| 14 | Social media handles (Instagram, Facebook, YouTube) | Footer links, schema `sameAs` | `brand.ts` socials | No social icons shown |
| 15 | Language: English only or English + Tamil | Content volume, routing, fonts | `brand.ts` locale, i18n setup | English only |
| 16 | Reference websites the client likes | Design direction | Design system notes | Premium minimal honey brand style |
| 17 | Who manages orders and by which channel (WhatsApp, email, admin panel); order alert number/email | New-order notifications, admin accounts | Env `WHATSAPP_*`, SMTP, admin team users | Alerts to kishoremadhuram@gmail.com and +91 90806 29743 once SMTP/WhatsApp is configured |
| 18 | Official logo files (SVG/PNG, light and dark) | Header, favicon, emails, invoices | `public/brand/`, `brand.ts` logo paths | Text lockup "LK - Honey & Honey Mixed Nuts" |
| 19 | Business address and map pin for Contact page; shop timings | Contact page map, schema | `brand.ts` address, geo | Full address and PIN received 28 Dec 2026 (label file); map pin and timings pending |
| 20 | Email sender (SMTP account or domain email) | Order confirmation emails | SMTP env / Admin Settings | Emails not sent |
| 21 | WhatsApp: Business API approval vs plain click-to-chat | Automated WhatsApp order confirmation | `WHATSAPP_*` env, gateway choice | Floating click-to-chat button only; no automated messages |
| 22 | Google Business Profile URL (later) | Local SEO | `brand.ts` | Not shown |
| 23 | Meta Pixel ID (only if running ads) | Ad tracking | `NEXT_PUBLIC_META_PIXEL_ID` | Disabled |
| 24 | Owner photo/story and brand story text (if wanted) | About page | About page content | Short neutral text, flagged for approval |
| 25 | Assets already received: 3 description images (IMG_2291 to IMG_2293.PNG) and Kishore's 47-second voice note | May contain product descriptions, pricing or requirements | Content, catalogue copy | Not yet processed: images need to be opened and the voice note transcribed before any final content decision |

## Ready-to-send WhatsApp message (English)

Hello Kishore, this is the Digitechzo team working on the LK Honey Products website. The site is taking shape and we need a few details from you to finish it. You can reply in one message or one by one, whichever is easier.

1. Do you already have a website domain name (for example lkhoney.in)? If not, should we suggest and buy one for you?
2. Which Google email should we use for Google Analytics and Google Business Profile?
3. Please confirm the main brand colours (we are using honey gold and amber from your logo).
4. Honey Mixed Nuts 350 g: what is the price? Are there any other pack sizes?
5. How many jars of each honey (500 g and 1 kg) do you have in stock right now?
6. Are your prices inclusive of GST? Please share your GSTIN.
7. Please send clear photos of each product (jars, labels, 500 g and 1 kg) and any lab or purity certificates you have.
8. Should customers pay online only (UPI/cards), or do you also want Cash on Delivery?
9. Do you have a Razorpay account? We will need it for online payments (business PAN and bank details are needed for approval).
10. Which areas will you deliver to, what delivery charge should we keep, how many days does delivery take, and which courier do you use?
11. What is your return or replacement policy (for example only for damaged or wrong items)?
12. Please share your Instagram, Facebook and YouTube page links.
13. Should the website be in English only, or English and Tamil?
14. Are there any websites you like and want us to take inspiration from?
15. Who will manage new orders, and should we send order alerts to WhatsApp +91 90806 29743, to kishoremadhuram@gmail.com, or both?
16. Please also resend your logo as a file (PNG or SVG), and confirm the shop address and timings for the Contact page.
17. Honey Mixed Nuts: exactly which nuts and dry fruits go in the jar? The site now says "usually set in honey", not "in your jar", until you confirm.
18. Hibiscus honey: is it on sale now? Please send its exact name, pack sizes, prices, stock, ingredients and a photo.
19. Health benefits: the site shows general honey facts with sources (`src/lib/honey-benefits.ts`). Please have your FSSAI consultant approve this wording before launch, and send any claims specific to your honey.

Thank you, Kishore. We will keep the site private until you approve everything.

## Received 28 Dec 2026: final label file (`LK Label Designs.cdr.pdf`, 4 pages)

Used on the site: FSSAI Lic. No. 22425586000245, address with PIN 627011, tagline, lid seals, label artwork, and the
Honey Mixed Nuts ingredients (cashew, almond, pumpkin seeds, black raisin, dry kiwi, date, fig). Walnut, pistachio and
amla were removed from the site because the label does not list them.

Not used on the site (claims that need proof or FSSAI adviser review): "Certified Organic", "Raw & Unpasteurized",
"Boosts Immunity", "Rich in Antioxidants", "Promotes Digestive Health", nutrition tables.

Ask Kishore before the labels are printed:
1. All three honeys list the ingredient "Certified Organic Forest Honey", also Eucalyptus and Saffron. Saffron is not listed as an ingredient.
2. The pure honey labels say "Nutrient-Rich Blend of Premium Nuts" under Health Benefits (copied from the nuts label).
3. Every honey label says 1.200 kg. The site sells 500 g and 1 kg.
4. Which Honey Mixed Nuts label is final: black with flowers, or cream with dripping honey?
5. Eucalyptus protein reads "0.3-.06g". "Arunchalapuram" may be a spelling mistake for "Arunachalapuram".
6. Is there a certificate for "Certified Organic"?
7. Second phone number on the label: +91 90255 76291. Show it on the site?

The jar pictures on the site still carry the earlier label design; replace them with photos of the final jars.
