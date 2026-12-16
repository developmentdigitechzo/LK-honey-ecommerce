"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { VStack } from "@astryxdesign/core/VStack";
import { HStack } from "@astryxdesign/core/HStack";
import { Grid } from "@astryxdesign/core/Grid";
import { Button } from "@astryxdesign/core/Button";
import { Icon } from "@astryxdesign/core/Icon";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { TextArea } from "@astryxdesign/core/TextArea";
import { Selector } from "@astryxdesign/core/Selector";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { Badge } from "@astryxdesign/core/Badge";
import { Banner } from "@astryxdesign/core/Banner";
import { List, ListItem } from "@astryxdesign/core/List";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { Card as AxCard } from "@astryxdesign/core/Card";
import { Eye, EyeOff, MessageSquare, Plus, RefreshCw, Star, Trash2 } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { Drawer, PageHead, Tabs, LoadingState, ErrorState, useApi } from "@/components/admin/ui";
import { KpiTile } from "@/components/admin/widgets";
import type { ReviewItem } from "@/lib/reviews-store";

type TabKey = "pending" | "approved" | "all";
const SOURCES = ["WhatsApp", "Phone call", "In person", "Instagram / Facebook", "Google", "Other"];

const stars = (n: number) => `${n} of 5 stars`;

export default function AdminReviewsPage() {
  const { call, say } = useApi();
  const [reviews, setReviews] = useState<ReviewItem[] | null>(null);
  const [error, setError] = useState("");
  const [q, setQ] = useState("");
  const [tab, setTab] = useState<TabKey>("pending");
  const [rating, setRating] = useState("all");
  const [openId, setOpenId] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<ReviewItem | null>(null);
  const [busyId, setBusyId] = useState("");
  const [adding, setAdding] = useState(false);

  const load = useCallback(async () => {
    setError("");
    try {
      const r = await fetch("/api/reviews", { cache: "no-store" }).then((x) => x.json());
      if (!r?.success) throw new Error(r?.error || "Could not load reviews.");
      setReviews(r.reviews || []);
    } catch (e: any) {
      setError(e.message || "Could not load reviews.");
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const counts = useMemo(() => {
    const list = reviews || [];
    return { all: list.length, pending: list.filter((r) => r.status !== "approved").length, approved: list.filter((r) => r.status === "approved").length };
  }, [reviews]);

  // The average only counts reviews that are live on the site; with none there is nothing to average.
  const avg = useMemo(() => {
    const live = (reviews || []).filter((r) => r.status === "approved");
    return live.length ? (live.reduce((a, r) => a + r.rating, 0) / live.length).toFixed(1) : "—";
  }, [reviews]);

  const shown = useMemo(() => {
    const term = q.trim().toLowerCase();
    return (reviews || []).filter((r) => {
      if (tab === "pending" && r.status === "approved") return false;
      if (tab === "approved" && r.status !== "approved") return false;
      if (rating !== "all" && r.rating !== Number(rating)) return false;
      if (!term) return true;
      return [r.name, r.comment, r.productName, r.location, r.source].some((v) => (v || "").toLowerCase().includes(term));
    });
  }, [reviews, q, tab, rating]);

  const open = reviews?.find((r) => r.id === openId) || null;

  const setStatus = async (r: ReviewItem, status: "approved" | "pending") => {
    setBusyId(r.id);
    const res = await call("/api/reviews", { method: "PATCH", body: { id: r.id, status } });
    setBusyId("");
    if (res?.review) {
      setReviews((list) => (list || []).map((x) => (x.id === r.id ? { ...x, ...res.review, source: x.source, addedByAdmin: x.addedByAdmin } : x)));
      say("ok", status === "approved" ? "Review is now live on the website" : "Review hidden from the website");
    }
  };

  const remove = async () => {
    if (!toDelete) return;
    const r = toDelete;
    setBusyId(r.id);
    const res = await call(`/api/reviews?id=${encodeURIComponent(r.id)}`, { method: "DELETE" });
    setBusyId("");
    setToDelete(null);
    if (res) {
      setReviews((list) => (list || []).filter((x) => x.id !== r.id));
      setOpenId(null);
      say("ok", "Review deleted");
    }
  };

  return (
    <AdminShell title="Reviews">
      <PageHead
        title="Reviews"
        sub="Nothing goes live on the website until you approve it"
        action={
          <>
            <Button label="Refresh" variant="ghost" icon={<Icon icon={RefreshCw} />} onClick={load} />
            <Button label="Add a review" variant="primary" icon={<Icon icon={Plus} />} onClick={() => setAdding(true)} />
          </>
        }
      />

      {reviews && (
        <Grid columns={{ minWidth: 150, repeat: "fill" }} gap={3}>
          <KpiTile label="Waiting for approval" value={counts.pending} icon={EyeOff} />
          <KpiTile label="Live on the website" value={counts.approved} icon={Eye} />
          <KpiTile label="Average (live reviews)" value={avg} icon={Star} hint={counts.approved ? `from ${counts.approved} review${counts.approved === 1 ? "" : "s"}` : "No live reviews yet"} />
        </Grid>
      )}

      <TextInput label="Search reviews" isLabelHidden placeholder="Customer, product or comment" startIcon="search" value={q} onChange={setQ} hasClear width="100%" inputMode="search" />
      <Tabs
        value={tab}
        onChange={(k) => setTab(k as TabKey)}
        tabs={[
          { key: "pending", label: "Needs approval", count: counts.pending },
          { key: "approved", label: "Live", count: counts.approved },
          { key: "all", label: "All", count: counts.all },
        ]}
      />
      <Selector
        label="Rating"
        isLabelHidden
        value={rating}
        onChange={(v) => setRating(v || "all")}
        options={[
          { value: "all", label: "All ratings" },
          ...[5, 4, 3, 2, 1].map((n) => ({ value: String(n), label: `${n} star${n === 1 ? "" : "s"}` })),
        ]}
      />

      {error ? (
        <ErrorState message={error} onRetry={load} />
      ) : !reviews ? (
        <LoadingState />
      ) : shown.length === 0 ? (
        <AxCard>
          <EmptyState
            icon={<Icon icon={MessageSquare} size="lg" color="secondary" />}
            title={reviews.length === 0 ? "No reviews yet" : "No reviews here"}
            description={
              reviews.length === 0
                ? "Reviews customers send from the website appear here for you to approve. You can also add one a customer sent you by WhatsApp."
                : q || rating !== "all"
                ? "Try a different search or rating."
                : tab === "pending"
                ? "Nothing is waiting for approval."
                : "No reviews are live yet."
            }
          />
        </AxCard>
      ) : (
        <AxCard padding={0}>
          <List hasDividers>
            {shown.map((r) => (
              <ListItem
                key={r.id}
                align="start"
                onClick={() => setOpenId(r.id)}
                label={`${r.name} · ${stars(r.rating)}`}
                description={
                  <VStack gap={1}>
                    <Text type="supporting" color="secondary" maxLines={2}>{r.comment}</Text>
                    <HStack gap={1} wrap="wrap">
                      {r.status === "approved" ? <Badge variant="success" label="Live" /> : <Badge variant="warning" label="Needs approval" />}
                      {r.verified ? <Badge variant="info" label="Verified purchase" /> : null}
                      {r.addedByAdmin ? <Badge label={`Added by admin · ${r.source || "no source"}`} /> : null}
                      {r.productName ? <Badge label={r.productName} /> : null}
                    </HStack>
                  </VStack>
                }
              />
            ))}
          </List>
        </AxCard>
      )}

      {open && (
        <Drawer title={open.name} subtitle={`${stars(open.rating)} · ${open.date}`} onClose={() => setOpenId(null)}>
          <HStack gap={1} wrap="wrap">
            {open.status === "approved" ? <Badge variant="success" label="Live" /> : <Badge variant="warning" label="Needs approval" />}
            {open.verified ? <Badge variant="info" label="Verified purchase" /> : <Badge label="Not a verified purchase" />}
            {open.addedByAdmin ? <Badge label={`Added by admin · ${open.source || "no source"}`} /> : null}
          </HStack>
          {open.productName && <Text color="secondary">For: {open.productName}</Text>}
          {open.location && <Text color="secondary">From: {open.location}</Text>}
          <Text className="whitespace-pre-wrap break-words">{open.comment}</Text>
          {open.status === "approved" ? (
            <Button label="Hide from website" icon={<Icon icon={EyeOff} />} width="100%" isLoading={busyId === open.id} onClick={() => setStatus(open, "pending")} />
          ) : (
            <Button label="Approve and show on website" variant="primary" icon={<Icon icon={Eye} />} width="100%" isLoading={busyId === open.id} onClick={() => setStatus(open, "approved")} />
          )}
          <Button label="Delete review" variant="ghost" icon={<Icon icon={Trash2} />} width="100%" onClick={() => setToDelete(open)} />
        </Drawer>
      )}

      {adding && (
        <AddReview
          onClose={() => setAdding(false)}
          onAdded={(r) => {
            setReviews((list) => [r, ...(list || [])]);
            setTab("pending");
            setAdding(false);
            say("ok", "Review saved. Approve it when you are ready to show it on the website.");
          }}
        />
      )}

      <AlertDialog
        isOpen={!!toDelete}
        onOpenChange={(o) => !o && setToDelete(null)}
        title="Delete this review?"
        description="It is removed from the website and cannot be brought back."
        actionLabel="Delete"
        onAction={remove}
        isActionLoading={!!toDelete && busyId === toDelete.id}
      />
    </AdminShell>
  );
}

function AddReview({ onClose, onAdded }: { onClose: () => void; onAdded: (r: ReviewItem) => void }) {
  const { call, say } = useApi();
  const [name, setName] = useState("");
  const [rating, setRating] = useState("5");
  const [comment, setComment] = useState("");
  const [source, setSource] = useState("WhatsApp");
  const [productName, setProductName] = useState("");
  const [orderId, setOrderId] = useState("");
  const [tried, setTried] = useState(false);
  const [saving, setSaving] = useState(false);

  const errors = {
    name: name.trim() ? "" : "Enter the customer's name",
    comment: comment.trim() ? "" : "Enter what the customer said",
    source: source ? "" : "Say where this came from",
  };
  const bad = Object.values(errors).some(Boolean);
  const st = (k: keyof typeof errors) => (tried && errors[k] ? { type: "error" as const, message: errors[k] } : undefined);

  const save = async () => {
    setTried(true);
    if (bad) return;
    setSaving(true);
    // `verified` is never sent: a review is only verified when it is tied to a real order id the server can find.
    const r = await call("/api/reviews", {
      method: "POST",
      body: {
        name: name.trim(),
        rating: Number(rating),
        comment: comment.trim(),
        source,
        productName: productName.trim() || undefined,
        verifiedOrderId: orderId.trim() || undefined,
      },
    });
    setSaving(false);
    if (r?.review) {
      if (orderId.trim() && !r.review.verified) say("err", "That order ID was not found (or was cancelled), so the review is not marked as a verified purchase.");
      onAdded(r.review);
    }
  };

  return (
    <Drawer title="Add a review" subtitle="Only add reviews real customers gave you" onClose={onClose}>
      {tried && bad && <Banner status="error" title="Fix the highlighted fields." collapsible={false} />}
      <TextInput label="Customer name" value={name} onChange={setName} status={st("name")} width="100%" />
      <SegmentedControl label="Stars" value={rating} onChange={setRating} layout="fill">
        {["1", "2", "3", "4", "5"].map((n) => (
          <SegmentedControlItem key={n} value={n} label={`${n} ★`} />
        ))}
      </SegmentedControl>
      <TextArea label="What they said" value={comment} onChange={setComment} rows={4} maxLength={1000} status={st("comment")} width="100%" />
      <Selector label="Where did this review come from?" isRequired value={source} onChange={(v) => setSource(v || "")} options={SOURCES.map((s) => ({ value: s, label: s }))} status={st("source")} />
      <TextInput label="Product" isOptional placeholder="e.g. Wild Forest Honey" value={productName} onChange={setProductName} width="100%" />
      <TextInput
        label="Order ID"
        isOptional
        description="Only fill this if the customer bought on the website. A real order ID marks the review as a verified purchase."
        value={orderId}
        onChange={setOrderId}
        width="100%"
      />
      <Banner status="info" title="It starts as pending" description="You approve it from the list before it shows on the website." collapsible={false} />
      <Button label="Save review" variant="primary" width="100%" isLoading={saving} onClick={save} />
    </Drawer>
  );
}
