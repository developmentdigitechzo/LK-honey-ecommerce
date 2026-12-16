# Brief for Claude (browser extension): generate LK Honey images in ChatGPT

Copy everything below the line into Claude in Chrome (or Cowork), with chatgpt.com open and signed in.

---

## Your job

You are producing the image assets for the **LK Honey Products** website (a premium honey brand from Tirunelveli). Use **ChatGPT image generation** at chatgpt.com in this browser. Work end to end on your own: do not stop to ask me for approval between images. Stop and ask me only if ChatGPT is signed out, shows a captcha or payment wall, or refuses repeatedly.

You will produce:
- **Part A:** layered artwork for a **scroll-driven hero animation**. A honeybee flies in and lands on a honeycomb, and honey flows from the comb straight down into a glass jar. A developer will animate these layers in code, so every layer must be a separate, clean image.
- **Part B:** 7 still images for the shop.

### Hard rules for every image (check each one before downloading)

1. **No text** anywhere: no words, letters, numbers, watermarks, logos or brand names.
2. **No labels on jars.** Every jar is plain blank glass. Never draw a lid label, sticker or tag with writing.
3. **No people and no hands.**
4. These are illustrative visuals. Never try to copy a real product's packaging.
5. Photorealistic editorial food photography. Warm golden light from the **upper left** in every image. Palette: warm cream #FFF8EF, champagne #D9B995, rose gold #C9A080, honey gold #D9A441, near-black #151619 as accents only.
6. Where a prompt says **TRANSPARENT**: the background must be truly transparent (PNG with alpha). There must be no white box, no fake checkerboard pattern, and no cast shadow on the floor unless asked. If ChatGPT gives a white or checkerboard background, reply: "Regenerate with a real transparent background (PNG alpha), object only." Download as **PNG**.
7. Honey must look like real honey: thick, glossy, translucent amber with highlights, not orange paint or plastic.

If an image breaks a rule, regenerate it (up to 3 tries). If it still fails, keep the best attempt and note the problem in the report.

### How to work

1. Open a **new chat** in ChatGPT. First send the **Style bible** message below and wait for its reply.
2. Generate the **style key frame (A0)** first. Then, for each later image in the same chat, say: "Match the lighting, colour and realism of the key frame."
3. Ask for **one image per message**, in the order listed. Use the exact aspect ratio or size given.
4. Check the image against the rules. Then download it and **rename it to the exact file name** given (e.g. `hero-bee-sheet.png`).
5. Where a prompt says **"edit the previous image"**, use ChatGPT's edit or "use this image" flow on the named image. That keeps the jar or bee identical between layers.
6. When everything is done, write the **report** described at the end.

### Style bible (send this first)

> I'm creating layered artwork for a premium honey brand website. All images in this chat must share one look: photorealistic editorial food photography, warm golden light coming from the upper left, soft natural shadows, shallow depth of field, a calm, luxurious, natural feel. Palette: warm cream, champagne, rose-gold, honey-gold, with near-black only as small accents. Strict rules for every image: no text, no letters, no numbers, no logos, no watermarks, no labels or stickers on any jar (jars are plain blank glass), no people, no hands. Honey always looks thick, glossy and translucent amber. When I say TRANSPARENT, give a PNG with a real transparent background and only the object, no floor shadow. Reply "ready" and wait for my first request.

---

## Part A: hero scroll animation layers

The animation tells a story in three beats as the visitor scrolls:
1. A honeybee flies in from the left along a curve towards a honeycomb at the upper right.
2. The bee lands on the comb, and a drop of honey swells at the comb's lower edge.
3. A ribbon of honey flows straight down from the comb into a blank glass jar below it. The jar fills, and the headline appears in the empty cream space on the left.

| # | File name | Size / ratio | Prompt |
|---|---|---|---|
| A0 | `hero-keyframe-desktop.png` | 16:9, landscape, highest resolution | Style key frame (the finished scene). On a soft warm-cream backdrop with natural linen texture and gentle golden bokeh: a hanging piece of natural wild honeycomb at the upper right, a honeybee resting on its top edge, and a smooth unbroken ribbon of golden honey falling from the comb's lower edge straight down into an open, plain, unlabelled glass jar standing at the lower right, about two-thirds full of honey. A few eucalyptus leaves blurred in the foreground at the bottom right. The whole left 45% of the frame is calm, empty cream space for a headline. |
| A1 | `hero-keyframe-mobile.png` | 9:16, portrait | Same scene as the key frame, recomposed for a phone in portrait: the honeycomb near the upper middle, the honey ribbon falling down the centre, the jar in the lower third. The top 30% is calm, empty cream space for a headline. Match the key frame exactly in light and colour. |
| A2 | `hero-bg-desktop.png` | 16:9 | The background only from the key frame: soft warm-cream backdrop, natural linen texture, gentle golden bokeh, light from the upper left. Completely empty: no comb, no bee, no jar, no honey, no leaves. |
| A3 | `hero-bg-mobile.png` | 9:16 | The same empty background as A2, in portrait. |
| A4 | `hero-honeycomb.png` | 1:1, TRANSPARENT | A single hanging piece of natural wild honeycomb, the same one as in the key frame, seen from the front, slightly angled. The cells are capped and glistening, with honey visible in some open cells. The lower edge is wet and glossy. Object only, transparent background, nothing attached above it. |
| A5 | `hero-honeycomb-drip.png` | 1:1, TRANSPARENT | Edit the previous image (A4): keep the honeycomb identical, and add one plump, glossy honey drop swelling from the centre of its lower edge, about to fall. Transparent background. |
| A6 | `hero-bee-sheet.png` | 3:1 wide, TRANSPARENT | A sprite sheet of the SAME realistic honeybee in three poses, side by side, evenly spaced, at exactly the same size and scale, all facing right. Left: in flight with wings raised high. Middle: in flight with wings swept low. Right: landed and standing, wings folded along its back. Sharp detail, fine translucent wings, golden fuzz. Transparent background, no shadow. |
| A7 | `hero-bee-flight.png` | 1:1, TRANSPARENT | The same honeybee as the sprite sheet, single large image, in flight facing right with wings slightly blurred by motion, three-quarter view. Transparent background. |
| A8 | `hero-bee-landed.png` | 1:1, TRANSPARENT | The same honeybee standing with wings folded, three-quarter view from slightly above, as if perched on the top edge of a honeycomb. Transparent background. |
| A9 | `hero-jar-empty.png` | 3:4 portrait, TRANSPARENT | A plain, open, unlabelled clear glass jar with no lid, standing upright, front view with a slight three-quarter angle, empty and clean, with warm highlights on the glass from the upper left. Absolutely no label, sticker, text or embossing. Transparent background, no floor shadow. |
| A10 | `hero-jar-full.png` | 3:4 portrait, TRANSPARENT | Edit the previous image (A9): keep the jar exactly identical in shape, size, angle and position, but fill it about 85% with glossy golden honey that glows where the light passes through. Transparent background. |
| A11 | `hero-honey-stream.png` | 1:4 tall portrait, TRANSPARENT | A single thin, smooth, continuous ribbon of golden honey falling straight down from top to bottom, glossy with a bright highlight along one side, slightly twisting, filling the full height of the image. Honey only, transparent background. |
| A12 | `hero-honey-pool.png` | 2:1 wide, TRANSPARENT | Close view of honey landing on the surface of honey inside a jar mouth: the falling ribbon folding into soft glossy coils on the surface. Seen from the side at the jar rim level. Honey only, transparent background. |
| A13 | `hero-honey-drop.png` | 1:1, TRANSPARENT | One single falling teardrop of golden honey, glossy and translucent, with a bright highlight. Transparent background. |
| A14 | `hero-foreground-leaves.png` | 16:9, TRANSPARENT | A few eucalyptus leaves and a small sprig of wild blossoms, softly out of focus (foreground bokeh), placed only at the bottom-right corner. The rest of the image is fully transparent. |
| A15 | `hero-pollen.png` | 1:1, TRANSPARENT | Scattered tiny glowing golden pollen specks and soft light particles, very sparse, of varied sizes. Transparent background. |

---

## Part B: shop stills

Add this sentence to the end of each prompt: "Photographic editorial style, warm golden light, cream and honey-gold palette. No text, no logos, no labels; glass jars blank and unlabelled. No people, no hands."

For the four product images, keep the backdrop, camera angle, jar size and lighting identical, so they look like one set in the shop grid.

| # | File name | Ratio | Prompt |
|---|---|---|---|
| B1 | `hero-desktop.png` | 16:9 | Honey dripping from a wooden dipper into a blank glass jar on natural linen, eucalyptus sprig, subject right of centre, empty cream space on the left for a headline. |
| B2 | `hero-mobile.png` | 4:5 | Same scene in portrait, jar and drip in the lower two thirds, clean cream space at top. |
| B3 | `lk-eucalyptus-honey.png` | 1:1 | Blank glass jar of golden honey with fresh eucalyptus leaves beside it, plain cream backdrop. |
| B4 | `lk-wild-forest-honey.png` | 1:1 | Blank glass jar of darker amber honey with wild forest flowers beside it, same cream backdrop and lighting. |
| B5 | `lk-kashmir-saffron-honey.png` | 1:1 | Blank glass jar of golden honey with saffron threads scattered beside it, same backdrop and lighting. |
| B6 | `lk-honey-mixed-nuts.png` | 1:1 | Glass bowl of almonds, cashews and walnuts glazed in honey, same backdrop and lighting. |
| B7 | `gifting-banner.png` | 21:9 wide | Blank jars with ribbon and kraft paper, gift arrangement, empty space for text. |

---

## Report when finished

Reply with a table: file name, done or failed, number of tries, and any rule the final image still breaks (e.g. "faint text on jar rim"). Then list where the files were saved (normally the Downloads folder). Do not upload them anywhere else.
