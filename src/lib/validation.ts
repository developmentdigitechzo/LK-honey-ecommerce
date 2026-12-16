import { CustomerDetails } from "@/types";
import { canonicalState } from "./shipping";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Validates and normalises the shopper details sent with an order. */
export function validateCustomerDetails(
  raw: any
): { ok: true; customer: CustomerDetails } | { ok: false; error: string; code?: string } {
  const fullName = typeof raw?.fullName === "string" ? raw.fullName.trim() : "";
  const email = typeof raw?.email === "string" ? raw.email.trim() : "";
  if (typeof raw?.phone === "string" && raw.phone.length > 20) return { ok: false, error: "Please enter a valid 10-digit mobile number." };
  const phone = typeof raw?.phone === "string" ? raw.phone.replace(/\D/g, "").slice(-10) : "";
  const address = typeof raw?.address === "string" ? raw.address.trim() : "";
  const state = typeof raw?.state === "string" ? raw.state.trim().slice(0, 80) : "";
  const city = typeof raw?.city === "string" ? raw.city.trim().replace(/\s+/g, " ") : "";
  const pincode = typeof raw?.pincode === "string" ? raw.pincode.replace(/\D/g, "") : "";

  if (!fullName) return { ok: false, error: "Please enter your full name." };
  if (fullName.length > 150) return { ok: false, error: "Name is too long." };
  if (phone.length !== 10) return { ok: false, error: "Please enter a valid 10-digit mobile number." };
  if (!EMAIL_RE.test(email) || email.length > 191) return { ok: false, error: "Please enter a valid email address." };
  if (!address) return { ok: false, error: "Please enter your delivery address." };
  if (address.length > 600) return { ok: false, error: "Address is too long." };
  if (city.length < 2 || city.length > 80) return { ok: false, error: "Please enter your city." };
  if (!/^[1-9][0-9]{5}$/.test(pincode)) return { ok: false, error: "Please enter a valid 6-digit PIN code." };
  // State decides the delivery fee and whether we deliver: required, and must be a real Indian state.
  const canonical = canonicalState(state);
  if (!canonical) {
    return { ok: false, code: "invalid_state", error: state ? "Please choose a valid Indian state for delivery." : "Please choose your state for delivery." };
  }

  return { ok: true, customer: { fullName, email, phone, address, city, pincode, state: canonical } };
}

/* ------------------------------------------------------------------ admin input rules */

/** Sign-in refuses passwords longer than this, so a longer one could never be used: reject it when it is SET. */
export const MAX_PASSWORD_LENGTH = 200;
/** Upper bound for any money amount an admin can type (price, fee, coupon value, order threshold). */
export const MAX_MONEY = 1_000_000;

/** A user-facing reason when `pw` cannot be used as a new password, else null. */
export function passwordProblem(pw: unknown, min: number): string | null {
  if (typeof pw !== "string") return "Enter a password.";
  if (pw.trim().length === 0) return "Password cannot be blank or only spaces.";
  if (pw.length < min) return `Password must be at least ${min} characters long.`;
  if (pw.length > MAX_PASSWORD_LENGTH) return `Password must be at most ${MAX_PASSWORD_LENGTH} characters long.`;
  return null;
}

/**
 * Strict money check: a finite number (or numeric string) from 0 to MAX_MONEY, at most 2 decimals.
 * Returns the number, or null when it is unusable (text, NaN, negative, too big, 3+ decimals).
 */
export function parseMoney(v: unknown, { min = 0, max = MAX_MONEY }: { min?: number; max?: number } = {}): number | null {
  if (typeof v === "string") {
    if (!/^\s*\d+(\.\d{1,2})?\s*$/.test(v)) return null;
    v = Number(v);
  }
  if (typeof v !== "number" || !Number.isFinite(v)) return null;
  if (v < min || v > max) return null;
  return Math.round(v * 100) / 100 === v ? v : null;
}
