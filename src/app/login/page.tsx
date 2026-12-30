import { Suspense } from "react";
import type { Metadata } from "next";
import { Skeleton } from "@/components/brand";
import { PageShell } from "@/components/common/PageShell";
import { BRAND } from "@/config/brand";
import { LoginClient } from "./LoginClient";

export const metadata: Metadata = {
  title: "Log in",
  description: `Log in or create your ${BRAND.name} account to track orders and check out faster.`,
  alternates: { canonical: "/login" },
  robots: { index: false, follow: true },
};

function LoginFallback() {
  return (
    <div aria-busy="true" className="mx-auto flex w-full max-w-md flex-col gap-4">
      <Skeleton height={32} width="60%" />
      <Skeleton height={44} />
      <Skeleton height={44} />
      <Skeleton height={52} />
    </div>
  );
}

export default function LoginPage() {
  return (
    <PageShell>
      <section className="relative isolate flex min-h-[70vh] items-center overflow-hidden bg-gradient-to-br from-cream via-honey-tint/45 to-leaf-50 px-4 py-10 sm:px-6 md:py-16">
        <div aria-hidden="true" className="pointer-events-none absolute -left-24 bottom-0 -z-10 size-72 rounded-full bg-honey-tint/45 blur-3xl" />
        <div className="w-full">
          <Suspense fallback={<LoginFallback />}>
            <LoginClient />
          </Suspense>
        </div>
      </section>
    </PageShell>
  );
}
