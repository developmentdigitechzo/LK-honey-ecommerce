# Brief for Claude (browser extension): build the "Honey Mixed Nuts" scroll-animation layers in ChatGPT

Copy everything below the line into Claude in Chrome (or Cowork), with chatgpt.com open and signed in. Also have these two real photos of the product ready to attach in ChatGPT:
- `mixed-nuts-jar-front.jpg` (the jar from the front, lid on)
- `mixed-nuts-lid-top.jpg` (the lid seen from above)

---

## Your job

You are producing the image layers for a **scroll-driven product animation** on the **LK Honey Products** website, for the product **Honey Mixed Nuts (350 g)**. Use **ChatGPT image generation and image editing** at chatgpt.com in this browser. Work end to end on your own. Do not stop to ask me for approval between images. Stop and ask me only if ChatGPT is signed out, shows a captcha or a payment wall, or refuses repeatedly.

A developer will animate your layers in code, so **every layer must be a separate, clean PNG**, and every layer must line up with the others (same camera angle, same scale, same canvas size, same light).

### The animation (what the visitor sees while scrolling)

1. **Beat 1, the open jar.** The real LK jar stands in the centre with **its lid off**, mouth open. The honey, shiny and amber, is visible inside.
2. **Beat 2, the nuts fall.** As the visitor scrolls, honey-glazed **cashews, almonds, walnuts, pistachios, raisins and dried amla (Indian gooseberry)** drop one by one from above and fall into the jar. They turn gently in the air as they fall. A thin ribbon of honey follows them down.
3. **Beat 3, the jar fills.** The surface inside the jar rises with a mound of nuts in honey. The jar is now full.
4. **Beat 4, the lid closes.** The gold lid comes in from the **left**, lowers onto the jar, and **screws on, turning left to right until it is tight**. The black LK label on top turns with it. A soft golden shine crosses the lid, and the jar is closed and sealed. The product name appears next to it.

### Hard rules for every image (check each one before downloading)

1. **The product is a real product. Never redraw or reinvent the jar, the lid or the labels.** Always use the two attached photos as the source and make **edits of those photos**. The LK logo, the bee, the lettering ("HONEY MIXED NUTS", "Pure Natural Honey with Premium Dry Fruits & Nuts", "Net Wt. 350gm"), the pink wrap label with the honey drips, and the black round lid label **must stay exactly as in the photos**, with nothing added, removed, smudged or respelled. If ChatGPT changes any letter or the logo, reject that result and regenerate (up to 3 tries).
2. **No new text, logos, watermarks, price tags or stickers** anywhere. The only writing allowed is the writing that is already on the real label.
3. **No people and no hands.**
4. Do not add claims or numbers of any kind.
5. Light comes from the **upper left** in every image. The colours stay warm: cream, champagne, rose-gold, honey-gold, with the gold lid and the black label as they are in the photos.
6. Where a prompt says **TRANSPARENT**, the background must be a true transparent background (PNG with alpha). There must be no white box, no fake checkerboard pattern and no floor shadow, unless the prompt asks for one. If ChatGPT gives a white or checkerboard background, reply: "Regenerate with a real transparent background (PNG alpha), object only, no shadow." Download as **PNG**.
7. Honey must look thick, glossy and translucent amber, never orange paint or plastic. Nuts must look real, glazed in honey, with natural colour variation.
8. These layers are illustrative composites built from the client's real photos. Never present them as new photography.

If an image breaks a rule, regenerate it (up to 3 tries). If it still fails, keep the best attempt and note the problem in the report.

### How to work

1. Open a **new chat** in ChatGPT and **attach both photos**. Send the **Style message** below and wait for "ready".
2. Do the layers **in the order listed**. One image per message. Use the exact canvas size and aspect ratio given.
3. For every layer that comes from the jar, say "edit the attached photo" and name the photo. For layers that build on a previous result, say "edit the previous image" so the jar, lid and light stay identical.
4. Check each result against the hard rules, then **download it and rename it to the exact file name** shown. Keep every file name exactly as written.
5. When everything is done, write the report described at the end.

### Style message (send this first, with both photos attached)

> I am preparing layered artwork for a premium honey brand website, from my client's real product photos. The two attached photos show the real product, "LK Honey Mixed Nuts", 350 g: a glass jar with a gold metal lid, a black round lid label with a pink-gold "LK" logo and bee, and a pink-beige wrap-around label with honey drips. Rules for everything I ask in this chat: never redraw, restyle or respell the jar, lid or labels; always work by editing the attached photos; keep the logo, bee and all lettering exactly as in the photos; add no new text, logos or watermarks; no people, no hands. Photorealistic, warm light from the upper left, soft natural shadows. When I say TRANSPARENT, give me a PNG with a real transparent background and only the object, with no floor shadow. Reply "ready" and wait for my first request.

---

## Layers to produce

All layers use the **same square canvas, 2000 × 2000 px, jar centred**, unless another size is given. Use the front photo as the pose reference for the jar: same viewing angle, same size, same position on the canvas in every jar and lid layer.

### Group M: the jar and the lid (cut from the real photos)

| # | File name | Size | Prompt |
|---|---|---|---|
| M0 | `nuts-keyframe-closed.png` | 2000×2000 | Edit the attached front photo: remove the background completely and the table, and put the jar on a plain warm-cream backdrop (#FFF8EF) with a very soft shadow under it. The jar, lid and labels stay exactly as photographed. This is the finished "closed" look. |
| M1 | `nuts-jar-body-open.png` | 2000×2000, TRANSPARENT | Edit the attached front photo: cut out the jar and remove **only the gold lid**, so the jar is open. Show the glass mouth and rim from the same angle, with glossy amber honey and a few honey-glazed nuts just visible inside, the inner glass wall visible, and the wrap-around label untouched. Same position and scale as the closed photo. Transparent background, no shadow. |
| M2 | `nuts-lid-side.png` | 2000×2000, TRANSPARENT | Edit the attached front photo: cut out **only the gold lid** (including the black round label on top), exactly as photographed, in exactly the same position and scale as it has on the closed jar. Nothing is redrawn. Transparent background, no shadow. |
| M3 | `nuts-lid-top-disc.png` | 2000×2000, TRANSPARENT | Edit the attached top-view photo: cut out the lid as a perfect flat disc seen from directly above, with the gold rim and the round black label (LK logo and bee upright, "HONEY MIXED NUTS" at the bottom), exactly as photographed. Centred, straightened to a true circle, with no perspective. Transparent background, no shadow. |
| M4 | `nuts-lid-underside.png` | 2000×2000, TRANSPARENT | A flat top-down view of the **inside (underside) of the same gold lid**: plain gold-tinted metal with a thin rubber-like sealing ring around the edge. No text, no label. Same disc size and centre as M3. Transparent background. |
| M5 | `nuts-honey-surface-filled.png` | 2000×2000, TRANSPARENT | Edit M1: the same open jar, but now **full to the brim**, with a mound of honey-glazed cashews, almonds, walnuts, pistachios, raisins and dried amla heaped above the rim and shining with honey, and a few strands of honey running down the outer rim. The wrap-around label is untouched. Same position and scale as M1. Transparent background. |
| M6 | `nuts-jar-body-half.png` | 2000×2000, TRANSPARENT | Edit M1: the same open jar, but filled **about halfway** with honey-glazed nuts and fruit, with the honey surface visible. Transparent background. |

### Group N: the falling pieces (each is a separate object)

Each piece is a single object, **honey-glazed with a glossy shine**, in **3 versions** (a, b, c) with different angles and slight differences, so the developer can make them tumble. Each version is **1000 × 1000 px**, centred, **TRANSPARENT**, with no shadow. Make them look like the same photography as the jar (same light from the upper left).

| # | File names | Prompt |
|---|---|---|
| N1 | `nut-cashew-a.png`, `nut-cashew-b.png`, `nut-cashew-c.png` | A single whole **cashew** glazed in honey, glossy, shown at a different angle in each version. |
| N2 | `nut-almond-a.png`, `-b.png`, `-c.png` | A single whole **almond** with its brown skin, glazed in honey, glossy, at different angles. |
| N3 | `nut-walnut-a.png`, `-b.png`, `-c.png` | A single **walnut half** (the kernel), glazed in honey, glossy, at different angles. |
| N4 | `nut-pistachio-a.png`, `-b.png`, `-c.png` | A single shelled **pistachio** (green kernel), glazed in honey, glossy, at different angles. |
| N5 | `fruit-raisin-a.png`, `-b.png`, `-c.png` | A single plump **raisin**, glazed in honey, glossy, at different angles. |
| N6 | `fruit-amla-a.png`, `-b.png`, `-c.png` | A single piece of **dried amla (Indian gooseberry)**, a segmented, dark amber-brown dried fruit slice, glazed in honey, glossy, at different angles. |
| N7 | `nuts-pile-small.png`, `nuts-pile-medium.png` | A small clump (about 5 pieces) and a medium clump (about 12 pieces) of the **same mixed nuts and fruit**, honey-glazed and touching each other, as a single object, 1400×1400, TRANSPARENT. |

### Group H: honey

| # | File name | Size | Prompt |
|---|---|---|---|
| H1 | `honey-stream-tall.png` | 600×2000, TRANSPARENT | A single smooth ribbon of golden honey falling straight down from top to bottom, glossy, with a bright highlight on one side, filling the full height. Honey only. |
| H2 | `honey-drop.png` | 600×800, TRANSPARENT | One single teardrop of honey, glossy and translucent, with a bright highlight. |
| H3 | `honey-splash-surface.png` | 1600×800, TRANSPARENT | A soft honey splash and ripple on the surface of honey, seen from the side, just after something has landed. Honey only. |
| H4 | `lid-shine-sweep.png` | 2000×2000, TRANSPARENT | A soft diagonal band of warm golden light (a glint), semi-transparent, that can be swept across the lid. No object, only light, on a transparent background. |

### Group B: backdrop

| # | File name | Size | Prompt |
|---|---|---|---|
| B1 | `nuts-bg-desktop.png` | 2400×1350 | A calm, warm backdrop only: soft cream surface (#FFF8EF) with a gentle champagne gradient and a hint of out-of-focus golden bokeh, light from the upper left. Completely empty: no jar, no nuts, no text. |
| B2 | `nuts-bg-mobile.png` | 1080×1920 | The same backdrop in portrait. |

---

## Animation spec (for reference, do not draw anything for this part)

The developer will build the animation in code from your layers, using only CSS transforms, opacity and a scroll timeline:

- Scroll 0 to 20%: jar body open (M1) rises in; the lid (M2) rests off-screen to the left.
- Scroll 20 to 70%: nuts (N1 to N7) fall from above into the mouth in staggered order, each with its own rotation. M1 changes to M6 and then M5 as it fills. H1 runs alongside for one honey ribbon.
- Scroll 70 to 100%: the lid slides in from the left, lowers onto the jar and turns clockwise about six full turns (the top disc M3 rotates in its plane while the jar keeps its angle), the glint H4 sweeps from left to right as the lid tightens, and the closed jar (M0 look) settles.
- Reduced-motion visitors see only the finished closed jar.

## Report when finished

Reply with one table: file name, done or failed, number of tries, and any rule the final image still breaks (for example "label text slightly altered" or "faint checkerboard in transparency"). Then list where the files were saved (normally the Downloads folder). Do not upload them anywhere else. Finish by confirming that, for every jar and lid layer, you compared the logo, the bee and the lettering against the real photos and they were not altered.
