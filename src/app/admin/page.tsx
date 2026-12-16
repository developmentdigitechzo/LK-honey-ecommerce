import { redirect } from "next/navigation";

// The middleware sends signed-out visitors to /admin/login; signed-in admins land on the dashboard.
export default function AdminRootPage() {
  redirect("/admin/dashboard");
}
