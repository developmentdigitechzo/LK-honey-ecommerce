"use client";

import React, { useCallback, useEffect, useState } from "react";
import { VStack } from "@astryxdesign/core/VStack";
import { HStack } from "@astryxdesign/core/HStack";
import { Grid } from "@astryxdesign/core/Grid";
import { Button } from "@astryxdesign/core/Button";
import { IconButton } from "@astryxdesign/core/IconButton";
import { Icon } from "@astryxdesign/core/Icon";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { TextArea } from "@astryxdesign/core/TextArea";
import { Selector } from "@astryxdesign/core/Selector";
import { Switch } from "@astryxdesign/core/Switch";
import { Badge } from "@astryxdesign/core/Badge";
import { Banner } from "@astryxdesign/core/Banner";
import { DateTimeInput } from "@astryxdesign/core/DateTimeInput";
import { List, ListItem } from "@astryxdesign/core/List";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { Card as AxCard } from "@astryxdesign/core/Card";
import { ArrowDown, ArrowUp, Megaphone, MessageSquareText, Pencil, Plus, Trash2 } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { Card, Drawer, PageHead, LoadingState, ErrorState, toLocalInput, fromLocalInput, useApi } from "@/components/admin/ui";

type Ann = { id: string; text: string; link?: string; active: boolean; order: number; startAt?: string; endAt?: string };
type Popup = any;
type DT = React.ComponentProps<typeof DateTimeInput>["value"];

const TYPE_LABEL: Record<string, string> = { whatsapp_optin: "WhatsApp opt-in", offer: "Offer / coupon", announcement: "Announcement", push_optin: "Browser notifications" };
const TRIGGER_LABEL = (p: Popup) => (p.trigger === "delay" ? `after ${p.triggerValue}s` : p.trigger === "scroll" ? `at ${p.triggerValue}% scroll` : "on exit intent");
const PAGES_LABEL: Record<string, string> = { all: "all pages", home: "home page", shop: "shop pages", product: "product pages", custom: "custom pages" };

export default function PopupsAdmin() {
  const { call, say } = useApi();
  const [anns, setAnns] = useState<Ann[] | null>(null);
  const [settings, setSettings] = useState({ rotateSeconds: 4, enabled: true });
  const [rotate, setRotate] = useState("4");
  const [popups, setPopups] = useState<Popup[] | null>(null);
  const [defaults, setDefaults] = useState<any>(null);
  const [error, setError] = useState("");
  const [newAnn, setNewAnn] = useState({ text: "", link: "" });
  const [editAnn, setEditAnn] = useState<Ann | null>(null);
  const [edit, setEdit] = useState<Popup | null>(null);
  const [busy, setBusy] = useState("");
  const [delAnn, setDelAnn] = useState<Ann | null>(null);
  const [delPopup, setDelPopup] = useState<Popup | null>(null);

  const load = useCallback(async () => {
    setError("");
    try {
      const [a, p] = await Promise.all([
        fetch("/api/admin/announcements", { cache: "no-store" }).then((x) => x.json()),
        fetch("/api/admin/popups", { cache: "no-store" }).then((x) => x.json()),
      ]);
      if (!a?.success || !p?.success) throw new Error(a?.error || p?.error || "Could not load popups.");
      setAnns(a.messages);
      setSettings(a.settings);
      setRotate(String(a.settings?.rotateSeconds ?? 4));
      setPopups(p.popups);
      setDefaults(p.defaults);
    } catch (e: any) {
      setError(e.message || "Could not load popups.");
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const saveAnn = async (m: Partial<Ann>, msg: string) => {
    setBusy(`ann-${m.id || "new"}`);
    const r = await call("/api/admin/announcements", { body: { message: m } });
    setBusy("");
    if (r) {
      say("ok", msg);
      await load();
    }
    return r;
  };

  const move = async (i: number, d: number) => {
    if (!anns) return;
    const ids = anns.map((a) => a.id);
    const j = i + d;
    if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    setBusy("reorder");
    const r = await call("/api/admin/announcements", { body: { reorder: ids } });
    setBusy("");
    if (r) load();
  };

  // Only say "saved" when the server accepted it; otherwise the switch goes back to what is really saved.
  const saveSettings = async (next: { rotateSeconds: number; enabled: boolean }, msg: string) => {
    setBusy("settings");
    const r = await call("/api/admin/announcements", { body: { settings: next } });
    setBusy("");
    if (r) {
      setSettings(next);
      setRotate(String(next.rotateSeconds));
      say("ok", msg);
    } else {
      setRotate(String(settings.rotateSeconds));
    }
  };

  const savePopup = async (p: Popup, msg = "Popup saved") => {
    setBusy(`pop-${p.id || "new"}`);
    const r = await call("/api/admin/popups", { body: p });
    setBusy("");
    if (r) {
      say("ok", msg);
      await load();
    }
    return r;
  };

  const rotateNum = Math.min(30, Math.max(2, Number(rotate) || 0));
  const rotateValid = Number(rotate) >= 2 && Number(rotate) <= 30;

  return (
    <AdminShell title="Popups & top bar">
      <PageHead title="Popups & top bar" sub="The rotating message at the top of the store, and popups that collect WhatsApp sign-ups. Changes show within a minute." />

      {error ? (
        <ErrorState message={error} onRetry={load} />
      ) : !anns || !popups ? (
        <LoadingState rows={5} />
      ) : (
        <>
          <Card title="Top bar" padding={4}>
            <HStack gap={4} wrap="wrap" vAlign="end">
              <Switch label="Show the top bar" value={settings.enabled} isLoading={busy === "settings"} onChange={(v) => saveSettings({ ...settings, enabled: v }, v ? "Top bar is visible" : "Top bar is hidden")} />
              <HStack gap={2} vAlign="end">
                <TextInput label="Change message every (seconds)" description="Between 2 and 30" inputMode="numeric" value={rotate} onChange={(v) => setRotate(v.replace(/\D/g, ""))} status={rotateValid ? undefined : { type: "error", message: "Enter 2 to 30" }} width={150} />
                <Button label="Save" isDisabled={!rotateValid || rotateNum === settings.rotateSeconds} isLoading={busy === "settings"} onClick={() => saveSettings({ ...settings, rotateSeconds: rotateNum }, "Timing saved")} />
              </HStack>
            </HStack>

            <div className="overflow-hidden rounded-element border border-border">
              <div className="bg-ink px-3 py-2 text-center text-xs font-medium text-cream">{anns.find((a) => a.active)?.text || "No active message yet. Add one below."}</div>
            </div>
            <Text type="supporting" color="secondary">Preview of the first message that is on. {anns.filter((a) => a.active).length} message(s) on.</Text>

            {anns.length === 0 ? (
              <EmptyState icon={<Icon icon={Megaphone} size="lg" color="secondary" />} title="No messages yet" description="Add a short message, for example about a fresh batch of honey." />
            ) : (
              <List hasDividers>
                {anns.map((a, i) => (
                  <ListItem
                    key={a.id}
                    align="start"
                    label={<Text className="break-words">{a.text}</Text>}
                    description={
                      <HStack gap={1} wrap="wrap">
                        {a.active ? <Badge variant="success" label="On" /> : <Badge label="Off" />}
                        {a.link ? <Badge label={`Link ${a.link}`} /> : null}
                        {a.endAt ? <Badge variant="info" label={`until ${new Date(a.endAt).toLocaleDateString("en-IN")}`} /> : null}
                      </HStack>
                    }
                    endContent={
                      <HStack gap={1} vAlign="center" wrap="wrap" hAlign="end">
                        <Switch label={`${a.text} on`} isLabelHidden value={a.active} isLoading={busy === `ann-${a.id}`} onChange={(v) => saveAnn({ ...a, active: v }, v ? "Message on" : "Message off")} />
                        <IconButton label="Move up" variant="ghost" icon={<Icon icon={ArrowUp} />} isDisabled={i === 0 || busy === "reorder"} onClick={() => move(i, -1)} />
                        <IconButton label="Move down" variant="ghost" icon={<Icon icon={ArrowDown} />} isDisabled={i === anns.length - 1 || busy === "reorder"} onClick={() => move(i, 1)} />
                        <IconButton label="Edit message" variant="ghost" icon={<Icon icon={Pencil} />} onClick={() => setEditAnn(a)} />
                        <IconButton label="Delete message" variant="ghost" icon={<Icon icon={Trash2} />} onClick={() => setDelAnn(a)} />
                      </HStack>
                    }
                  />
                ))}
              </List>
            )}

            <Grid columns={{ minWidth: 220, repeat: "fill" }} gap={3}>
              <TextInput label="New message" placeholder="e.g. Fresh batch of honey now in stock" value={newAnn.text} onChange={(v) => setNewAnn({ ...newAnn, text: v })} width="100%" />
              <TextInput label="Link" isOptional placeholder="/shop" value={newAnn.link} onChange={(v) => setNewAnn({ ...newAnn, link: v })} width="100%" />
            </Grid>
            <Button
              label="Add message"
              variant="primary"
              icon={<Icon icon={Plus} />}
              isDisabled={newAnn.text.trim().length < 3}
              isLoading={busy === "ann-new"}
              onClick={async () => {
                const r = await saveAnn({ text: newAnn.text.trim(), link: newAnn.link.trim() || undefined, active: true }, "Message added");
                if (r) setNewAnn({ text: "", link: "" });
              }}
            />
          </Card>

          <PageHead title="Popups" action={<Button label="New popup" variant="primary" icon={<Icon icon={Plus} />} onClick={() => setEdit({ ...defaults })} />} />
          {popups.length === 0 ? (
            <AxCard>
              <EmptyState
                icon={<Icon icon={MessageSquareText} size="lg" color="secondary" />}
                title="No popups yet"
                description="A popup can ask visitors for their WhatsApp number or point them to an offer."
                actions={<Button label="New popup" variant="primary" onClick={() => setEdit({ ...defaults })} />}
              />
            </AxCard>
          ) : (
            <AxCard padding={0}>
              <List hasDividers>
                {popups.map((p) => {
                  const rate = p.views ? Math.round((p.conversions / p.views) * 1000) / 10 : 0;
                  return (
                    <ListItem
                      key={p.id}
                      align="start"
                      label={<Text weight="bold" className="break-words">{p.name}</Text>}
                      description={
                        <VStack gap={1}>
                          <Text type="supporting" color="secondary">
                            {TYPE_LABEL[p.type] || p.type} · {TRIGGER_LABEL(p)} · {PAGES_LABEL[p.pages] || p.pages}
                          </Text>
                          <HStack gap={1} wrap="wrap">
                            {p.active ? <Badge variant="success" label="Live" /> : <Badge label="Paused" />}
                            {p.endAt ? <Badge variant="info" label={`until ${new Date(p.endAt).toLocaleDateString("en-IN")}`} /> : null}
                            <Badge label={`${p.views || 0} views`} />
                            <Badge label={`${p.conversions || 0} ${p.type === "whatsapp_optin" ? "sign-ups" : "clicks"}`} />
                            <Badge label={`${rate}%`} />
                          </HStack>
                        </VStack>
                      }
                      endContent={
                        <HStack gap={1} vAlign="center">
                          <Switch label={`${p.name} live`} isLabelHidden value={!!p.active} isLoading={busy === `pop-${p.id}`} onChange={(v) => savePopup({ ...p, active: v }, v ? "Popup is live" : "Popup paused")} />
                          <IconButton label={`Edit ${p.name}`} variant="ghost" icon={<Icon icon={Pencil} />} onClick={() => setEdit(p)} />
                          <IconButton label={`Delete ${p.name}`} variant="ghost" icon={<Icon icon={Trash2} />} onClick={() => setDelPopup(p)} />
                        </HStack>
                      }
                    />
                  );
                })}
              </List>
            </AxCard>
          )}
        </>
      )}

      {editAnn && <AnnEditor ann={editAnn} busy={busy === `ann-${editAnn.id}`} onClose={() => setEditAnn(null)} onSave={async (a) => { const r = await saveAnn(a, "Message updated"); if (r) setEditAnn(null); }} />}
      {edit && <PopupEditor p={edit} busy={busy === `pop-${edit.id || "new"}`} onClose={() => setEdit(null)} onSave={async (p) => { const r = await savePopup(p); if (r) setEdit(null); }} />}

      <AlertDialog
        isOpen={!!delAnn}
        onOpenChange={(o) => !o && setDelAnn(null)}
        title="Delete this message?"
        description={delAnn?.text || ""}
        actionLabel="Delete"
        isActionLoading={busy === "del"}
        onAction={async () => {
          if (!delAnn) return;
          setBusy("del");
          const r = await call(`/api/admin/announcements?id=${encodeURIComponent(delAnn.id)}`, { method: "DELETE" });
          setBusy("");
          setDelAnn(null);
          if (r) {
            say("ok", "Message deleted");
            load();
          }
        }}
      />
      <AlertDialog
        isOpen={!!delPopup}
        onOpenChange={(o) => !o && setDelPopup(null)}
        title={`Delete ${delPopup?.name || "this popup"}?`}
        description="Visitors stop seeing it and its view counts are lost."
        actionLabel="Delete"
        isActionLoading={busy === "del"}
        onAction={async () => {
          if (!delPopup) return;
          setBusy("del");
          const r = await call(`/api/admin/popups?id=${encodeURIComponent(delPopup.id)}`, { method: "DELETE" });
          setBusy("");
          setDelPopup(null);
          if (r) {
            say("ok", "Popup deleted");
            load();
          }
        }}
      />
    </AdminShell>
  );
}

function AnnEditor({ ann, onClose, onSave, busy }: { ann: Ann; onClose: () => void; onSave: (a: Ann) => void; busy: boolean }) {
  const [text, setText] = useState(ann.text);
  const [link, setLink] = useState(ann.link || "");
  const [endAt, setEndAt] = useState(toLocalInput(ann.endAt));
  const bad = text.trim().length < 3;
  return (
    <Drawer title="Edit message" onClose={onClose}>
      <TextInput label="Message" value={text} onChange={setText} status={bad ? { type: "error", message: "Write at least 3 letters" } : undefined} width="100%" />
      <TextInput label="Link" isOptional placeholder="/shop" value={link} onChange={setLink} width="100%" />
      <DateTimeInput label="Show until" isOptional description="Empty = no end" value={(endAt || undefined) as DT} onChange={(v) => setEndAt(v || "")} />
      <Button label="Save message" variant="primary" width="100%" isDisabled={bad} isLoading={busy} onClick={() => onSave({ ...ann, text: text.trim(), link: link.trim() || undefined, endAt: fromLocalInput(endAt) })} />
    </Drawer>
  );
}

function PopupEditor({ p: init, onClose, onSave, busy }: { p: Popup; onClose: () => void; onSave: (p: Popup) => void; busy: boolean }) {
  const [p, setP] = useState<Popup>({ ...init, triggerValue: String(init.triggerValue ?? ""), frequencyDays: String(init.frequencyDays ?? "") });
  const set = (k: string, v: any) => setP((x: any) => ({ ...x, [k]: v }));
  const digits = (v: string) => v.replace(/\D/g, "");
  const bad = !String(p.name || "").trim() || !String(p.title || "").trim();
  const link = p.type !== "whatsapp_optin" && p.type !== "push_optin";
  return (
    <Drawer title={init.id ? "Edit popup" : "New popup"} onClose={onClose} width={560}>
      <div className="rounded-element border border-border bg-honey-tint p-4">
        <VStack gap={2}>
          <Text weight="bold">{p.title || "Headline"}</Text>
          <Text type="supporting" color="secondary">{p.text}</Text>
          {p.type === "whatsapp_optin" && <span className="flex h-10 items-center rounded-element border border-border bg-surface px-3 text-sm text-secondary">+91 WhatsApp number</span>}
          <span className="flex h-11 items-center justify-center rounded-element bg-ink text-sm font-semibold text-cream">{p.buttonText || "Button"}</span>
          <Text type="supporting" color="secondary">Preview</Text>
        </VStack>
      </div>
      <TextInput label="Name (for you)" value={p.name || ""} onChange={(v) => set("name", v)} width="100%" status={!String(p.name || "").trim() ? { type: "error", message: "Give it a name" } : undefined} />
      <Selector
        label="What does it do?"
        value={p.type}
        onChange={(v) => v && set("type", v)}
        options={[
          { value: "whatsapp_optin", label: "WhatsApp sign-up (collects number and consent)" },
          { value: "offer", label: "Offer / coupon (button to a page)" },
          { value: "announcement", label: "Announcement (button to a page)" },
          { value: "push_optin", label: "Browser notifications (asks to allow alerts)" },
        ]}
      />
      <TextInput label="Headline" value={p.title || ""} onChange={(v) => set("title", v)} width="100%" status={!String(p.title || "").trim() ? { type: "error", message: "Write a headline" } : undefined} />
      <TextArea label="Text" rows={3} value={p.text || ""} onChange={(v) => set("text", v)} width="100%" />
      <Grid columns={{ minWidth: 160, repeat: "fill" }} gap={3}>
        <TextInput label="Button text" value={p.buttonText || ""} onChange={(v) => set("buttonText", v)} width="100%" />
        <TextInput label="Coupon code" isOptional value={p.couponCode || ""} onChange={(v) => set("couponCode", v.toUpperCase().replace(/\s/g, ""))} width="100%" />
      </Grid>
      {link && <TextInput label="Button link" placeholder="/shop" value={p.buttonLink || ""} onChange={(v) => set("buttonLink", v)} width="100%" />}
      <Grid columns={{ minWidth: 160, repeat: "fill" }} gap={3}>
        <Selector
          label="When does it show?"
          value={p.trigger}
          onChange={(v) => v && set("trigger", v)}
          options={[
            { value: "delay", label: "After a delay" },
            { value: "scroll", label: "After scrolling" },
            { value: "exit", label: "When leaving the page" },
          ]}
        />
        {p.trigger !== "exit" && <TextInput label={p.trigger === "delay" ? "Seconds" : "Scroll %"} inputMode="numeric" value={p.triggerValue} onChange={(v) => set("triggerValue", digits(v))} width="100%" />}
      </Grid>
      <Grid columns={{ minWidth: 160, repeat: "fill" }} gap={3}>
        <Selector
          label="Pages"
          value={p.pages}
          onChange={(v) => v && set("pages", v)}
          options={[
            { value: "all", label: "All pages" },
            { value: "home", label: "Home page only" },
            { value: "shop", label: "Shop and categories" },
            { value: "product", label: "Product pages" },
            { value: "custom", label: "Pages I choose" },
          ]}
        />
        <Selector
          label="Visitors"
          value={p.audience}
          onChange={(v) => v && set("audience", v)}
          options={[
            { value: "all", label: "Everyone" },
            { value: "new", label: "First visit" },
            { value: "returning", label: "Returning visitors" },
          ]}
        />
      </Grid>
      {p.pages === "custom" && <TextInput label="Pages" description="Separate with commas, e.g. /blog, /shop" value={p.customPaths || ""} onChange={(v) => set("customPaths", v)} width="100%" />}
      <TextInput label="Show again after (days)" description="0 = once per visit" inputMode="numeric" value={p.frequencyDays} onChange={(v) => set("frequencyDays", digits(v))} width="100%" />
      <DateTimeInput label="Start" isOptional value={(toLocalInput(p.startAt) || undefined) as DT} onChange={(v) => set("startAt", fromLocalInput(v || ""))} />
      <DateTimeInput label="End" isOptional value={(toLocalInput(p.endAt) || undefined) as DT} onChange={(v) => set("endAt", fromLocalInput(v || ""))} />
      <Switch label="Live on the store" value={!!p.active} onChange={(v) => set("active", v)} />
      {bad && <Banner status="warning" title="Give it a name and a headline to save." collapsible={false} />}
      <Button label="Save popup" variant="primary" width="100%" isDisabled={bad} isLoading={busy} onClick={() => onSave({ ...p, triggerValue: Number(p.triggerValue) || 0, frequencyDays: Number(p.frequencyDays) || 0 })} />
    </Drawer>
  );
}
