"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AppShell } from "@astryxdesign/core/AppShell";
import { SideNav, SideNavItem, SideNavSection } from "@astryxdesign/core/SideNav";
import { TopNav } from "@astryxdesign/core/TopNav";
import { ToastViewport } from "@astryxdesign/core/Toast";
import { IconButton } from "@astryxdesign/core/IconButton";
import { Icon } from "@astryxdesign/core/Icon";
import { Text } from "@astryxdesign/core/Text";
import { HStack } from "@astryxdesign/core/HStack";
import { VStack } from "@astryxdesign/core/VStack";
import { Banner } from "@astryxdesign/core/Banner";
import { Spinner } from "@astryxdesign/core/Spinner";
import { Center } from "@astryxdesign/core/Center";
import { Avatar } from "@astryxdesign/core/Avatar";
import { LogOut, Menu } from "lucide-react";
import { Logo } from "@/components/brand";
import { useAdminAuth } from "@/context/AdminAuthContext";
import { TOUCH_44 } from "./ui";
import { ADMIN_NAV, ALL_NAV_ITEMS, MOBILE_TAB_HREFS, canSee, isActive } from "./nav";

/** True below the md breakpoint (phones): toasts move to the bottom there so they never cover the drawer's action buttons. */
function useIsPhone() {
  const [phone, setPhone] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767.98px)");
    const on = () => setPhone(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return phone;
}

/**
 * The admin frame (rendered once by src/app/admin/layout.tsx so it does not remount on navigation):
 *  - desktop (≥ md): Astryx AppShell with a SideNav.
 *  - phone: top bar with the logo + a bottom tab bar (Home, Orders, Products, … , More). "More" opens the
 *    AppShell mobile drawer with every section the role can open.
 * The login page renders bare.
 */
export function AdminFrame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || "";
  const router = useRouter();
  const { user, logout, loading } = useAdminAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const isPhone = useIsPhone();

  const isLogin = pathname === "/admin/login" || pathname === "/admin/login/";

  useEffect(() => {
    if (!isLogin && !loading && !user) router.replace("/admin/login");
  }, [isLogin, loading, user, router]);

  // close the phone menu after navigating
  useEffect(() => setMenuOpen(false), [pathname]);

  if (isLogin) return <>{children}</>;

  if (loading || !user) {
    return (
      <Center className="min-h-screen bg-body">
        <Spinner size="lg" aria-label="Loading admin" />
      </Center>
    );
  }

  const sections = user.sections;
  const groups = ADMIN_NAV.map((g) => ({ ...g, items: g.items.filter((i) => canSee(i, sections)) })).filter((g) => g.items.length);
  const tabs = MOBILE_TAB_HREFS.map((h) => ALL_NAV_ITEMS.find((n) => n.href === h))
    .filter((n): n is (typeof ALL_NAV_ITEMS)[number] => !!n && canSee(n, sections))
    .slice(0, 4);

  const navSections = groups.map((g) => (
    <SideNavSection key={g.title} title={g.title}>
      {g.items.map((item) => (
        <SideNavItem
          key={item.href}
          label={item.label}
          href={item.href}
          as={Link}
          icon={<Icon icon={item.icon} />}
          isSelected={isActive(item.href, pathname)}
        />
      ))}
    </SideNavSection>
  ));

  const userChip = (
    <HStack gap={2} vAlign="center" className={`admin-user-chip ${TOUCH_44}`}>
      <Avatar name={user.name || "Admin"} size="sm" tooltip={user.email} />
      <VStack gap={0} className="hidden min-w-0 sm:flex">
        <Text type="label" maxLines={1}>{user.name || "Admin"}</Text>
        <Text type="supporting" color="secondary" maxLines={1}>{user.roleLabel || "Admin"}</Text>
      </VStack>
      <IconButton label="Sign out" tooltip="Sign out" variant="ghost" icon={<Icon icon={LogOut} />} onClick={logout} />
    </HStack>
  );

  return (
    <>
      {/* Phone: toasts sit at the bottom, above the tab bar (and above the sticky save bar on form pages), so the
          drawer's status buttons at the top are never covered (known issue F-07). Desktop: top right. */}
      <ToastViewport
        position={isPhone ? "bottomStart" : "topEnd"}
        inset={isPhone ? { bottom: /\/(products\/(edit|new)|settings)/.test(pathname) ? 144 : 80, start: 12, end: 12 } : { top: 68 }}
      >
        <AppShell
          className="admin-app-shell"
          variant="section"
          topNav={
            <TopNav
              className="admin-top-nav"
              label="Admin"
              heading={
                <Link href="/admin/dashboard" className="flex min-h-11 items-center gap-2 no-underline text-primary">
                  <Logo size="xs" />
                  <Text type="label" weight="semibold">LK Honey Admin</Text>
                </Link>
              }
              endContent={userChip}
            />
          }
          sideNav={<SideNav className="admin-side-nav">{navSections}</SideNav>}
          mobileNav={{ hasToggle: false, isOpen: menuOpen, onOpenChange: setMenuOpen, breakpoint: "md" }}
        >
          <VStack className={`admin-page min-h-full bg-body px-4 pb-28 pt-4 sm:px-6 md:pb-10 md:pt-6 ${TOUCH_44}`}>{children}</VStack>
        </AppShell>
      </ToastViewport>

      {/* Phone tab bar: the most used sections within thumb reach */}
      <nav
        aria-label="Admin quick navigation"
        className="admin-mobile-nav fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] shadow-med md:hidden"
      >
        <ul className="m-0 grid h-16 list-none grid-cols-5 p-0">
          {tabs.map((t) => {
            const active = isActive(t.href, pathname);
            return (
              <li key={t.href} className="flex">
                <Link
                  href={t.href}
                  aria-current={active ? "page" : undefined}
                  className={`flex flex-1 flex-col items-center justify-center gap-0.5 no-underline ${active ? "text-accent" : "text-secondary"}`}
                >
                  <span className={`flex h-7 w-12 items-center justify-center rounded-full ${active ? "bg-honey-tint" : ""}`}>
                    <Icon icon={t.icon} size="md" />
                  </span>
                  <Text type="supporting" size="2xs" weight={active ? "semibold" : "medium"} color="inherit">{t.short || t.label}</Text>
                </Link>
              </li>
            );
          })}
          <li className="flex">
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label="All sections"
              aria-expanded={menuOpen}
              className="flex flex-1 cursor-pointer flex-col items-center justify-center gap-0.5 border-0 bg-transparent text-secondary"
            >
              <span className="flex h-7 w-12 items-center justify-center rounded-full">
                <Icon icon={Menu} size="md" />
              </span>
              <Text type="supporting" size="2xs" weight="medium" color="inherit">More</Text>
            </button>
          </li>
        </ul>
      </nav>
    </>
  );
}

/**
 * Page wrapper kept for every admin page. The frame (nav, auth gate) lives in the admin layout;
 * this adds the page title to the tab and the "no access" notice after a role redirect.
 */
export const AdminShell: React.FC<{ children: React.ReactNode; title?: string }> = ({ children, title }) => {
  const { user } = useAdminAuth();
  const [denied, setDenied] = useState(false);
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("denied") === "1") setDenied(true);
  }, []);
  useEffect(() => {
    if (title) document.title = `${title} | LK Honey Admin`;
  }, [title]);
  return (
    <VStack gap={4} className="mx-auto w-full max-w-6xl min-w-0">
      {denied && (
        <Banner
          status="warning"
          title={`Your role (${user?.roleLabel || "Staff"}) cannot open that section.`}
          description="Ask the store owner if you need access."
          isDismissable
          onDismiss={() => setDenied(false)}
        />
      )}
      {children}
    </VStack>
  );
};
