import { redirect } from "next/navigation";

// The team screen was removed; the audit log lives at /admin/audit
export default function TeamRedirect() {
  redirect("/admin/audit");
}
