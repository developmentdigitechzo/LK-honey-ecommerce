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
 * Only the keys the current storefront reads are listed (STOREFRONT_KEYS); saved values come from /api/site-images.
 */
const LABELS: Record<string, { label: string; hint?: string }> = {
  home_hero_desktop: { label: "Home banner (computer)", hint: "Wide photo, 2400 × 1350 px" },
  home_hero_mobile: { label: "Home banner (phone)", hint: "Tall photo, 1080 × 1500 px" },
  home_story_image: { label: "Home: our story photo", hint: "1600 × 1100 px" },
  home_gifting_image: { label: "Home: gifting banner", hint: "Wide photo, 2000 × 900 px" },
};
/** The only site-image keys the current storefront reads. Older keys from the previous design are not shown. */
const STOREFRONT_KEYS = ["home_hero_desktop", "home_hero_mobile", "home_story_image", "home_gifting_image"];

const GROUPS: { title: string; prefix: string[] }[] = [{ title: "Home page", prefix: ["home_"] }];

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
      setKeys(STOREFRONT_KEYS);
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
                          <img src={url} alt="" className="h-12 w-14 shrink-0 rounded-element border sm:h-14 sm:w-20 border-border object-cover" />
                        ) : (
                          <span aria-hidden className="flex h-12 w-14 shrink-0 items-center sm:h-14 sm:w-20 justify-center rounded-element bg-muted text-secondary">
                            <Icon icon={ImageIcon} />
                          </span>
                        )
                      }
                      label={<Text weight="semibold" maxLines={2}>{pretty(key)}</Text>}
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
