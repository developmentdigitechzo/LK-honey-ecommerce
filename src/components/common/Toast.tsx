"use client";

import React from "react";
import Image from "next/image";
import { CheckCircle2, X } from "lucide-react";
import { useCart } from "@/context/CartContext";

export const ToastContainer: React.FC = () => {
  const { toasts, removeToast, isCartOpen } = useCart();

  if (toasts.length === 0) return null;

  return (
    <div
      className={`fixed z-[9999] flex flex-col gap-2.5 sm:gap-3 w-auto sm:w-full sm:max-w-sm pointer-events-none ${
        isCartOpen
          ? "top-4 sm:top-6 left-3 right-3 sm:right-auto sm:left-6"
          : "bottom-5 sm:bottom-6 left-3 right-3 sm:left-auto sm:right-6"
      }`}
      aria-live="polite"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="pointer-events-auto bg-white/95 backdrop-blur-md border border-emerald-100 shadow-[0_10px_35px_rgba(0,0,0,0.15)] rounded-2xl p-3 sm:p-4 flex items-center gap-3 animate-fade-up transition-all transform hover:scale-[1.01] w-full"
        >
          {toast.image ? (
            <div className="relative w-12 h-12 rounded-xl overflow-hidden bg-cream-100 shrink-0 border border-emerald-50">
              <Image
                src={toast.image}
                alt={toast.title}
                fill
                className="object-cover"
                sizes="48px"
              />
            </div>
          ) : (
            <div className="w-10 h-10 rounded-full bg-emerald-50 flex items-center justify-center shrink-0 text-emerald-600">
              <CheckCircle2 className="w-5 h-5" />
            </div>
          )}

          <div className="flex-1 min-w-0">
            <h4 className="text-sm font-semibold text-forest-900 tracking-tight flex items-center gap-1.5">
              <span>{toast.title}</span>
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block" />
            </h4>
            <p className="text-xs text-stone-600 truncate mt-0.5">{toast.message}</p>
          </div>

          <button
            onClick={() => removeToast(toast.id)}
            className="p-1 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-100 transition-colors"
            aria-label="Close notification"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ))}
    </div>
  );
};
