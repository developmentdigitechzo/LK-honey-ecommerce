"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { VStack } from "@astryxdesign/core/VStack";
import { HStack } from "@astryxdesign/core/HStack";
import { Grid } from "@astryxdesign/core/Grid";
import { TextInput } from "@astryxdesign/core/TextInput";
import { TextArea } from "@astryxdesign/core/TextArea";
import { Selector } from "@astryxdesign/core/Selector";
import { Switch } from "@astryxdesign/core/Switch";
import { Button } from "@astryxdesign/core/Button";
import { IconButton } from "@astryxdesign/core/IconButton";
import { Icon } from "@astryxdesign/core/Icon";
import { Text } from "@astryxdesign/core/Text";
import { Banner } from "@astryxdesign/core/Banner";
import { Badge } from "@astryxdesign/core/Badge";
import { ArrowLeft, ArrowRight, ExternalLink, ImagePlus, RefreshCw, Save, Star, Trash2 } from "lucide-react";
import { prepareImageForUpload } from "@/lib/compress-image";
import type { Product } from "@/types";
import { Card, PageHead, useApi } from "./ui";
import { useUnsavedGuard } from "./useUnsavedGuard";
import { AdminVariantEditor, blankPack, packsFromVariants, validatePacks, variantsFromPacks, type PackFormItem } from "./AdminVariantEditor";

interface FormState {
  name: string;
  slug: string;
  category: string;
  categorySlug: string;
  description: string;
  highlights: string;
  certification: string;
  badge: string;
  images: string[];
  status: "Published" | "Draft" | "Unpublished";
  isFeatured: boolean;
  /** "Available to buy": the manual in-stock switch the storefront honours (off = cannot be bought). */
  inStock: boolean;
  metaTitle: string;
  metaDescription: string;
  sortOrder: string;
}

const fromProduct = (p?: Product | null): FormState => ({
  name: p?.name || "",
  slug: p?.slug || "",
  category: p?.category || "",
  categorySlug: p?.categorySlug || "",
  description: p?.description || "",
  highlights: (p?.highlights?.length ? p.highlights : p?.benefits || []).join("\n"),
  certification: p?.certification || "",
  badge: p?.badge || "",
  images: p?.images?.length ? [...p.images] : p?.image ? [p.image] : [],
  status: (["Published", "Draft", "Unpublished"].includes(String(p?.status)) ? p!.status : "Draft") as FormState["status"],
  isFeatured: !!p?.isFeatured,
  inStock: p ? p.inStock !== false : true,
  metaTitle: p?.metaTitle || "",
  metaDescription: p?.metaDescription || "",
  sortOrder: p?.sortOrder !== undefined && p?.sortOrder !== null ? String(p.sortOrder) : "",
});

const slugify = (s: string) =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 100);

export function ProductForm({ product }: { product?: Product | null }) {
  const router = useRouter();
  const { say } = useApi();
  const isNew = !product;
  const [f, setF] = useState<FormState>(() => fromProduct(product));
  const [packs, setPacks] = useState<PackFormItem[]>(() => (product?.variants?.length ? packsFromVariants(product.variants) : [blankPack("500 g")]));
  const [categories, setCategories] = useState<{ name: string; slug: string }[]>([]);
  const [uploading, setUploading] = useState(0);
  const [saving, setSaving] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const [formError, setFormError] = useState("");
  const [dirty, setDirty] = useState(false);
  /** Version the editor loaded; sent back on save so the API can refuse (409) if someone else changed it. */
  const [version, setVersion] = useState<string | undefined>(product?.updatedAt);
  const [conflict, setConflict] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const slugTouched = useRef(!!product?.slug);

  useEffect(() => {
    fetch("/api/categories")
      .then((r) => r.json())
      .then((d) => {
        if (d?.success && Array.isArray(d.categories)) setCategories(d.categories.map((c: any) => ({ name: c.name, slug: c.slug })));
      })
      .catch(() => {});
  }, []);

  // warn before leaving with unsaved edits (refresh/close AND in-app links)
  useUnsavedGuard(dirty);

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => {
    setDirty(true);
    setF((s) => {
      const next = { ...s, [k]: v };
      if (k === "name" && !slugTouched.current) next.slug = slugify(String(v));
      return next;
    });
  };
  const setPacksDirty = (p: PackFormItem[]) => {
    setDirty(true);
    setPacks(p);
  };

  const packErrors = useMemo(() => validatePacks(packs), [packs]);
  const pricedCount = packs.filter((p) => Number(p.price) > 0).length;
  const enquiryOnly = packs.length > 0 && pricedCount === 0;
  const nameError = !f.name.trim() ? "Enter the product name" : "";

  const categoryOptions = useMemo(() => {
    const list = categories.map((c) => ({ value: c.slug, label: c.name }));
    if (f.categorySlug && !list.some((c) => c.value === f.categorySlug)) list.push({ value: f.categorySlug, label: f.category || f.categorySlug });
    return list;
  }, [categories, f.categorySlug, f.category]);

  /* ---------------- images ---------------- */
  const upload = async (files: FileList | null) => {
    const list = Array.from(files || []).filter((file) => file.type.startsWith("image/"));
    if (!list.length) return;
    setUploading((n) => n + list.length);
    for (const raw of list) {
      try {
        const file = await prepareImageForUpload(raw);
        const fd = new FormData();
        fd.append("file", file);
        const res = await fetch("/api/upload", { method: "POST", body: fd });
        const d = await res.json().catch(() => ({}));
        if (!res.ok || !d.url) throw new Error(d.error || "Upload failed");
        setDirty(true);
        setF((s) => ({ ...s, images: [...s.images, d.url] }));
      } catch (e: any) {
        say("err", `${raw.name}: ${e.message || "upload failed"}`);
      } finally {
        setUploading((n) => n - 1);
      }
    }
    if (fileRef.current) fileRef.current.value = "";
  };
  const moveImage = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= f.images.length) return;
    const next = [...f.images];
    [next[i], next[j]] = [next[j], next[i]];
    set("images", next);
  };

  /* ---------------- save ---------------- */
  const save = async () => {
    setShowErrors(true);
    setFormError("");
    if (nameError || Object.keys(packErrors).length) {
      setFormError("Fix the highlighted fields.");
      return;
    }
    if (!packs.length) {
      setFormError("Add at least one pack size.");
      return;
    }
    if (uploading) {
      setFormError("Wait for the photos to finish uploading.");
      return;
    }
    const body: Record<string, any> = {
      name: f.name.trim(),
      slug: slugify(f.slug) || slugify(f.name),
      category: f.category,
      categorySlug: f.categorySlug,
      description: f.description,
      highlights: f.highlights.split("\n").map((s) => s.trim()).filter(Boolean),
      certification: f.certification.trim(),
      badge: f.badge.trim(),
      images: f.images,
      image: f.images[0] || "",
      status: f.status,
      isFeatured: f.isFeatured,
      inStock: f.inStock,
      metaTitle: f.metaTitle.trim(),
      metaDescription: f.metaDescription.trim(),
      variants: variantsFromPacks(packs),
    };
    if (f.sortOrder.trim()) body.sortOrder = Number(f.sortOrder);
    if (!isNew) {
      body.id = product!.id;
      if (version) body.updatedAt = version;
    }

    setSaving(true);
    let r: any = null;
    try {
      const res = await fetch("/api/products", { method: isNew ? "POST" : "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const data = await res.json().catch(() => ({}));
      if (res.status === 409 && data.code === "conflict") {
        setConflict(true);
        setFormError("This product was changed elsewhere (another admin, or an order used stock). Reload to see the latest, then make your change again.");
      } else if (!res.ok || data.success === false) {
        setFormError(data.error || `Could not save (${res.status}).`);
      } else r = data;
    } catch {
      setFormError("No connection. Try again.");
    }
    setSaving(false);
    if (!r?.product) return;
    setConflict(false);
    setDirty(false);
    const saved: Product = r.product;
    say("ok", saved.status === "Published" ? (enquiryOnly ? "Saved · live as enquiry only" : "Saved · live in the store") : "Saved");
    if (isNew) router.replace(`/admin/products/edit/${encodeURIComponent(saved.id)}`);
    else {
      setF(fromProduct(saved));
      setPacks(packsFromVariants(saved.variants));
      setVersion(saved.updatedAt);
    }
  };

  const statusOptions = [
    { value: "Published", label: "Live in store" },
    { value: "Draft", label: "Draft" },
    { value: "Unpublished", label: "Hidden" },
  ];

  return (
    <VStack gap={4} className="pb-20">
      <PageHead
        title={isNew ? "New product" : f.name || "Edit product"}
        sub={isNew ? undefined : `/${f.slug}`}
        action={
          <>
            <Button label="Back" variant="ghost" icon={<Icon icon={ArrowLeft} />} href="/admin/products" as={Link} />
            {!isNew && f.status === "Published" && (
              <Button label="View" variant="ghost" icon={<Icon icon={ExternalLink} />} href={`/product/${f.slug}`} target="_blank" />
            )}
          </>
        }
      />

      {formError && <Banner status="error" title={formError} collapsible={false} />}
      {conflict && <Button label="Reload latest" variant="secondary" icon={<Icon icon={RefreshCw} />} onClick={() => window.location.reload()} />}

      <Card title="Product">
        <TextInput label="Name" value={f.name} onChange={(v) => set("name", v)} isRequired status={showErrors && nameError ? { type: "error", message: nameError } : undefined} width="100%" />
        <Selector
          label="Category"
          placeholder="Choose a category"
          options={categoryOptions}
          value={f.categorySlug || undefined}
          onChange={(v) => {
            const c = categoryOptions.find((o) => o.value === v);
            setDirty(true);
            setF((s) => ({ ...s, categorySlug: v || "", category: c?.label || "" }));
          }}
        />
        <TextArea label="Description" value={f.description} onChange={(v) => set("description", v)} rows={5} width="100%" />
        <TextArea
          label="Highlights"
          isOptional
          description="One per line. Only facts you can stand behind (no health claims)."
          value={f.highlights}
          onChange={(v) => set("highlights", v)}
          rows={3}
          width="100%"
        />
        <Grid columns={{ minWidth: 220, repeat: "fill" }} gap={3}>
          <TextInput label="Certification line" isOptional description="Only once you have the certificate" value={f.certification} onChange={(v) => set("certification", v)} width="100%" />
          <TextInput label="Badge" isOptional placeholder="e.g. New" value={f.badge} onChange={(v) => set("badge", v.slice(0, 40))} width="100%" />
        </Grid>
      </Card>

      <Card
        title="Pack sizes & prices"
        action={enquiryOnly ? <Badge variant="warning" label="Enquiry only" /> : <Badge variant="success" label={`${pricedCount} priced`} />}
      >
        {enquiryOnly && (
          <Banner
            status="warning"
            title="Enquiry only: no price yet, so customers see “Ask on WhatsApp”"
            description="To sell this product: 1) enter a price above ₹0 for at least one pack, 2) switch on “Available to buy” under Visibility, 3) set the status to “Live in store”, then save. Until then it cannot be added to the cart."
            collapsible={false}
          />
        )}
        <AdminVariantEditor packs={packs} onChange={setPacksDirty} errors={showErrors ? packErrors : {}} />
      </Card>

      <Card
        title="Photos"
        action={<Button label={uploading ? "Uploading…" : "Add photos"} icon={<Icon icon={ImagePlus} />} isLoading={uploading > 0} onClick={() => fileRef.current?.click()} />}
      >
        <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => upload(e.target.files)} aria-label="Upload product photos" />
        {f.images.length === 0 ? (
          <Text color="secondary">No photos yet. The first photo is the cover.</Text>
        ) : (
          <ul className="m-0 grid list-none grid-cols-2 gap-3 p-0 sm:grid-cols-3 lg:grid-cols-4">
            {f.images.map((src, i) => (
              <li key={`${src}-${i}`} className="overflow-hidden rounded-element border border-border bg-surface">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={src} alt={`Photo ${i + 1}`} className="block aspect-square w-full object-cover" />
                <HStack gap={0.5} hAlign="between" vAlign="center" className="px-1 py-1">
                  {i === 0 ? <Badge variant="yellow" label="Cover" /> : <IconButton label="Make cover" tooltip="Make cover" size="sm" variant="ghost" icon={<Icon icon={Star} />} onClick={() => set("images", [src, ...f.images.filter((_, j) => j !== i)])} />}
                  <HStack gap={0.5}>
                    <IconButton label="Move left" size="sm" variant="ghost" icon={<Icon icon={ArrowLeft} />} isDisabled={i === 0} onClick={() => moveImage(i, -1)} />
                    <IconButton label="Move right" size="sm" variant="ghost" icon={<Icon icon={ArrowRight} />} isDisabled={i === f.images.length - 1} onClick={() => moveImage(i, 1)} />
                    <IconButton label="Remove photo" size="sm" variant="ghost" icon={<Icon icon={Trash2} />} onClick={() => set("images", f.images.filter((_, j) => j !== i))} />
                  </HStack>
                </HStack>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title="Visibility">
        <Selector label="Status" options={statusOptions} value={f.status} onChange={(v) => set("status", (v || "Draft") as FormState["status"])} />
        <Switch
          label="Available to buy"
          description={
            !f.inStock
              ? pricedCount > 0
                ? "OFF: customers cannot buy this even though it has a price. Turn on to put it on sale."
                : "OFF: not for sale. Add a price, then turn this on to put it on sale."
              : enquiryOnly
              ? "On, but there is no price yet, so customers see “Ask on WhatsApp”."
              : "On: customers can add it to the cart (unless a pack is out of stock)."
          }
          value={f.inStock}
          onChange={(v) => set("inStock", v)}
        />
        <Switch label="Feature on the home page" description="Up to 4 products" value={f.isFeatured} onChange={(v) => set("isFeatured", v)} />
        <TextInput label="Sort order" isOptional inputMode="numeric" description="Lower numbers show first" value={f.sortOrder} onChange={(v) => set("sortOrder", v.replace(/[^\d-]/g, ""))} width={160} />
      </Card>

      <Card title="Search engines (SEO)">
        <TextInput
          label="Page link"
          description={isNew ? `/product/${f.slug || "…"}` : `/product/${f.slug || "…"} · changing the link of a live product breaks links already shared`}
          value={f.slug}
          onChange={(v) => {
            slugTouched.current = true;
            // keep what is typed (a trailing hyphen is fine mid-word); it is tidied when the field loses focus and on save
            set("slug", v.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/-{2,}/g, "-").slice(0, 100));
          }}
          onBlur={() => set("slug", slugify(f.slug))}
          width="100%"
        />
        <TextInput label="SEO title" isOptional value={f.metaTitle} onChange={(v) => set("metaTitle", v.slice(0, 160))} description={`${f.metaTitle.length}/60 recommended`} width="100%" />
        <TextArea label="SEO description" isOptional value={f.metaDescription} onChange={(v) => set("metaDescription", v.slice(0, 320))} description={`${f.metaDescription.length}/160 recommended`} rows={2} width="100%" />
      </Card>

      {/* sticky save bar, above the phone tab bar */}
      <div className="fixed inset-x-0 bottom-16 z-20 border-t border-border bg-surface px-4 py-3 shadow-med md:sticky md:bottom-0 md:rounded-container md:border">
        <HStack gap={2} hAlign="between" vAlign="center" className="mx-auto max-w-6xl">
          <Text type="supporting" color="secondary" maxLines={1}>{formError ? "Not saved: see the message at the top" : dirty ? "Unsaved changes" : isNew ? "Not saved yet" : "All changes saved"}</Text>
          <Button label={isNew ? "Create product" : "Save changes"} variant="primary" icon={<Icon icon={Save} />} isLoading={saving} onClick={save} />
        </HStack>
      </div>
    </VStack>
  );
}

export default ProductForm;
