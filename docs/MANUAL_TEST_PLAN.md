# LK Honey Products: Manual Test Plan (for testers)

Simple step-by-step checklist. You do not need to know code. Follow each step, compare what you see with **Expected**, and mark **Pass** or **Fail**.

| | |
|---|---|
| Website | https://lk-honey-poc.vercel.app |
| Admin panel | https://lk-honey-poc.vercel.app/admin/login |
| Admin email / password | Ask your lead (never type them in screenshots or bug reports) |
| Time needed | about 2 hours (Part 1 to 4 are about 75 minutes, Part 5 admin about 45 minutes) |

This is a **demo (POC)**. Some things are intentionally not live yet. They are listed in **Known limits** so you do not report them as bugs.

---

## Known limits (do NOT report these as bugs)

| Item | What you will see |
|---|---|
| Online payment (Razorpay) | Choosing "Pay online" shows: *"Online payment is not set up yet. Please contact us on WhatsApp to place your order."* This is expected. |
| WhatsApp messages | No real WhatsApp message is sent. Buttons only open a WhatsApp chat link. |
| Emails | No real emails are sent. |
| Honey Mixed Nuts | Has no price yet. It must NOT be buyable. It shows "Coming soon" and a WhatsApp enquiry button. |
| Reviews / ratings | None yet. The reviews area shows an honest empty message. |
| Delivery charge | Not finalised. The site says delivery charges will be confirmed on WhatsApp. |
| Admin dashboard numbers | Orders named "... (Demo)" with ids like `DEMO-0001` are sample data. |
| Product photos and jar artwork | Illustrative visuals. Label text on the artwork (like "350gm") is pending client confirmation. |

---

## Before you start

**Devices to use**
- Phone (any Android or iPhone), Chrome or Safari. This is the **most important** device.
- Laptop, Chrome. Optionally also Safari or Firefox.

**Your test data (use the same everywhere)**
- Name: `QA <your first name>` (example: `QA Ravi`)
- Mobile: `90000 0xxxx` (any 10 digits starting with 9, example `9000012345`)
- Email: `qa.<yourname>@example.com`
- Address: `1 Test Street, KTC Nagar`, Town `Tirunelveli`, PIN `627011`, State `Tamil Nadu`
- Write down every order number you create (format like `LK-261217-AB12CD`). Give the list to your lead at the end so they can clean up.

**One-time setup by your lead (ask them to do this first)**
- Admin > Settings > Payments: switch **Cash on delivery** ON. Without this you cannot place a test order.

**How to record results**
- Mark each row Pass or Fail. For every Fail, write a bug using the template at the end (with a screenshot).

---

# PART 1: Home page (phone first, then laptop)

| # | Do this | Expected | Result |
|---|---|---|---|
| 1.1 | Open the website on your phone | Page loads in a few seconds. LK logo and menu are visible. No broken images, no error text. | |
| 1.2 | Read the first screen (hero) | Headline: "Honey, the way it should taste." Two buttons are visible. Text is not cut off or overlapping the jar. | |
| 1.3 | Scroll slowly down through the hero | A bee flies to the honeycomb, honey flows into the jar, the jar fills, and the lid closes. Animation follows your scroll smoothly (no jumping or blank screen). | |
| 1.4 | Keep scrolling | The page continues normally after the hero. You are not stuck. | |
| 1.5 | Find the **Honey Mixed Nuts** story section and scroll through it | Nuts fall into the jar, the jar fills, the lid slides on and tightens. Text and jar do not overlap. | |
| 1.6 | Scroll to the bottom of the home page | You see the honey collection, flavour guide, brand story, gifting, contact and the footer. Nothing is cut off sideways. | |
| 1.7 | Turn phone sideways (landscape) at the top of the page | Headline and buttons are still readable. | |
| 1.8 | Repeat 1.1 to 1.6 on laptop | Same content, bigger layout, jar and honeycomb clearly visible. | |
| 1.9 | Look for the words "hijab" or "Zuhi" anywhere | Must NOT appear anywhere. | |

# PART 2: Shop and product pages

| # | Do this | Expected | Result |
|---|---|---|---|
| 2.1 | Open **Shop** from the menu | 4 products: Eucalyptus Honey, Wild Forest Honey, Kashmir Saffron Honey, Honey Mixed Nuts. All images load. | |
| 2.2 | Check prices | Eucalyptus from ₹750, Wild Forest from ₹850, Kashmir Saffron from ₹950 (500 g). Mixed Nuts shows no price or "Coming soon". | |
| 2.3 | Try search and category filters (Honey / Honey Mixed Nuts) and sorting | Results change correctly. An empty search shows a friendly "nothing found" message, not an error. | |
| 2.4 | Open **Eucalyptus Honey** | Large image, name, price, pack-size choice (500 g / 1 kg), quantity, **Add to cart** button. | |
| 2.5 | Switch pack size to 1 kg | Price changes: Eucalyptus ₹1,499 / Wild Forest ₹1,700 / Kashmir Saffron ₹1,900. | |
| 2.6 | Open **Honey Mixed Nuts** | No Add to cart. A WhatsApp enquiry button is shown. Tapping it opens WhatsApp with a ready message about Honey Mixed Nuts. | |
| 2.7 | On any honey page look for health claims, certificates, star ratings or reviews | None should be invented. Empty reviews state is fine. | |

# PART 3: Cart and checkout

| # | Do this | Expected | Result |
|---|---|---|---|
| 3.1 | On Eucalyptus Honey choose 500 g, quantity 2, tap **Add to cart** | A cart animation/feedback appears. Cart icon shows 2 items. | |
| 3.2 | Open the cart (drawer or Cart page) | Item, pack size, quantity 2, price ₹1,500 total. | |
| 3.3 | Increase to 3, decrease to 1, then remove the item | Totals update each time. After removing, you see an "empty cart" message with a Shop button. | |
| 3.4 | Add again: Eucalyptus 500 g x1 and Wild Forest 1 kg x1. Go to **Checkout** | Order summary shows both items and the correct total (₹750 + ₹1,700 = ₹2,450 before any delivery or discount). | |
| 3.5 | Leave every field empty and press the order button | Red messages appear next to required fields (name, mobile, address, city, PIN). The order is NOT placed. | |
| 3.6 | Enter PIN `123` | Message: "Enter a valid 6-digit PIN code." | |
| 3.7 | Enter a wrong mobile (like `123`) and a wrong email (like `abc`) | Clear error messages. | |
| 3.8 | Look at the two WhatsApp tick boxes | Both are **unticked** by default. | |
| 3.9 | Fill the form with your test data. Payment method **Cash on delivery**. Press **Place order** | Button shows progress, then the Order confirmation page opens with an order number (like `LK-261217-AB12CD`). Write the number down. | |
| 3.10 | On the confirmation page, check items and total | Matches what you ordered. Delivery note says charges will be confirmed on WhatsApp. | |
| 3.11 | Press browser Back, then try to place the same order again quickly (double tap) | You must NOT get two identical orders from one double tap. | |
| 3.12 | Start a new order, choose **Pay online**, press Pay | Expected limit: shows "Online payment is not set up yet..." with a WhatsApp button. No money is taken. | |
| 3.13 | Add Honey Mixed Nuts to cart through any way you can find | Should not be possible. If it is, report as High bug. | |

# PART 4: Track order, contact, policies

| # | Do this | Expected | Result |
|---|---|---|---|
| 4.1 | Open **Track order**. Enter your order number and your mobile number | Order status shows progress: Placed, Processing, Packed, Shipped, Delivered. Current step is highlighted. | |
| 4.2 | Try the same order number with a different mobile or email | Not found / cannot show the order (privacy check). It must not show your order. | |
| 4.3 | Enter a wrong order number | Friendly "not found" message with Try again. | |
| 4.4 | Open **Contact**, submit the form with your test data | Success message. (Check later in Admin > Messages, Part 5.) | |
| 4.5 | Submit the contact form empty | Errors shown, form not sent. | |
| 4.6 | Footer: subscribe to the newsletter with `qa.<yourname>.news@example.com` | Success message. Subscribing the same email again does not break anything. | |
| 4.7 | Open About, Shipping policy, Refund policy, Privacy policy, Terms | Each page opens, readable, no placeholder or broken text. Pending items are marked as pending, not invented. | |
| 4.8 | Type a wrong address like `/abc123` after the website name | A friendly "page not found" page with a way back home. | |
| 4.9 | **Phone only:** run Part 1 to 4 once more on a small phone if you have one | No sideways scrolling, buttons are easy to tap, nothing hidden behind the bottom bar. | |

---

# PART 5: Admin panel (phone and laptop)

Open the admin link. On phone, the bottom bar has Home, Orders, Products, Customers, More.

| # | Do this | Expected | Result |
|---|---|---|---|
| 5.1 | Login with a **wrong** password | Error message. You stay on the login page. | |
| 5.2 | Login with the correct details (from your lead) | Dashboard opens. | |
| 5.3 | Look at the dashboard | Cards: Revenue, Orders, Average order, Today's revenue, To pack. Lists of recent orders. Numbers include sample "(Demo)" orders. Nothing overlaps on phone. | |
| 5.4 | Open **Orders** | Many sample orders. A **Demo data** banner is shown. Your test order(s) are at the top. | |
| 5.5 | Open your test order | Customer name, address, items, total, payment method "Cash on Delivery" are correct. | |
| 5.6 | Change status step by step: Processing, then Packed, then Shipped (add a tracking id like `TEST123`), then Delivered | Each change saves. | |
| 5.7 | Go back to the website **Track order** with your order number | The tracker shows the new status and tracking info. | |
| 5.8 | Orders filters/search | Filtering by status and searching by order number works. | |
| 5.9 | Open **Customers** | Your test customer appears. Notes and tags can be added. | |
| 5.10 | Open **Messages** | The contact message you sent in 4.4 is here. | |
| 5.11 | Open **Subscribers** | Your newsletter email from 4.6 is here. | |
| 5.12 | **Products:** open the list | 4 LK products. | |
| 5.13 | Add a new product `ZZ Test Product`, price 100, keep it as Draft/hidden | It is saved. It does NOT appear on the website Shop page. | |
| 5.14 | Publish it | It now appears on the Shop page with the right price. | |
| 5.15 | Hide/unpublish it again (or delete it) | It disappears from the website. | |
| 5.16 | Open **Inventory** (under Products) | Stock list loads. Editing a stock number saves. Leave real products unchanged. | |
| 5.17 | **Coupons:** create `QATEST10`, Percent 10, Active, Minimum order 500 | Saved and listed as Active. | |
| 5.18 | On the website put honey in cart, type `QATEST10` in the **Coupon code** box (cart or checkout) | 10 percent discount applied correctly. A fake code like `WRONG99` shows a clear error. | |
| 5.19 | Back in admin, switch `QATEST10` off or delete it | Website no longer accepts it. | |
| 5.20 | Open **Settings** | Store details, delivery, payments, email sections load. Do not change real values (phone, email, address). | |
| 5.21 | Open the other admin pages (Banners, Reviews, Blog, Popups, Automations, WhatsApp, Team, Audit) | Each page opens without an error. Automations page lets you see message templates (nothing is actually sent). | |
| 5.22 | Log out | You return to the login page. Pressing Back does not show admin pages again. | |
| 5.23 | Without logging in, open `/admin/dashboard` | You are sent to the login page. | |

---

# PART 6: Quick extra checks

| # | Do this | Expected | Result |
|---|---|---|---|
| 6.1 | Turn on your phone setting "Reduce motion" (or "Remove animations") and open the home page | Animations are calm or static, page is still fully usable. | |
| 6.2 | Turn off WiFi/data while on the shop page, tap a product | A clear error or offline message, not a blank white page. | |
| 6.3 | Refresh the page in the middle of checkout | Your cart is still there. | |
| 6.4 | Zoom text larger in browser settings | Page is still usable. | |

---

# When you finish

1. Send your lead: the filled Result column, all bug reports, and the list of order numbers you created.
2. Do not keep the admin password in notes or chat.

# Bug report template (copy for each bug)

```
Title: (short, e.g. "Cart total wrong after removing item")
Test number: (e.g. 3.3)
Device and browser: (e.g. iPhone 13, Safari)
Steps to reproduce:
 1.
 2.
Expected:
Actual:
Screenshot or screen recording: attached
Severity: Critical / High / Medium / Low
```

| Severity | Meaning | Example |
|---|---|---|
| Critical | Cannot continue or data wrong or leaked | Cannot place order, another person's order visible |
| High | Main feature broken | Wrong price, Mixed Nuts can be bought |
| Medium | Works but looks or behaves wrong | Text overlaps on phone, wrong message |
| Low | Small polish | Spelling, spacing |
