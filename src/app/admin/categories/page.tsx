"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { VStack } from "@astryxdesign/core/VStack";
import { HStack } from "@astryxdesign/core/HStack";
import { Button } from "@astryxdesign/core/Button";
import { IconButton } from "@astryxdesign/core/IconButton";
import { Icon } from "@astryxdesign/core/Icon";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { TextArea } from "@astryxdesign/core/TextArea";
import { Switch } from "@astryxdesign/core/Switch";
import { Badge } from "@astryxdesign/core/Badge";
import { Banner } from "@astryxdesign/core/Banner";
import { List, ListItem } from "@astryxdesign/core/List";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { Card as AxCard } from "@astryxdesign/core/Card";
import { FolderTree, ImageIcon, Pencil, Plus, RefreshCw, Trash2, Upload } from "lucide-react";
import { BRAND } from "@/config/brand";
import { AdminShell } from "@/components/admin/AdminShell";
import { Drawer, PageHead, LoadingState, ErrorState, useApi } from "@/components/admin/ui";
import { prepareImageForUpload } from "@/lib/compress-image";
import type { Category } from "@/types";

const slugify = (v: string) => v.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

interface Form {
  id?: string;
  name: string;
  slug: string;
  image: string;
  description: string;
  published: boolean;
}
const blank = (): Form => ({ name: "", slug: "", image: "", description: "", published: true });

function Thumb({ src }: { src?: string }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <span aria-hidden className="flex h-12 w-12 shrink-0 items-center justify-center rounded-element bg-muted text-secondary">
        <Icon icon={ImageIcon} />
      </span>
    );
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="" onError={() => setFailed(true)} className="h-12 w-12 shrink-0 rounded-element border border-border object-cover" />;
}

export default function AdminCategoriesPage() {
  const { call, say } = useApi();
  const [categories, setCategories] = useState<Category[] | null>(null);
  const [error, setError] = useState("");
  const [q, setQ] = useState("");
  const [form, setForm] = useState<Form | null>(null);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [toDelete, setToDelete] = useState<Category | null>(null);
  const [busyId, setBusyId] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    setError("");
    try {
      const r = await fetch("/api/categories", { cache: "no-store" }).then((x) => x.json());
      if (!r?.success || !Array.isArray(r.categories)) throw new Error(r?.error || "Could not load categories.");
      setCategories(r.categories);
    } catch (e: any) {
      setError(e.message || "Could not load categories.");
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const shown = useMemo(() => {
    const term = q.trim().toLowerCase();
    return (categories || []).filter((c) => !term || c.name.toLowerCase().includes(term) || c.slug.toLowerCase().includes(term));
  }, [categories, q]);

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => (f ? { ...f, [k]: v } : f));

  const edit = (c: Category) => {
    setFormError("");
    setForm({ id: c.id, name: c.name, slug: c.slug, image: c.image || "", description: c.description || "", published: c.status !== "Unpublished" });
  };

  const onFile = async (files: FileList | null) => {
    const raw = files?.[0];
    if (fileRef.current) fileRef.current.value = "";
    if (!raw) return;
    setUploading(true);
    try {
      const file = await prepareImageForUpload(raw);
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const d = await res.json().catch(() => ({}));
      if (!res.ok || !d.url) throw new Error(d.error || "Upload failed");
      set("image", d.url); // only a real uploaded URL is ever stored; a failure keeps the previous image
    } catch (e: any) {
      say("err", e.message || "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  const save = async () => {
    if (!form) return;
    if (!form.name.trim()) return setFormError("Enter a category name.");
    if (!form.slug.trim()) return setFormError("The name needs letters or numbers so a web address can be made.");
    if (uploading || form.image.startsWith("blob:")) return setFormError("Wait for the photo to finish uploading.");
    setFormError("");
    const body = {
      name: form.name.trim(),
      slug: form.slug.trim(),
      image: form.image || BRAND.logo.badge,
      description: form.description.trim(),
      status: form.published ? "Published" : "Unpublished",
    };
    setSaving(true);
    const r = await call("/api/categories", { method: form.id ? "PUT" : "POST", body: form.id ? { id: form.id, ...body } : body });
    setSaving(false);
    if (!r?.category) return;
    setCategories((list) => (form.id ? (list || []).map((c) => (c.id === form.id ? { ...c, ...r.category } : c)) : [r.category, ...(list || [])]));
    say("ok", form.id ? `${r.category.name} saved` : `${r.category.name} added`);
    setForm(null);
  };

  const toggle = async (c: Category, published: boolean) => {
    setBusyId(c.id);
    const r = await call("/api/categories", { method: "PUT", body: { id: c.id, status: published ? "Published" : "Unpublished" } });
    setBusyId("");
    if (r?.category) {
      setCategories((list) => (list || []).map((x) => (x.id === c.id ? { ...x, status: published ? "Published" : "Unpublished" } : x)));
      say("ok", published ? `${c.name} is now shown in the shop` : `${c.name} is hidden from the shop`);
    }
  };

  const remove = async () => {
    if (!toDelete) return;
    const c = toDelete;
    setBusyId(c.id);
    const r = await call(`/api/categories?id=${encodeURIComponent(c.id)}`, { method: "DELETE" });
    setBusyId("");
    setToDelete(null);
    if (r) {
      setCategories((list) => (list || []).filter((x) => x.id !== c.id));
      say("ok", `${c.name} deleted`);
    }
  };

  return (
    <AdminShell title="Categories">
      <PageHead
        title="Categories"
        sub={categories ? `${categories.length} categor${categories.length === 1 ? "y" : "ies"}` : "Groups that organise the shop"}
        action={
          <>
            <Button label="Refresh" variant="ghost" icon={<Icon icon={RefreshCw} />} onClick={load} />
            <Button label="New category" variant="primary" icon={<Icon icon={Plus} />} onClick={() => { setFormError(""); setForm(blank()); }} />
          </>
        }
      />

      {categories && categories.length > 4 && (
        <TextInput label="Search categories" isLabelHidden placeholder="Search by name" startIcon="search" value={q} onChange={setQ} hasClear width="100%" inputMode="search" />
      )}

      {error ? (
        <ErrorState message={error} onRetry={load} />
      ) : !categories ? (
        <LoadingState rows={3} />
      ) : shown.length === 0 ? (
        <AxCard>
          <EmptyState
            icon={<Icon icon={FolderTree} size="lg" color="secondary" />}
            title={categories.length === 0 ? "No categories yet" : "No categories match"}
            description={categories.length === 0 ? "Add a category such as Honey Gift Packs so shoppers can browse." : "Try a different name."}
            actions={categories.length === 0 ? <Button label="New category" variant="primary" onClick={() => setForm(blank())} /> : undefined}
          />
        </AxCard>
      ) : (
        <AxCard padding={0}>
          <List hasDividers>
            {shown.map((c) => (
              <ListItem
                key={c.id}
                align="start"
                startContent={<Thumb src={c.image} />}
                label={<Text weight="bold" maxLines={1}>{c.name}</Text>}
                description={
                  <VStack gap={1}>
                    <Text type="supporting" color="secondary" maxLines={1}>/category/{c.slug}</Text>
                    <HStack gap={1} wrap="wrap">
                      {c.status === "Unpublished" ? <Badge label="Hidden" /> : <Badge variant="success" label="Shown in shop" />}
                      <Badge label={`${c.itemCount || 0} product${c.itemCount === 1 ? "" : "s"}`} />
                    </HStack>
                  </VStack>
                }
                endContent={
                  <HStack gap={1} vAlign="center">
                    <Switch label={`${c.name} shown in shop`} isLabelHidden value={c.status !== "Unpublished"} isLoading={busyId === c.id} onChange={(v) => toggle(c, v)} />
                    <IconButton label={`Edit ${c.name}`} variant="ghost" icon={<Icon icon={Pencil} />} onClick={() => edit(c)} />
                    <IconButton label={`Delete ${c.name}`} variant="ghost" icon={<Icon icon={Trash2} />} onClick={() => setToDelete(c)} />
                  </HStack>
                }
              />
            ))}
          </List>
        </AxCard>
      )}

      {form && (
        <Drawer title={form.id ? `Edit ${form.name || "category"}` : "New category"} onClose={() => setForm(null)}>
          {formError && <Banner status="error" title={formError} collapsible={false} />}
          <TextInput
            label="Name"
            value={form.name}
            onChange={(v) => setForm((f) => (f ? { ...f, name: v, slug: f.id ? f.slug : slugify(v) } : f))}
            width="100%"
          />
          <TextInput
            label="Web address"
            description={form.id ? "Fixed after the category is created, so existing links keep working" : "Made from the name"}
            value={`/category/${form.slug}`}
            isReadOnly
            onChange={() => {}}
            width="100%"
          />
          <TextArea label="Description" isOptional value={form.description} onChange={(v) => set("description", v)} rows={3} width="100%" />
          <VStack gap={2}>
            <Text type="label">Photo</Text>
            <HStack gap={3} vAlign="center">
              <Thumb src={form.image} />
              <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => onFile(e.target.files)} aria-label="Upload category photo" />
              <Button label={form.image ? "Change photo" : "Upload photo"} icon={<Icon icon={Upload} />} isLoading={uploading} onClick={() => fileRef.current?.click()} />
            </HStack>
          </VStack>
          <Switch label="Show in the shop" description="Off = hidden from shoppers, still here for you" value={form.published} onChange={(v) => set("published", v)} />
          <Button label={form.id ? "Save category" : "Add category"} variant="primary" width="100%" isLoading={saving} isDisabled={uploading} onClick={save} />
        </Drawer>
      )}

      <AlertDialog
        isOpen={!!toDelete}
        onOpenChange={(o) => !o && setToDelete(null)}
        title={`Delete ${toDelete?.name || "category"}?`}
        description={
          toDelete && (toDelete.itemCount || 0) > 0
            ? `${toDelete.itemCount} product${toDelete.itemCount === 1 ? " is" : "s are"} in this category. They stay in your product list but will no longer be grouped here. Links to this category stop working.`
            : "Links to this category stop working."
        }
        actionLabel="Delete"
        onAction={remove}
        isActionLoading={!!toDelete && busyId === toDelete.id}
      />
    </AdminShell>
  );
}
