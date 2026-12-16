"use client";

import { AdminShell } from "@/components/admin/AdminShell";
import { ProductForm } from "@/components/admin/ProductForm";

export default function NewProductPage() {
  return (
    <AdminShell title="New product">
      <ProductForm />
    </AdminShell>
  );
}
