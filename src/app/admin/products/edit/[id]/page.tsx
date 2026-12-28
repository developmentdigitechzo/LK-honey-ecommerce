"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { AdminShell } from "@/components/admin/AdminShell";
import { ProductForm } from "@/components/admin/ProductForm";
import { ErrorState, LoadingState } from "@/components/admin/ui";
import type { Product } from "@/types";

export default function EditProductPage() {
  const params = useParams<{ id: string }>();
  const id = decodeURIComponent(String(params?.id || ""));
  const [product, setProduct] = useState<Product | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setError("");
    try {
      const r = await fetch(`/api/products?id=${encodeURIComponent(id)}`, { cache: "no-store" }).then((x) => x.json());
      if (!r?.success || !r.product) throw new Error(r?.error || "Product not found.");
      setProduct(r.product);
    } catch (e: any) {
      setError(e.message);
    }
  }, [id]);
  useEffect(() => {
    load();
  }, [load]);

  return (
    <AdminShell title={product?.name || "Edit product"}>
      {error ? <ErrorState message={error} onRetry={load} /> : !product ? <LoadingState rows={6} /> : <ProductForm key={product.id} product={product} />}
    </AdminShell>
  );
}
