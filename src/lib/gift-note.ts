/**
 * Optional gift note a shopper can add at checkout. It is stored on the order's `notes` (visible to the shop team
 * only, never returned by the customer order views) so it can be written on a card.
 */
export const GIFT_NOTE_MAX = 300;

export type GiftNoteResult = { ok: true; note: string | undefined } | { ok: false; error: string };

/** Validates and cleans a gift note. Missing / empty = no note. Anything that is not a string, or too long, is refused. */
export function parseGiftNote(raw: unknown): GiftNoteResult {
  if (raw === undefined || raw === null || raw === "") return { ok: true, note: undefined };
  if (typeof raw !== "string") return { ok: false, error: "The gift note must be text." };
  // eslint-disable-next-line no-control-regex
  const cleaned = raw.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "").replace(/\s+/g, " ").trim();
  if (!cleaned) return { ok: true, note: undefined };
  if (cleaned.length > GIFT_NOTE_MAX) return { ok: false, error: `Please keep the gift note under ${GIFT_NOTE_MAX} characters.` };
  return { ok: true, note: cleaned };
}

/** The line stored in the order notes. */
export const giftNoteLine = (note: string) => `Gift note: ${note}`;
