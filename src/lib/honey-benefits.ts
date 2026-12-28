/**
 * What the site says about honey and wellbeing. ONE place, so the client's FSSAI adviser can review it in one read.
 *
 * Rules: facts about honey in general, each backed by a source below. Never that honey (or an LK product) prevents,
 * treats or cures anything, never a lab value for an LK jar, and the two cautions always travel with the benefits.
 */
export interface HoneyBenefit {
  title: string;
  text: string;
}

export const HONEY_BENEFITS: HoneyBenefit[] = [
  { title: "Quick energy", text: "Honey is mostly glucose and fructose, simple sugars your body can use quickly. Good before a walk or a long morning." },
  { title: "Plant antioxidants", text: "Honey carries small amounts of polyphenols from the flowers bees visit. Darker honeys tend to have more." },
  { title: "No fat", text: "Honey has practically no fat, so a spoon on toast or curd adds sweetness and nothing heavy." },
  { title: "An old home habit", text: "A spoon in warm water or with ginger has been part of South Indian kitchens for generations." },
];

export const HIBISCUS_BENEFIT: HoneyBenefit = {
  title: "Hibiscus colour",
  text: "The deep red comes from anthocyanins, the antioxidant pigments also found in berries.",
};

export const HONEY_CAUTION =
  "Honey is still a sugar, so enjoy it in small amounts. Never give honey to a baby under 1 year. If you have diabetes or a pollen allergy, ask your doctor first. This is general food information, not medical advice.";

export const HONEY_SOURCES = [
  { label: "Honey nutrition per 100 g, from USDA data", href: "https://getfoodfacts.com/food/honey-169640" },
  { label: "Polyphenols in honey: a review (2024)", href: "https://www.ncbi.nlm.nih.gov/pmc/articles/PMC11477350/" },
  { label: "Honey colour and antioxidants: a review (2025)", href: "https://pmc.ncbi.nlm.nih.gov/articles/PMC12383161/" },
  { label: "Hibiscus: a phytochemical review", href: "https://pubmed.ncbi.nlm.nih.gov/25038696/" },
  { label: "Why babies under 1 should not have honey", href: "https://www.cdph.ca.gov/Programs/cls/idld/ibtpp/Pages/When-to-Avoid-Honey.aspx" },
];
