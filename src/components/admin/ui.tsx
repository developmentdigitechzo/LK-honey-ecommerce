"use client";

import React, { useCallback } from "react";
import { Card as AxCard } from "@astryxdesign/core/Card";
import { Badge as AxBadge } from "@astryxdesign/core/Badge";
import { StatusDot as AxStatusDot } from "@astryxdesign/core/StatusDot";
import { Switch } from "@astryxdesign/core/Switch";
import { TabList, Tab } from "@astryxdesign/core/TabList";
import { Drawer as AxDrawer, DrawerHeader } from "@astryxdesign/core/Drawer";
import { useToast } from "@astryxdesign/core/Toast";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { HStack } from "@astryxdesign/core/HStack";
import { VStack } from "@astryxdesign/core/VStack";
import { Spinner } from "@astryxdesign/core/Spinner";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Button } from "@astryxdesign/core/Button";
import { Icon } from "@astryxdesign/core/Icon";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { AlertTriangle, Loader2 } from "lucide-react";

/**
 * Shared building blocks for the LK admin. Built on Astryx + lk-honey tokens.
 * The older names (Card, Badge, Btn, Field, Toggle, Tabs, PageHead, Drawer, useApi) keep their props so
 * every admin page shares one look.
 */

/**
 * Touch targets: on a phone every button, tab and switch row in the admin is at least 44 x 44 px
 * (WCAG 2.5.5 / Apple HIG). Applied once on the page wrapper, the top bar and the drawer body, so single pages do not repeat it.
 */
export const TOUCH_44 =
  "max-md:[&_button:not([data-no-touch])]:min-h-11 max-md:[&_button:not([data-no-touch])]:min-w-11 max-md:[&_[role=tab]]:min-h-11 max-md:[&_[role=switch]]:min-h-11 max-md:[&_.astryx-button]:min-h-11 max-md:[&_.astryx-button]:min-w-11";

/* ------------------------------------------------------------------ money / dates */

const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
const inr2 = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 });
/** ₹1,234 (whole rupees) or ₹1,234.50 when there are paise. */
export const money = (n?: number | null) => {
  const v = Number(n) || 0;
  return Number.isInteger(v) ? inr.format(v) : inr2.format(v);
};

export const fmtDate = (s?: string | number) =>
  s ? new Date(s).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata" }) : "—";
export const fmtDay = (s?: string | number) =>
  s ? new Date(s).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" }) : "—";

/** datetime-local value ⇄ ISO */
export const toLocalInput = (iso?: string) => {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
export const fromLocalInput = (v: string) => (v ? new Date(v).toISOString() : undefined);

/** Digits-only Indian WhatsApp number for wa.me (adds 91 to a 10-digit number). */
export const waNumber = (phone?: string) => {
  const d = String(phone || "").replace(/\D/g, "");
  if (d.length === 10) return `91${d}`;
  return d;
};
export const waLink = (phone: string | undefined, text: string) => `https://wa.me/${waNumber(phone)}?text=${encodeURIComponent(text)}`;

/* ------------------------------------------------------------------ layout pieces */

export const Card: React.FC<{ children: React.ReactNode; className?: string; title?: React.ReactNode; action?: React.ReactNode; padding?: 0 | 2 | 3 | 4 | 5 }> = ({
  children,
  className = "",
  title,
  action,
  padding = 4,
}) => (
  <AxCard padding={padding} className={`admin-card min-w-0 ${className}`}>
    <VStack gap={3}>
      {(title || action) && (
        <HStack gap={2} hAlign="between" vAlign="center" wrap="wrap">
          {title && (
            <Heading level={2} className="text-base">
              {title}
            </Heading>
          )}
          {action}
        </HStack>
      )}
      {children}
    </VStack>
  </AxCard>
);

const BADGE_VARIANT = {
  green: "success",
  amber: "warning",
  red: "error",
  blue: "info",
  plum: "yellow",
  honey: "yellow",
  grey: "neutral",
} as const;
export type BadgeTone = keyof typeof BADGE_VARIANT;
export const Badge: React.FC<{ tone?: BadgeTone; children: React.ReactNode }> = ({ tone = "grey", children }) => (
  <AxBadge variant={BADGE_VARIANT[tone]} label={children} />
);

/** Working / test mode / not set up, with a short hint. */
export const StatusDot: React.FC<{ state: "ok" | "off" | "warn"; label: string; hint?: string }> = ({ state, label, hint }) => (
  <HStack gap={2} vAlign="start" className="py-1.5">
    <span className="pt-1.5">
      <AxStatusDot
        variant={state === "ok" ? "success" : state === "warn" ? "warning" : "error"}
        label={state === "ok" ? "Working" : state === "warn" ? "Test mode" : "Not set up"}
      />
    </span>
    <VStack gap={0} className="min-w-0">
      <Text type="label">{label}</Text>
      {hint && <Text type="supporting" color="secondary">{hint}</Text>}
    </VStack>
  </HStack>
);

/** Native button styled with theme tokens (for older pages that pass icons + text as children). */
export const Btn: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "ghost" | "danger" | "soft"; busy?: boolean }> = ({
  variant = "primary",
  busy,
  className = "",
  children,
  disabled,
  type = "button",
  ...rest
}) => {
  const v =
    variant === "primary"
      ? "bg-ink text-cream border-ink hover:bg-ink-soft"
      : variant === "danger"
      ? "bg-surface text-error-text border-border hover:bg-error-muted"
      : variant === "soft"
      ? "bg-honey-tint text-honey-deep border-transparent hover:bg-honey-100"
      : "bg-surface text-primary border-border hover:bg-muted";
  return (
    <button
      type={type}
      {...rest}
      disabled={disabled || busy}
      className={`inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-element border px-3.5 text-sm font-semibold transition-colors duration-fast disabled:cursor-not-allowed disabled:opacity-50 ${v} ${className}`}
    >
      {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />}
      {children}
    </button>
  );
};

/** Class for native inputs on older pages (Astryx TextInput is preferred in new code). */
export const inputCls =
  "w-full min-h-[40px] px-3 rounded-element border border-border-control bg-surface text-sm text-primary focus:outline-none focus:border-honey-deep focus:ring-2 focus:ring-honey/30";

export const Field: React.FC<{ label: React.ReactNode; hint?: string; children: React.ReactNode; className?: string }> = ({ label, hint, children, className = "" }) => (
  <label className={`block ${className}`}>
    <span className="mb-1.5 block text-xs font-semibold text-secondary">{label}</span>
    {children}
    {hint && <span className="mt-1 block text-xs text-secondary">{hint}</span>}
  </label>
);

export const Toggle: React.FC<{ on: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }> = ({ on, onChange, label, disabled }) => (
  <Switch label={label} isLabelHidden value={on} onChange={(v) => onChange(v)} isDisabled={disabled} />
);

export const Tabs: React.FC<{ tabs: { key: string; label: string; count?: number }[]; value: string; onChange: (k: string) => void }> = ({ tabs, value, onChange }) => (
  <TabList value={value} onChange={onChange} hasDivider overflow="auto">
    {tabs.map((t) => (
      <Tab key={t.key} value={t.key} label={t.label} endContent={t.count != null ? <AxBadge label={String(t.count)} /> : undefined} />
    ))}
  </TabList>
);

export const PageHead: React.FC<{ title: string; sub?: string; action?: React.ReactNode }> = ({ title, sub, action }) => (
  <VStack gap={3} className="admin-pagehead px-5 py-4 sm:px-7 sm:py-6">
    <HStack gap={3} hAlign="between" vAlign="center" wrap="wrap" className="relative z-10">
      <VStack gap={1} className="min-w-0">
        <Text type="supporting" size="xs" weight="semibold" className="admin-pagehead-eyebrow">LK HONEY · STORE DESK</Text>
        <Heading level={1} className="text-2xl font-bold text-primary sm:text-3xl">{title}</Heading>
        {sub && <Text color="secondary" className="max-w-3xl">{sub}</Text>}
      </VStack>
      {action && <HStack gap={2} wrap="wrap" className="admin-pagehead-actions">{action}</HStack>}
    </HStack>
  </VStack>
);

/* ------------------------------------------------------------------ states */

export const LoadingState: React.FC<{ label?: string; rows?: number }> = ({ label = "Loading", rows = 4 }) => (
  <VStack gap={2} aria-busy="true" aria-label={label}>
    {Array.from({ length: rows }).map((_, i) => (
      <Skeleton key={i} height={56} />
    ))}
  </VStack>
);

export const ErrorState: React.FC<{ message?: string; onRetry?: () => void }> = ({ message, onRetry }) => (
  <EmptyState
    icon={<Icon icon={AlertTriangle} size="lg" color="error" />}
    title="Could not load this"
    description={message || "Check your connection and try again."}
    actions={onRetry ? <Button label="Try again" onClick={onRetry} /> : undefined}
  />
);

export const InlineSpinner = () => <Spinner size="sm" />;

/* ------------------------------------------------------------------ data + toasts */

export type ApiInit = { method?: string; body?: any };

/**
 * Fetch helper with toasts. Returns the JSON body, or null after showing the error.
 * `ToastView` is kept for older pages; toasts render in the frame's ToastViewport.
 */
export function useApi() {
  const show = useToast();
  const say = useCallback(
    (tone: "ok" | "err", text: string) => show({ body: text, type: tone === "err" ? "error" : "info", isAutoHide: true, autoHideDuration: tone === "err" ? 6000 : 3500 }),
    [show]
  );
  const call = useCallback(
    async (url: string, init?: ApiInit) => {
      try {
        const res = await fetch(url, {
          method: init?.method || (init?.body ? "POST" : "GET"),
          headers: init?.body ? { "Content-Type": "application/json" } : undefined,
          body: init?.body ? JSON.stringify(init.body) : undefined,
          cache: "no-store",
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || data.success === false) throw new Error(data.error || `Request failed (${res.status})`);
        return data;
      } catch (e: any) {
        say("err", e.message || "Something went wrong");
        return null;
      }
    },
    [say]
  );
  const ToastView = null as React.ReactNode;
  return { call, say, ToastView };
}

/* ------------------------------------------------------------------ drawer */

export function Drawer({ title, subtitle, onClose, children, width = 480 }: { title: string; subtitle?: React.ReactNode; onClose: () => void; children: React.ReactNode; width?: number }) {
  return (
    <AxDrawer isOpen onOpenChange={(o) => !o && onClose()} label={title} width={width} experimental={{ isFullWidthOnMobile: true }} padding={0}>
      <div className={`px-4 pt-3 sm:px-5 ${TOUCH_44}`}>
        <DrawerHeader
          title={<span className="block break-words font-sans text-lg font-bold leading-snug text-primary">{title}</span>}
          subtitle={subtitle}
          onOpenChange={(o) => !o && onClose()}
          hasDivider
        />
      </div>
      <VStack gap={4} padding={4} className={TOUCH_44}>{children}</VStack>
    </AxDrawer>
  );
}
