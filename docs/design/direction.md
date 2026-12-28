# LK Honey: design direction (Dec 2026)

Client and founder feedback: "too artificial", "neon", "smells of AI", "make it natural, organic, premium, and like an app on the phone".

1. **Personality:** natural, calm, exact.
2. **World:** the forest edge the honey comes from (bark, leaf shade, running water, amber in glass) and the botanical line drawings on LK's own jar label.
3. **Type:** one family, Anek (an Indian type family, with a matching Tamil). H1 `lk-display-1`, H2 `lk-display-2`, H3 band/panel `lk-display-3`, small panel `lk-display-4`, product names `lk-card-title`. One H1 a page, no skipped levels.
4. **Colour:** rice white page (`bg-cream`), white surfaces, leaf-black text (`text-ink`), deep leaf for dark areas (`bg-ink`), pale leaf tint `var(--lk-leaf-tint)`, honey amber for the ONE main action on a screen. Hibiscus red (`--lk-hibiscus`) belongs to hibiscus honey only.
5. **Shape:** 14px containers, 10px controls. Prefer space, alignment and a hairline over a card. Shadows only on things that float (sheets, bars).
6. **Signature:** the honey bench on the homepage: pick a honey, tap what goes with it, watch it happen in the jar.

## Never
- Saturated green, glow, blurred light-spot backgrounds, gradient washes, honeycomb wallpaper
- A small label above every heading; ALL-CAPS tracked labels; one coloured or italic word in a heading
- Icon in a tinted circle beside every line; the same card repeated for everything; an arrow on every button
- Health claims, made-up numbers, reviews or ingredients

## Phone rules (most visits)
- Main action in the bottom third, in a bar above the tab bar where a page has one main action
- Choices open as bottom sheets, not centred dialogs or top menus
- 48px targets, 8px apart; press feedback under 100ms; no hover-only information
- 390px first, then 360, 768, 1366. No sideways page scroll, nothing covered by a floating button

## Motion (each one reports a real change)
| Moment | What moves |
|---|---|
| Home hero, nuts story | Existing scroll stories, sequence unchanged |
| Tap an ingredient | It drops into the jar and is counted |
| Add to cart | A bee carries the jar to the cart, cart count bumps, button says Added |
| Order status | Bee packs, flies the parcel, lands it at the door (delivered only) |
All 100 to 400ms except the stories; all off under reduced motion.
