# Natural photo prompts (ChatGPT / any image tool)

Client feedback: the homepage feels artificial. The fix on the image side is **real-photo-style backdrops** under the existing animated layers.
Image generation was blocked from the build environment (Gemini image quota is 0 on the free key; ElevenLabs free tier was busy), so these are to be made by hand and dropped in.

Use in every prompt: **no text, no logos, no labels, no people, no hands; any glass jar completely blank.** AI visuals stay "illustrative", never presented as photos of the real LK packaging.

| # | Where it goes | Size / ratio | Replace file or admin slot |
|---|---|---|---|
| 1 | Hero backdrop, desktop | 1600x901 (16:9) | `public/images/hero/bg-desktop.webp` |
| 2 | Hero backdrop, mobile | 900x1597 (9:16) | `public/images/hero/bg-mobile.webp` |
| 3 | Brand story photo | 4:5 | Admin → Site images → `home_story_image` |
| 4 | Gifting photo | 1:1 | Admin → Site images → `home_gifting_image` |

Do **not** use the admin `home_hero_desktop/mobile` slots for the backdrop: those replace the whole scroll animation.

## 1. Hero backdrop, desktop
Photorealistic editorial photograph, 16:9. Rustic aged wooden table in the lower third with a soft natural linen cloth, softly blurred sunlit garden with eucalyptus and wild flowers behind, warm golden-hour window light from the upper left, shallow depth of field, subtle film grain. The left half is calm soft cream-gold bokeh (a headline sits there). Table surface at bottom right is empty and clear (the animated jar sits there). A tiny eucalyptus sprig at the far right edge. No jar, no honeycomb, no people, no text.

## 2. Hero backdrop, mobile
Same scene in 9:16 portrait. Top 45% soft cream-gold bokeh (headline), jar area in the lower 40% is an empty warm wooden table with light linen, eucalyptus sprig at the bottom right corner. No jar, no people, no text.

## 3. Brand story
Photorealistic 4:5. A wooden frame of golden honeycomb on a weathered table, honey slowly dripping from a wooden dipper beside it, warm window light, blurred green leaves, shallow depth of field, film grain. No people, no hands, no text.

## 4. Gifting
Photorealistic 1:1. Three completely blank unlabelled glass jars of golden honey tied with natural jute twine and small dried flowers, on kraft paper with a linen ribbon, rustic wooden table, warm window light, plain cream blurred background. No text.

## Drop-in steps
1. Export 1 and 2 as WebP at the exact sizes above, overwrite the two files in `public/images/hero/`.
2. Upload 3 and 4 in Admin → Site images.
3. Check the hero at 375px and 1280px: headline readable on the left, jar sitting on the table at the right. If the headline is hard to read, raise the veil in `src/components/home/hero-scroll.css` (`.lk-hs-veil`).
