"use client";

import { useState } from "react";
import { CheckCircle2, X } from "lucide-react";
import { useCartState, useToasts } from "@/context/CartContext";

function ToastThumb({ src, alt }: { src?: string; alt: string }) {
  const [broken, setBroken] = useState(false);
  if (!src || broken) {
    return (
      <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-full bg-honey-tint text-honey-deep">
        <CheckCircle2 className="size-5" />
      </span>
    );
  }
  return (
    // Plain img: the source may be a missing upload; onError swaps to the icon.
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={alt} width={48} height={48} className="size-12 shrink-0 rounded-element bg-muted object-cover" onError={() => setBroken(true)} />
  );
}

/** Add-to-cart / wishlist confirmations (from CartContext.showToast). */
export function ToastContainer() {
  const { toasts, removeToast } = useToasts();
  const { isCartOpen } = useCartState();
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className={`pointer-events-none fixed z-50 flex w-auto flex-col gap-2 sm:w-full sm:max-w-sm ${
        isCartOpen ? "left-3 right-3 top-4 sm:left-6 sm:right-auto" : "top-[calc(env(safe-area-inset-top)+4.5rem)] left-3 right-3 sm:bottom-6 sm:left-auto sm:right-6 sm:top-auto"
      }`}
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="pointer-events-auto flex w-full animate-lk-fade-up items-center gap-3 rounded-container border border-border bg-surface p-3 shadow-high"
        >
          <ToastThumb src={toast.image} alt="" />
          <div className="min-w-0 flex-1">
            <p className="m-0 text-sm font-semibold text-ink">{toast.title}</p>
            <p className="m-0 mt-0.5 truncate text-xs text-secondary">{toast.message}</p>
          </div>
          <button
            type="button"
            onClick={() => removeToast(toast.id)}
            aria-label="Dismiss"
            className="flex size-9 items-center justify-center rounded-element text-secondary transition-colors duration-fast hover:bg-muted hover:text-ink"
          >
            <X className="size-4" />
          </button>
        </div>
      ))}
    </div>
  );
}
