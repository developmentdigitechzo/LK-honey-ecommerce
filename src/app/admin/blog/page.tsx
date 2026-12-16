"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { VStack } from "@astryxdesign/core/VStack";
import { HStack } from "@astryxdesign/core/HStack";
import { Grid } from "@astryxdesign/core/Grid";
import { Button } from "@astryxdesign/core/Button";
import { Icon } from "@astryxdesign/core/Icon";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { TextArea } from "@astryxdesign/core/TextArea";
import { Selector } from "@astryxdesign/core/Selector";
import { DateTimeInput } from "@astryxdesign/core/DateTimeInput";
import { Badge } from "@astryxdesign/core/Badge";
import { Banner } from "@astryxdesign/core/Banner";
import { Collapsible } from "@astryxdesign/core/Collapsible";
import { List, ListItem } from "@astryxdesign/core/List";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { Card as AxCard } from "@astryxdesign/core/Card";
import { ExternalLink, FileText, Pencil, Plus, RefreshCw, Sparkles, Trash2, UploadCloud } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { Drawer, PageHead, LoadingState, ErrorState, fmtDay, fromLocalInput, toLocalInput, useApi } from "@/components/admin/ui";
import { KpiTile } from "@/components/admin/widgets";
import { contentToBlocks, contentPlainText, toEditorHtml } from "@/lib/rich-html";
import { RichEditor } from "./RichEditor";
import { BRAND } from "@/config/brand";

export type BlogPost = {
  id?: string;
  slug: string;
  title: string;
  excerpt: string;
  content: string;
  featureImage: string;
  category: string;
  tags?: string[] | string;
  status: "draft" | "scheduled" | "published";
  publishAt?: string;
  metaTitle?: string;
  metaDescription?: string;
  updatedAt?: string;
  createdAt?: string;
  author?: string;
};

type DT = React.ComponentProps<typeof DateTimeInput>["value"];
type Live = "draft" | "scheduled" | "live";

const blankPost = (): BlogPost => ({
  slug: "",
  title: "",
  excerpt: "",
  content: "",
  featureImage: "",
  category: "Recipes & Uses",
  tags: [],
  status: "draft",
  publishAt: new Date().toISOString(),
  metaTitle: "",
  metaDescription: "",
  author: BRAND.name,
});

const SUGGESTED_CATEGORIES = ["Recipes & Uses", "Storage & Care", "From the Farm", "Brand Stories", "News & Offers"];

const slugify = (v: string) => v.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80);
const isFuture = (iso?: string) => !!iso && new Date(iso).getTime() > Date.now();

/** What the shopper actually sees: a post is live only when published and its date has arrived. */
function liveState(p: Pick<BlogPost, "status" | "publishAt">): Live {
  if (p.status === "draft") return "draft";
  return isFuture(p.publishAt) ? "scheduled" : "live";
}

function StatusBadge({ p }: { p: BlogPost }) {
  const s = liveState(p);
  if (s === "live") return <Badge variant="success" label="Live" />;
  if (s === "scheduled") return <Badge variant="info" label={`Scheduled for ${fmtDay(p.publishAt)}`} />;
  return <Badge label="Draft" />;
}

function readingTime(text: string) {
  const words = contentPlainText(text || "").split(/\s+/).filter(Boolean).length;
  return `${Math.max(1, Math.ceil(words / 180))} min read`;
}

export default function BlogAdminCMS() {
  const { call, say } = useApi();
  const [posts, setPosts] = useState<BlogPost[] | null>(null);
  const [error, setError] = useState("");
  const [categories, setCategories] = useState<string[]>(SUGGESTED_CATEGORIES);
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<BlogPost | null>(null);
  const [preview, setPreview] = useState<BlogPost | null>(null);
  const [toDelete, setToDelete] = useState<BlogPost | null>(null);
  const [busyId, setBusyId] = useState("");

  const load = useCallback(async () => {
    setError("");
    try {
      const r = await fetch("/api/admin/blog", { cache: "no-store" }).then((x) => x.json());
      if (!r?.success) throw new Error(r?.error || "Could not load articles.");
      setPosts(r.posts || []);
      if (Array.isArray(r.categories) && r.categories.length) setCategories(r.categories);
    } catch (e: any) {
      setError(e.message || "Could not load articles.");
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const counts = useMemo(() => {
    const l = (posts || []).map(liveState);
    return { live: l.filter((s) => s === "live").length, scheduled: l.filter((s) => s === "scheduled").length, draft: l.filter((s) => s === "draft").length };
  }, [posts]);

  const shown = useMemo(() => {
    const term = q.trim().toLowerCase();
    return (posts || []).filter((p) => !term || [p.title, p.category, p.author, p.excerpt].some((v) => (v || "").toLowerCase().includes(term)));
  }, [posts, q]);

  const remove = async () => {
    if (!toDelete?.id) return;
    const p = toDelete;
    setBusyId(p.id!);
    const r = await call(`/api/admin/blog?id=${encodeURIComponent(p.id!)}`, { method: "DELETE" });
    setBusyId("");
    setToDelete(null);
    if (r?.success) {
      setPosts((l) => (l || []).filter((x) => x.id !== p.id));
      setPreview(null);
      say("ok", "Article deleted");
    }
  };

  return (
    <AdminShell title="Blog">
      <PageHead
        title="Blog"
        sub="Recipes, storage tips and farm stories for the website"
        action={
          <>
            <Button label="Refresh" variant="ghost" icon={<Icon icon={RefreshCw} />} onClick={load} />
            <Button label="View blog" variant="ghost" icon={<Icon icon={ExternalLink} />} href="/blog" target="_blank" rel="noopener noreferrer" />
            <Button label="Write an article" variant="primary" icon={<Icon icon={Plus} />} onClick={() => setEditing(blankPost())} />
          </>
        }
      />

      {posts && posts.length > 0 && <Grid columns={{ minWidth: 120, repeat: "fill" }} gap={3}>
          <KpiTile label="Live" value={counts.live} />
          <KpiTile label="Scheduled" value={counts.scheduled} />
          <KpiTile label="Drafts" value={counts.draft} />
        </Grid>}

      {posts && posts.length > 4 && <TextInput label="Search articles" isLabelHidden placeholder="Title, category or author" startIcon="search" value={q} onChange={setQ} hasClear width="100%" inputMode="search" />}

      {error ? (
        <ErrorState message={error} onRetry={load} />
      ) : !posts ? (
        <LoadingState />
      ) : shown.length === 0 ? (
        <AxCard>
          <EmptyState
            icon={<Icon icon={FileText} size="lg" color="secondary" />}
            title={posts.length === 0 ? "No articles yet" : "No articles match"}
            description={posts.length === 0 ? "Write your first article about a recipe, how to store honey, or a story from the farm." : "Try a different word."}
            actions={posts.length === 0 ? <Button label="Write an article" variant="primary" onClick={() => setEditing(blankPost())} /> : undefined}
          />
        </AxCard>
      ) : (
        <AxCard padding={0}>
          <List hasDividers>
            {shown.map((p) => (
              <ListItem
                key={p.id || p.slug}
                align="start"
                onClick={() => setPreview(p)}
                label={<Text weight="bold" className="break-words">{p.title}</Text>}
                description={
                  <VStack gap={1}>
                    <Text type="supporting" color="secondary" maxLines={2}>{p.excerpt}</Text>
                    <HStack gap={1} wrap="wrap" vAlign="center">
                      <StatusBadge p={p} />
                      {p.category ? <Badge label={p.category} /> : null}
                      <Text type="supporting" color="secondary">{fmtDay(p.publishAt || p.updatedAt)}</Text>
                    </HStack>
                  </VStack>
                }
              />
            ))}
          </List>
        </AxCard>
      )}

      {preview && (
        <Drawer title={preview.title} subtitle={`${preview.category || "General"} · ${readingTime(preview.content)}`} onClose={() => setPreview(null)} width={640}>
          <HStack gap={1} wrap="wrap">
            <StatusBadge p={preview} />
            <Text type="supporting" color="secondary">By {preview.author || BRAND.name}</Text>
          </HStack>
          {preview.featureImage && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview.featureImage} alt="" className="max-h-64 w-full rounded-element border border-border object-cover" />
          )}
          <div className="lk-prose break-words">
            {contentToBlocks(preview.content || "").map((b, i) => (b.type === "html" ? <div key={i} dangerouslySetInnerHTML={{ __html: b.html }} /> : null))}
          </div>
          <Button label="Edit" variant="primary" icon={<Icon icon={Pencil} />} width="100%" onClick={() => { setEditing({ ...preview, content: toEditorHtml(preview.content || "") }); setPreview(null); }} />
          {liveState(preview) === "live" && <Button label="Open on the website" icon={<Icon icon={ExternalLink} />} width="100%" href={`/blog/${preview.slug}`} target="_blank" rel="noopener noreferrer" />}
          <Button label="Delete article" variant="ghost" icon={<Icon icon={Trash2} />} width="100%" onClick={() => setToDelete(preview)} />
        </Drawer>
      )}

      {editing && (
        <Editor
          key={editing.id || "new"}
          init={editing}
          categories={categories}
          call={call}
          say={say}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            load();
          }}
        />
      )}

      <AlertDialog
        isOpen={!!toDelete}
        onOpenChange={(o) => !o && setToDelete(null)}
        title={`Delete "${toDelete?.title || "this article"}"?`}
        description="It is removed from the website and cannot be brought back."
        actionLabel="Delete"
        onAction={remove}
        isActionLoading={!!toDelete && busyId === toDelete.id}
      />
    </AdminShell>
  );
}

/* ------------------------------------------------------------------ editor */

type Confirm = null | "unpublish" | "reschedule" | "discard";

function Editor({ init, categories, call, say, onClose, onSaved }: { init: BlogPost; categories: string[]; call: any; say: any; onClose: () => void; onSaved: () => void }) {
  const [post, setPost] = useState<BlogPost>(() => ({ ...init, content: init.content || "" }));
  const [slugCustom, setSlugCustom] = useState(!!init.id);
  const [busy, setBusy] = useState("");
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [tried, setTried] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const baseline = useRef(JSON.stringify({ ...init, content: init.content || "" }));

  const dirty = JSON.stringify(post) !== baseline.current;
  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty]);

  const wasLive = !!init.id && liveState(init) === "live";
  const wasPublishedState = !!init.id && init.status !== "draft";
  const future = isFuture(post.publishAt);
  const set = <K extends keyof BlogPost>(k: K, v: BlogPost[K]) => setPost((p) => ({ ...p, [k]: v }));
  const catOptions = Array.from(new Set([...(post.category ? [post.category] : []), ...categories]));

  const errors: Record<string, string> = {};
  if (post.title.trim().length < 5) errors.title = "Add a title (at least 5 letters)";
  if (!post.slug.trim()) errors.slug = "The web address cannot be empty";
  const publishErrors: Record<string, string> = {};
  if (!post.featureImage.trim()) publishErrors.featureImage = "Add a cover picture before publishing";
  if (!contentPlainText(post.content) && !/<(img|table)\b/i.test(post.content)) publishErrors.content = "Write something in the article before publishing";
  const st = (k: string, pub = false) => {
    const m = errors[k] || (pub ? publishErrors[k] : "");
    return tried && m ? { type: "error" as const, message: m } : undefined;
  };

  const onTitle = (v: string) => setPost((p) => ({ ...p, title: v, slug: slugCustom ? p.slug : slugify(v) }));

  const upload = async (file: File | undefined) => {
    if (!file) return;
    setBusy("upload");
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const d = await res.json().catch(() => ({}));
      if (!d.success && !d.url) throw new Error(d.error || "Upload failed");
      set("featureImage", d.url);
      say("ok", "Cover picture uploaded");
    } catch (e: any) {
      say("err", e.message || "Could not upload the picture");
    } finally {
      setBusy("");
    }
  };

  const aiDraft = async () => {
    const topic = post.title.trim();
    if (topic.length < 5) return say("err", "Type a short title or topic first (at least 5 letters).");
    setBusy("ai");
    const res = await call("/api/admin/ai", { body: { kind: "blog", topic, keywords: post.category || "" } });
    setBusy("");
    if (!res?.success || !res.draft) return;
    const d = res.draft;
    setPost((p) => ({
      ...p,
      title: d.title || p.title,
      slug: !slugCustom && d.slug ? d.slug : p.slug,
      excerpt: d.excerpt || p.excerpt,
      metaTitle: d.metaTitle || p.metaTitle,
      metaDescription: d.metaDescription || p.metaDescription,
      content: d.content ? toEditorHtml(String(d.content)) : p.content,
    }));
    say("ok", "AI wrote a draft. Read it and fix anything that is not true before you publish.");
  };

  /** status: what to store. "published" is sent as "scheduled" when the date is still ahead. */
  const save = async (target: "draft" | "publish") => {
    setTried(true);
    if (Object.keys(errors).length || (target === "publish" && Object.keys(publishErrors).length)) return;
    const status: BlogPost["status"] = target === "draft" ? "draft" : future ? "scheduled" : "published";
    setBusy(target);
    const res = await call("/api/admin/blog", {
      body: {
        ...post,
        title: post.title.trim(),
        status,
        publishAt: post.publishAt || new Date().toISOString(),
        metaTitle: post.metaTitle || `${post.title.trim()} | ${BRAND.name}`,
        metaDescription: post.metaDescription || post.excerpt || post.title,
      },
    });
    setBusy("");
    setConfirm(null);
    if (res?.success) {
      say("ok", status === "draft" ? "Saved as a draft. It is not on the website." : status === "scheduled" ? `Scheduled. It goes live on ${fmtDay(post.publishAt)}.` : "Published");
      baseline.current = JSON.stringify(post);
      onSaved();
    }
  };

  const primaryLabel = wasLive && !future ? "Save changes" : future ? "Schedule" : "Publish";
  const onPrimary = () => {
    setTried(true);
    if (Object.keys(errors).length || Object.keys(publishErrors).length) return;
    if (wasLive && future) return setConfirm("reschedule");
    save("publish");
  };
  const close = () => (dirty ? setConfirm("discard") : onClose());

  return (
    <Drawer title={init.id ? "Edit article" : "New article"} subtitle={init.id ? undefined : "Saved as a draft until you publish"} onClose={close} width={760}>
      {tried && (Object.keys(errors).length > 0 || Object.keys(publishErrors).length > 0) && (
        <Banner status="error" title="Fix the highlighted fields." collapsible={false} />
      )}
      {wasLive && <Banner status="info" title="This article is live on the website" description="Saving changes updates it straight away." collapsible={false} />}

      <TextInput label="Title" isRequired value={post.title} onChange={onTitle} status={st("title")} width="100%" />
      <HStack>
        <Button label="Write a draft with AI" icon={<Icon icon={Sparkles} />} isLoading={busy === "ai"} onClick={aiDraft} />
      </HStack>
      <Grid columns={{ minWidth: 220, repeat: "fill" }} gap={3}>
        <Selector label="Category" value={post.category} onChange={(v) => v && set("category", v)} options={catOptions.map((c) => ({ value: c, label: c }))} />
        <TextInput
          label="Web address"
          description={wasLive ? "Changing this breaks links people already have" : "Made from the title"}
          value={post.slug}
          onChange={(v) => { setSlugCustom(true); set("slug", slugify(v)); }}
          status={st("slug")}
          width="100%"
        />
      </Grid>
      <DateTimeInput
        label="Publish date and time"
        description={future ? "In the future: it stays hidden until then" : "Now or in the past: it goes live when you publish"}
        value={(toLocalInput(post.publishAt) || undefined) as DT}
        onChange={(v) => set("publishAt", fromLocalInput(v || "") || new Date().toISOString())}
      />

      <VStack gap={2}>
        <TextInput label="Cover picture" isRequired description="A link, or upload one" placeholder="https://… or /uploads/…" value={post.featureImage} onChange={(v) => set("featureImage", v)} status={st("featureImage", true)} width="100%" />
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ""; }} aria-label="Upload cover picture" />
        <HStack gap={3} vAlign="center" wrap="wrap">
          <Button label="Upload a picture" icon={<Icon icon={UploadCloud} />} isLoading={busy === "upload"} onClick={() => fileRef.current?.click()} />
          {post.featureImage && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={post.featureImage} alt="" className="h-14 w-20 rounded-element border border-border object-cover" />
          )}
        </HStack>
      </VStack>

      <TextArea label="Short summary" isOptional description="Shown on article cards. Left empty, it is taken from the start of the article." value={post.excerpt} onChange={(v) => set("excerpt", v)} rows={3} width="100%" />

      <VStack gap={1}>
        <RichEditor value={post.content} onChange={(html) => set("content", html)} say={say} />
        {tried && publishErrors.content && <Text type="supporting" className="text-error-text">{publishErrors.content}</Text>}
      </VStack>

      <Collapsible trigger={<Text type="label">Search engine details (optional)</Text>} defaultIsOpen={false}>
        <VStack gap={3}>
          <TextInput label="Search title" isOptional placeholder={`${post.title || "Article title"} | ${BRAND.name}`} value={post.metaTitle || ""} onChange={(v) => set("metaTitle", v)} width="100%" />
          <TextArea label="Search description" isOptional value={post.metaDescription || ""} onChange={(v) => set("metaDescription", v)} rows={3} width="100%" />
        </VStack>
      </Collapsible>

      <Button label={primaryLabel} variant="primary" width="100%" isLoading={busy === "publish"} onClick={onPrimary} />
      {wasPublishedState ? (
        <Button label="Unpublish and save as draft" width="100%" isLoading={busy === "draft"} onClick={() => { setTried(true); if (!Object.keys(errors).length) setConfirm("unpublish"); }} />
      ) : (
        <Button label="Save draft" width="100%" isLoading={busy === "draft"} onClick={() => save("draft")} />
      )}
      <Button label="Close" variant="ghost" width="100%" onClick={close} />

      <AlertDialog
        isOpen={confirm === "unpublish"}
        onOpenChange={(o) => !o && setConfirm(null)}
        title="Take this article off the website?"
        description="It becomes a draft and visitors can no longer read it. You can publish it again any time."
        actionLabel="Unpublish"
        onAction={() => save("draft")}
        isActionLoading={busy === "draft"}
      />
      <AlertDialog
        isOpen={confirm === "reschedule"}
        onOpenChange={(o) => !o && setConfirm(null)}
        title="Hide this live article until the new date?"
        description={`It is live now. With this date it disappears from the website until ${fmtDay(post.publishAt)}.`}
        actionLabel="Schedule"
        onAction={() => save("publish")}
        isActionLoading={busy === "publish"}
      />
      <AlertDialog
        isOpen={confirm === "discard"}
        onOpenChange={(o) => !o && setConfirm(null)}
        title="Close without saving?"
        description="Your changes to this article will be lost."
        actionLabel="Discard changes"
        onAction={onClose}
      />
    </Drawer>
  );
}
