"use client";

import React, { useCallback, useEffect, useState } from "react";
import { VStack } from "@astryxdesign/core/VStack";
import { HStack } from "@astryxdesign/core/HStack";
import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { TextArea } from "@astryxdesign/core/TextArea";
import { TextInput } from "@astryxdesign/core/TextInput";
import { Badge } from "@astryxdesign/core/Badge";
import { IconButton } from "@astryxdesign/core/IconButton";
import { Icon } from "@astryxdesign/core/Icon";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { Banner } from "@astryxdesign/core/Banner";
import { X } from "lucide-react";
import { Card, fmtDate, useApi } from "./ui";
import type { AdminNote, NoteKind, NotesScope } from "@/lib/admin-notes";

const KIND_LABEL: Record<NoteKind, string> = { note: "Note", cancel: "Cancel reason", refund: "Refund note" };

/**
 * Staff-only notes (and optional tags) for one order or customer. Never shown to the shopper.
 * `kinds` lists which note types can be added (orders: note + refund; the cancel reason is added by the cancel dialog).
 */
export function NotesPanel({
  scope,
  keyId,
  title = "Internal notes",
  withTags = false,
  kinds = ["note"],
  refreshToken,
}: {
  scope: NotesScope;
  keyId: string;
  title?: string;
  withTags?: boolean;
  kinds?: NoteKind[];
  /** Change this value to make the panel reload (e.g. after the cancel dialog saved a reason). */
  refreshToken?: number;
}) {
  const { call, say } = useApi();
  const [notes, setNotes] = useState<AdminNote[] | null>(null);
  const [tags, setTags] = useState<string[]>([]);
  const [failed, setFailed] = useState(false);
  const [text, setText] = useState("");
  const [kind, setKind] = useState<NoteKind>(kinds[0]);
  const [tagText, setTagText] = useState("");
  const [busy, setBusy] = useState("");

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const r = await fetch(`/api/admin/notes?scope=${scope}&key=${encodeURIComponent(keyId)}`, { cache: "no-store" }).then((x) => x.json());
      if (!r?.success) throw new Error("load");
      setNotes(r.notes || []);
      setTags(r.tags || []);
    } catch {
      setFailed(true);
    }
  }, [scope, keyId]);
  useEffect(() => {
    load();
  }, [load, refreshToken]);

  const post = async (body: Record<string, unknown>, tag: string) => {
    setBusy(tag);
    const d = await call("/api/admin/notes", { body: { scope, key: keyId, ...body } });
    setBusy("");
    if (d) {
      setNotes(d.notes || []);
      setTags(d.tags || []);
    }
    return d;
  };

  const add = async () => {
    if (!text.trim()) return;
    const d = await post({ action: "add_note", text, kind }, "add");
    if (d) {
      setText("");
      say("ok", "Note saved");
    }
  };
  const addTag = async () => {
    const t = tagText.trim();
    if (!t) return;
    const d = await post({ action: "set_tags", tags: [...tags, t] }, "tag");
    if (d) setTagText("");
  };

  return (
    <Card title={title} padding={3}>
      {failed ? (
        <Banner status="warning" title="Could not load notes" collapsible={false} endContent={<Button size="sm" label="Try again" onClick={load} />} />
      ) : !notes ? (
        <Skeleton height={48} />
      ) : (
        <VStack gap={3}>
          {withTags && (
            <VStack gap={2}>
              <HStack gap={1} wrap="wrap">
                {tags.length === 0 && <Text type="supporting" color="secondary">No tags yet. Tags help you group customers, e.g. &quot;gift buyer&quot; or &quot;wholesale&quot;.</Text>}
                {tags.map((t) => (
                  <HStack key={t} gap={0.5} vAlign="center">
                    <Badge variant="yellow" label={t} />
                    <IconButton label={`Remove tag ${t}`} size="sm" variant="ghost" icon={<Icon icon={X} />} isDisabled={busy === "tag"} onClick={() => post({ action: "set_tags", tags: tags.filter((x) => x !== t) }, "tag")} />
                  </HStack>
                ))}
              </HStack>
              <HStack gap={2} vAlign="end" wrap="wrap">
                <TextInput label="Add a tag" value={tagText} onChange={(v) => setTagText(v.slice(0, 24))} width={200} />
                <Button label="Add tag" isDisabled={!tagText.trim() || tags.length >= 12} isLoading={busy === "tag"} onClick={addTag} />
              </HStack>
            </VStack>
          )}
          {notes.length === 0 ? (
            <Text type="supporting" color="secondary">No notes yet. Only your team can see notes.</Text>
          ) : (
            <VStack gap={2}>
              {notes.map((n) => (
                <VStack key={n.id} gap={0.5} className="rounded-element bg-muted p-3">
                  <HStack gap={2} hAlign="between" vAlign="center">
                    <HStack gap={1} vAlign="center">
                      {n.kind !== "note" && <Badge variant={n.kind === "refund" ? "info" : "warning"} label={KIND_LABEL[n.kind]} />}
                      <Text type="supporting" color="secondary">{fmtDate(n.at)} · {n.by}</Text>
                    </HStack>
                    <IconButton label="Delete note" size="sm" variant="ghost" icon={<Icon icon={X} />} isDisabled={busy === `del-${n.id}`} onClick={() => post({ action: "delete_note", noteId: n.id }, `del-${n.id}`)} />
                  </HStack>
                  <Text>{n.text}</Text>
                </VStack>
              ))}
            </VStack>
          )}
          <TextArea label="Add a note" value={text} onChange={(v) => setText(v.slice(0, 600))} rows={2} width="100%" />
          <HStack gap={2} wrap="wrap">
            {kinds.length > 1 &&
              kinds.map((k) => <Button key={k} size="sm" variant={kind === k ? "primary" : "ghost"} label={KIND_LABEL[k]} onClick={() => setKind(k)} />)}
            <Button label="Save note" isDisabled={!text.trim()} isLoading={busy === "add"} onClick={add} />
          </HStack>
        </VStack>
      )}
    </Card>
  );
}
