"use client";

import React, { useState } from "react";
import {
  BellRing,
  CheckCircle2,
  Mail,
  MessageCircle,
  Sparkles,
  AlertCircle,
  Palette,
  Check,
} from "lucide-react";

export interface NotifyMeProps {
  slug: string;
  name: string;
  productId?: string;
  currentShade?: string;
  shadeHex?: string;
  variantSize?: string;
}

/**
 * "Notify Me When Available" — Shade-wise restock notification component.
 * Allows customers to subscribe via WhatsApp, Email, or Both for their preferred colour/shade.
 */
export const NotifyMe: React.FC<NotifyMeProps> = ({
  slug,
  name,
  productId,
  currentShade = "Standard",
  shadeHex = "#b1276f",
  variantSize,
}) => {
  const [channel, setChannel] = useState<"whatsapp" | "email" | "both">("whatsapp");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customShade, setCustomShade] = useState(currentShade);
  const [isEditingShade, setIsEditingShade] = useState(false);
  const [consent, setConsent] = useState(true);

  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  const [err, setErr] = useState("");
  const [successInfo, setSuccessInfo] = useState<{ shade: string; method: string } | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");

    const cleanPhone = phone.replace(/\D/g, "");
    const cleanEmail = email.trim();

    if (channel === "whatsapp" || channel === "both") {
      if (cleanPhone.length !== 10) {
        setErr("Please enter a valid 10-digit WhatsApp number.");
        return;
      }
    }

    if (channel === "email" || channel === "both") {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!cleanEmail || !emailRegex.test(cleanEmail)) {
        setErr("Please enter a valid email address.");
        return;
      }
    }

    if (!consent) {
      setErr("Please check the consent box to receive restock notifications.");
      return;
    }

    setState("sending");

    try {
      const res = await fetch("/api/notify-me", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: productId || slug,
          productSlug: slug,
          productName: name,
          shade: customShade || currentShade,
          shadeHex: shadeHex || "#b1276f",
          variantSize,
          phone: cleanPhone || undefined,
          email: cleanEmail || undefined,
          name: customerName.trim() || undefined,
          method: channel,
          consent: true,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Could not save your request. Please try again.");
      }

      setSuccessInfo({
        shade: customShade || currentShade,
        method: channel === "both" ? "WhatsApp and Email" : channel === "email" ? "Email" : "WhatsApp",
      });
      setState("done");
    } catch (ex: any) {
      setState("idle");
      setErr(ex.message || "Failed to submit request.");
    }
  };

  // ── Success State ──────────────────────────────────────────────────────────
  if (state === "done" && successInfo) {
    return (
      <div
        role="status"
        className="mt-5 rounded-2xl sm:rounded-3xl bg-gradient-to-br from-[#fcf3f8] via-[#fff7fb] to-[#f7ecf4] border-2 border-[#ebd0e1] p-5 sm:p-6 shadow-[0_8px_25px_rgba(102,58,139,0.06)] animate-fade-in"
      >
        <div className="flex items-start gap-3.5">
          <div className="w-10 h-10 rounded-2xl bg-[#663a8b] text-white flex items-center justify-center shrink-0 shadow-sm">
            <CheckCircle2 className="w-5 h-5 text-emerald-300" />
          </div>
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#b1276f] bg-white px-2.5 py-0.5 rounded-full border border-[#f1d3e4]">
                Restock Alert Active
              </span>
            </div>
            <h4 className="font-serif text-lg font-bold text-[#2d1238]">
              You are on the VIP Restock List!
            </h4>
            <p className="text-xs sm:text-sm text-[#5b4560] leading-relaxed mt-1">
              We will send you an immediate direct link with a{" "}
              <b className="text-[#663a8b]">Shop Now</b> button on{" "}
              <b className="text-[#2d1238]">{successInfo.method}</b> the moment{" "}
              <span className="inline-flex items-center gap-1 font-semibold text-[#8d2560] bg-white px-2 py-0.5 rounded-md border border-[#ebd0e1]">
                <span
                  className="w-2.5 h-2.5 rounded-full border border-black/10 inline-block"
                  style={{ backgroundColor: shadeHex }}
                />
                {successInfo.shade}
              </span>{" "}
              is restocked!
            </p>

            <button
              type="button"
              onClick={() => {
                setState("idle");
                setSuccessInfo(null);
              }}
              className="mt-3.5 text-xs font-semibold text-[#663a8b] hover:text-[#b1276f] transition-colors underline cursor-pointer"
            >
              + Register for another shade or number
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ── Form State ─────────────────────────────────────────────────────────────
  return (
    <div className="mt-5 rounded-2xl sm:rounded-3xl border-2 border-[#ebd0e1] bg-gradient-to-b from-[#fff7fb] to-[#fdf3f8] p-4 sm:p-6 shadow-[0_4px_20px_rgba(102,58,139,0.05)] space-y-4">
      {/* Header */}
      <div className="flex items-start justify-between gap-3 border-b border-[#f3dbe8] pb-3.5">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-[#b1276f] bg-white px-2.5 py-0.5 rounded-full border border-[#f1d3e4]">
              <Sparkles className="w-3 h-3 text-[#b1276f]" />
              Out of Stock · Restock Alert
            </span>
          </div>
          <h3 className="font-serif text-base sm:text-lg font-bold text-[#2d1238] flex items-center gap-2">
            <BellRing className="w-4 h-4 text-[#663a8b] animate-pulse shrink-0" />
            Notify Me When Available
          </h3>
          <p className="text-xs text-[#5b4560] mt-0.5">
            Never miss this shade! Get an instant alert with a direct <b>Shop Now</b> link when restocked.
          </p>
        </div>
      </div>

      {/* Shade Selection Badge / Pill */}
      <div className="bg-white rounded-xl p-3 border border-[#f1d3e4] flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5">
          <Palette className="w-4 h-4 text-[#8d2560] shrink-0" />
          <span className="text-xs font-medium text-stone-600">Preferred Shade:</span>
          {isEditingShade ? (
            <input
              type="text"
              value={customShade}
              onChange={(e) => setCustomShade(e.target.value)}
              placeholder="e.g. Dusty Rose"
              className="text-xs font-bold text-[#663a8b] px-2 py-1 border border-[#663a8b] rounded-lg outline-none max-w-[160px]"
            />
          ) : (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#fbeef5] border border-[#f1d3e4] text-xs font-bold text-[#663a8b]">
              <span
                className="w-3 h-3 rounded-full border border-black/15 shrink-0"
                style={{ backgroundColor: shadeHex }}
              />
              {customShade}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => setIsEditingShade(!isEditingShade)}
          className="text-[11px] font-semibold text-[#b1276f] hover:underline cursor-pointer"
        >
          {isEditingShade ? "Done" : "Change shade"}
        </button>
      </div>

      <form onSubmit={submit} className="space-y-3.5">
        {/* Channel Selector: WhatsApp | Email | Both */}
        <div>
          <label className="block text-[11px] font-bold text-stone-700 uppercase tracking-wider mb-1.5">
            Where should we notify you?
          </label>
          <div className="grid grid-cols-3 gap-1.5 bg-[#f5e3ef] p-1 rounded-xl">
            <button
              type="button"
              onClick={() => {
                setChannel("whatsapp");
                setErr("");
              }}
              className={`py-2 px-2 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                channel === "whatsapp"
                  ? "bg-[#663a8b] text-white shadow-xs"
                  : "text-[#5b4560] hover:bg-white/60"
              }`}
            >
              <MessageCircle className="w-3.5 h-3.5 text-[#25D366]" />
              <span>WhatsApp</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setChannel("email");
                setErr("");
              }}
              className={`py-2 px-2 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                channel === "email"
                  ? "bg-[#663a8b] text-white shadow-xs"
                  : "text-[#5b4560] hover:bg-white/60"
              }`}
            >
              <Mail className="w-3.5 h-3.5" />
              <span>Email</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setChannel("both");
                setErr("");
              }}
              className={`py-2 px-2 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                channel === "both"
                  ? "bg-[#663a8b] text-white shadow-xs"
                  : "text-[#5b4560] hover:bg-white/60"
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              <span>Both</span>
            </button>
          </div>
        </div>

        {/* Input Fields Container */}
        <div className="space-y-2.5">
          {/* WhatsApp Field */}
          {(channel === "whatsapp" || channel === "both") && (
            <div>
              <label className="block text-xs font-semibold text-[#2d1238] mb-1">
                WhatsApp Number <span className="text-red-500">*</span>
              </label>
              <div className="flex rounded-xl border border-stone-200 bg-white focus-within:border-[#663a8b] focus-within:ring-2 focus-within:ring-[#663a8b]/15 overflow-hidden transition-all">
                <span className="px-3 flex items-center bg-[#fbf3f8] border-r border-stone-200 font-semibold text-[#2d1238] text-xs">
                  +91
                </span>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
                  inputMode="numeric"
                  autoComplete="tel-national"
                  placeholder="10-digit mobile number"
                  className="flex-1 px-3 py-2.5 text-sm outline-none text-[#2d1238] placeholder:text-stone-400"
                />
              </div>
            </div>
          )}

          {/* Email Field */}
          {(channel === "email" || channel === "both") && (
            <div>
              <label className="block text-xs font-semibold text-[#2d1238] mb-1">
                Email Address <span className="text-red-500">*</span>
              </label>
              <div className="flex items-center rounded-xl border border-stone-200 bg-white px-3 focus-within:border-[#663a8b] focus-within:ring-2 focus-within:ring-[#663a8b]/15 overflow-hidden transition-all">
                <Mail className="w-4 h-4 text-stone-400 shrink-0 mr-2" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="your.email@example.com"
                  autoComplete="email"
                  className="flex-1 py-2.5 text-sm outline-none text-[#2d1238] placeholder:text-stone-400"
                />
              </div>
            </div>
          )}

          {/* Customer Name (Optional) */}
          <div>
            <label className="block text-xs font-semibold text-stone-600 mb-1">
              Your Name <span className="text-[10px] text-stone-400 font-normal">(Optional)</span>
            </label>
            <input
              type="text"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="e.g. Ayesha"
              autoComplete="name"
              className="w-full px-3 py-2 text-sm rounded-xl border border-stone-200 bg-white focus:outline-none focus:border-[#663a8b] text-[#2d1238] placeholder:text-stone-400"
            />
          </div>
        </div>

        {/* Consent Checkbox */}
        <label className="flex items-start gap-2.5 text-xs text-[#5b4560] cursor-pointer pt-1">
          <input
            type="checkbox"
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
            className="mt-0.5 w-4 h-4 rounded accent-[#663a8b] cursor-pointer"
          />
          <span>
            I agree to receive a notification from Zuhi Hijabs the moment this shade is restocked. You can opt out anytime.
          </span>
        </label>

        {/* Error Feedback */}
        {err && (
          <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-red-500" />
            <span>{err}</span>
          </div>
        )}

        {/* Submit Button */}
        <button
          type="submit"
          disabled={state === "sending"}
          className="w-full min-h-[46px] py-3 px-5 rounded-xl bg-[#663a8b] hover:bg-[#522973] active:scale-[0.99] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-sm transition-all disabled:opacity-60 cursor-pointer"
        >
          {state === "sending" ? (
            <span className="flex items-center gap-2">
              <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              Registering for Restock...
            </span>
          ) : (
            <span className="flex items-center gap-2">
              <BellRing className="w-4 h-4" />
              Notify Me When Available
            </span>
          )}
        </button>
      </form>
    </div>
  );
};
