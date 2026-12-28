import type { LucideIcon } from "lucide-react";
import {
  LayoutDashboard,
  ShoppingBag,
  Package,
  Users,
  TicketPercent,
  Star,
  Image as ImageIcon,
  Megaphone,
  PenLine,
  Inbox,
  Mail,
  MessageCircle,
  ShieldCheck,
  Settings,
  BarChart3,
  Tags,
  Workflow,
  Boxes,
} from "lucide-react";

/**
 * Admin navigation. `section` must match a Section in src/lib/permissions.ts so each role only
 * sees what the server will let it open (the middleware is the real gate; this only hides links).
 */
export type AdminSection = "dashboard" | "catalog" | "orders" | "inbox" | "marketing" | "blog" | "settings" | "team";

export interface AdminNavItem {
  label: string;
  /** Short label for the mobile tab bar. */
  short?: string;
  href: string;
  icon: LucideIcon;
  section: AdminSection;
}

export interface AdminNavGroup {
  title: string;
  items: AdminNavItem[];
}

export const ADMIN_NAV: AdminNavGroup[] = [
  {
    title: "Sell",
    items: [
      { label: "Dashboard", short: "Home", href: "/admin/dashboard", icon: LayoutDashboard, section: "dashboard" },
      { label: "Orders", short: "Orders", href: "/admin/orders", icon: ShoppingBag, section: "orders" },
      { label: "Products", short: "Products", href: "/admin/products", icon: Package, section: "catalog" },
      { label: "Inventory", href: "/admin/products/inventory", icon: Boxes, section: "catalog" },
      { label: "Categories", href: "/admin/categories", icon: Tags, section: "catalog" },
      { label: "Customers", short: "Customers", href: "/admin/customers", icon: Users, section: "orders" },
      { label: "Coupons", href: "/admin/coupons", icon: TicketPercent, section: "marketing" },
      { label: "Reports", href: "/admin/dashboard/reports", icon: BarChart3, section: "dashboard" },
    ],
  },
  {
    title: "Engage",
    items: [
      { label: "Reviews", href: "/admin/reviews", icon: Star, section: "inbox" },
      { label: "Messages", short: "Inbox", href: "/admin/messages", icon: Inbox, section: "inbox" },
      { label: "Subscribers", href: "/admin/subscribers", icon: Mail, section: "marketing" },
      { label: "WhatsApp", href: "/admin/whatsapp", icon: MessageCircle, section: "marketing" },
      { label: "Automations", href: "/admin/automations", icon: Workflow, section: "marketing" },
    ],
  },
  {
    title: "Content",
    items: [
      { label: "Site images", href: "/admin/banners", icon: ImageIcon, section: "catalog" },
      { label: "Announcements & popups", href: "/admin/popups", icon: Megaphone, section: "marketing" },
      { label: "Blog", href: "/admin/blog", icon: PenLine, section: "blog" },
    ],
  },
  {
    title: "Store",
    items: [
      { label: "Team & audit", href: "/admin/team", icon: ShieldCheck, section: "team" },
      { label: "Settings", href: "/admin/settings", icon: Settings, section: "settings" },
    ],
  },
];

export const ALL_NAV_ITEMS: AdminNavItem[] = ADMIN_NAV.flatMap((g) => g.items);

/** Mobile bottom tabs (first four the role can open; "More" opens the full menu). */
export const MOBILE_TAB_HREFS = ["/admin/dashboard", "/admin/orders", "/admin/products", "/admin/customers", "/admin/messages"];

/** True when the link is the current page (most specific match wins, so Reports does not light up Dashboard). */
export function isActive(href: string, pathname: string): boolean {
  const matches = ALL_NAV_ITEMS.filter((n) => pathname === n.href || pathname.startsWith(n.href + "/"));
  if (pathname.startsWith("/admin/audit")) return href === "/admin/team";
  if (!matches.length) return false;
  const best = matches.sort((a, b) => b.href.length - a.href.length)[0];
  return best.href === href;
}

export function canSee(item: AdminNavItem, sections?: string[]): boolean {
  return !sections || sections.includes(item.section);
}
