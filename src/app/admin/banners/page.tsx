"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { VStack } from "@astryxdesign/core/VStack";
import { HStack } from "@astryxdesign/core/HStack";
import { Button } from "@astryxdesign/core/Button";
import { Icon } from "@astryxdesign/core/Icon";
import { Text } from "@astryxdesign/core/Text";
import { Badge } from "@astryxdesign/core/Badge";
import { List, ListItem } from "@astryxdesign/core/List";
import { Banner } from "@astryxdesign/core/Banner";
import { Card as AxCard } from "@astryxdesign/core/Card";
import { ImageIcon, Trash2, Upload } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { Card, PageHead, LoadingState, ErrorState, useApi } from "@/components/admin/ui";
import { prepareImageForUpload } from "@/lib/compress-image";

/**
 * Site images: the photos the storefront reads by key (banners, story, page headers).
 * Keys come from the server (/api/site-images defaults + anything saved); these labels only make them readable.
 */
const LABELS: Record<string, { label: string; hint?: string }> = {
  home_hero_desktop: { label: "Home banner (desktop)", hint: "Wide 16:9, at least 1600 px" },
  home_hero_mobile: { label: "Home banner (phone)", hint: "Tall 4:5, at least 1080 px" },
  home_hero_blush: { label: "Home slide 1", hint: "16:9" },
  home_hero_plum: { label: "Home slide 2", hint: "16:9" },
  home_hero_navy: { label: "Home slide 3", hint: "16:9" },
  home_hero_mauve: { label: "Home slide 4", hint: "16:9" },
  home_story_image: { label: "Home: our story photo", hint: "4:5" },
  home_brand_promise: { label: "Home: brand promise", hint: "16:9" },
  home_gifting_image: { label: "Home: gifting", hint: "4:5" },
  home_lifestyle_family: { label: "Home: lifestyle photo", hint: "16:9" },
  home_community_bg: { label: "Home: community background", hint: "16:9" },
  home_bundle_box: { label: "Home: gift box", hint: "1:1" },
  story_banner: { label: "About page banner", hint: "16:9" },
  story_chapter_1: { label: "About: photo 1" },
  story_chapter_2: { label: "About: photo 2" },
  story_chapter_3: { label: "About: photo 3" },
  shop_banner: { label: "Shop page banner", hint: "16:9" },
  category_banner: { label: "Category page banner", hint: "16:9" },
  category_bottom_banner: { label: "Category page, bottom banner", hint: "16:9" },
  blog_banner: { label: "Blog banner", hint: "16:9" },
  contact_banner: { label: "Contact page banner", hint: "16:9" },
  contact_products_card: { label: "Contact: products card", hint: "1:1" },
  login_card_image: { label: "Customer login: side photo", hint: "4:5" },
  login_bg_banner: { label: "Customer login: background", hint: "16:9" },
};
/** Keys the current storefront reads even before they are saved once. */
const EXTRA_KEYS = ["home_hero_desktop", "home_hero_mobile", "home_gifting_image"];

const GROUPS: { title: string; prefix: string[] }[] = [
  { title: "Home page", prefix: ["home_"] },
  { title: "About", prefix: ["story_"] },
  { title: "Shop & categories", prefix: ["shop_", "category_"] },
  { title: "Other pages", prefix: ["blog_", "contact_", "login_"] },
];

const pretty = (key: string) => LABELS[key]?.label || key.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());

export default function SiteImagesPage() {
  const { call, say } = useApi();
  const [images, setImages] = useState<Record<string, string> | null>(null);
  const [keys, setKeys] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [busyKey, setBusyKey] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const target = useRef("");

  const load = useCallback(async () => {
    setError("");
    try {
      const r = await fetch("/api/site-images", { cache: "no-store" }).then((x) => x.json());
      if (!r?.success) throw new Error(r?.error || "Could not load site images.");
      const imgs: Record<string, string> = r.images || {};
      setImages(imgs);
      setKeys([...new Set([...EXTRA_KEYS, ...Object.keys(r.defaults || {}), ...Object.keys(imgs)])]);
    } catch (e: any) {
      setError(e.message);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const grouped = useMemo(() => {
    const used = new Set<string>();
    const out = GROUPS.map((g) => {
      const list = keys.filter((k) => g.prefix.some((p) => k.startsWith(p)));
      list.forEach((k) => used.add(k));
      return { title: g.title, keys: list };
    });
    const rest = keys.filter((k) => !used.has(k));
    if (rest.length) out.push({ title: "More", keys: rest });
    return out.filter((g) => g.keys.length);
  }, [keys]);

  const saveKey = async (key: string, url: string) => {
    setBusyKey(key);
    const r = await call("/api/site-images", { body: { images: { [key]: url } } });
    setBusyKey("");
    if (r?.images) {
      setImages(r.images);
      say("ok", url ? `${pretty(key)} updated` : `${pretty(key)} removed`);
    }
  };

  const onFile = async (files: FileList | null) => {
    const key = target.current;
    const raw = files?.[0];
    if (fileRef.current) fileRef.current.value = "";
    if (!raw || !key) return;
    setBusyKey(key);
    try {
      const file = await prepareImageForUpload(raw);
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const d = await res.json().catch(() => ({}));
      if (!res.ok || !d.url) throw new Error(d.error || "Upload failed");
      await saveKey(key, d.url);
    } catch (e: any) {
      say("err", e.message || "Upload failed");
      setBusyKey("");
    }
  };

  const filled = images ? keys.filter((k) => images[k]).length : 0;

  return (
    <AdminShell title="Site images">
      <PageHead title="Site images" sub={images ? `${filled} of ${keys.length} set` : "Banners and page photos"} />
      <Banner
        status="info"
        title="Use real LK photos where you can"
        description="Until a photo is uploaded the store shows a neutral placeholder."
        collapsible={false}
      />
      <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => onFile(e.target.files)} aria-label="Upload site image" />

      {error ? (
        <ErrorState message={error} onRetry={load} />
      ) : !images ? (
        <LoadingState rows={5} />
      ) : (
        <VStack gap={4}>
          {grouped.map((g) => (
            <Card key={g.title} title={g.title} padding={0}>
              <List hasDividers>
                {g.keys.map((key) => {
                  const url = images[key] || "";
                  return (
                    <ListItem
                      key={key}
                      startContent={
                        url ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={url} alt="" className="h-14 w-20 shrink-0 rounded-element border border-border object-cover" />
                        ) : (
                          <span aria-hidden className="flex h-14 w-20 shrink-0 items-center justify-center rounded-element bg-muted text-secondary">
                            <Icon icon={ImageIcon} />
                          </span>
                        )
                      }
                      label={pretty(key)}
                      description={
                        <HStack gap={1} wrap="wrap" vAlign="center">
                          {url ? <Badge variant="success" label="Set" /> : <Badge label="Placeholder" />}
                          {LABELS[key]?.hint && <Text type="supporting" color="secondary">{LABELS[key]!.hint}</Text>}
                        </HStack>
                      }
                      endContent={
                        <HStack gap={1}>
                          <Button
                            size="sm"
                            label={url ? "Replace" : "Upload"}
                            icon={<Icon icon={Upload} />}
                            isLoading={busyKey === key}
                            onClick={() => {
                              target.current = key;
                              fileRef.current?.click();
                            }}
                          />
                          {url && <Button size="sm" variant="ghost" label="Remove" isIconOnly icon={<Icon icon={Trash2} />} onClick={() => saveKey(key, "")} />}
                        </HStack>
                      }
                    />
                  );
                })}
              </List>
            </Card>
          ))}
          {keys.length === 0 && (
            <AxCard>
              <Text color="secondary">No image slots are defined yet.</Text>
            </AxCard>
          )}
        </VStack>
      )}
    </AdminShell>
  );
}
