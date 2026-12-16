/**
 * Store times are shown in Indian Standard Time. Vercel servers run in UTC, so a plain
 * toLocaleString() on the server printed times 5½ hours behind (10:09 am instead of 3:39 pm).
 */
export const STORE_TZ = "Asia/Kolkata";

const toDate = (d: Date | number | string) => (d instanceof Date ? d : new Date(d));

/** e.g. "Nov 23, 2026, 3:39 PM" (orders) */
export function fmtOrderDate(d: Date | number | string = new Date()): string {
  return toDate(d).toLocaleDateString("en-US", {
    timeZone: STORE_TZ,
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

/** e.g. "23 Nov 2026, 3:39 pm" (inquiries) */
export function fmtMessageDate(d: Date | number | string = new Date()): string {
  return toDate(d).toLocaleDateString("en-IN", {
    timeZone: STORE_TZ,
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

/** e.g. "Nov 23, 2026" (joined dates) */
export function fmtShortDate(d: Date | number | string = new Date()): string {
  return toDate(d).toLocaleDateString("en-US", { timeZone: STORE_TZ, month: "short", day: "numeric", year: "numeric" });
}
