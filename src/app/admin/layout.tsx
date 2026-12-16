import type { Metadata } from "next";
import { AdminAuthProvider } from "@/context/AdminAuthContext";
import { AdminFrame } from "@/components/admin/AdminShell";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: { default: "Admin | LK Honey Products", template: "%s | LK Honey Admin" },
  robots: { index: false, follow: false },
};

export default function AdminRootLayout({ children }: { children: React.ReactNode }) {
  return (
    <AdminAuthProvider>
      <AdminFrame>{children}</AdminFrame>
    </AdminAuthProvider>
  );
}
