"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { VStack } from "@astryxdesign/core/VStack";
import { HStack } from "@astryxdesign/core/HStack";
import { Grid } from "@astryxdesign/core/Grid";
import { Text } from "@astryxdesign/core/Text";
import { Heading } from "@astryxdesign/core/Heading";
import { TextInput } from "@astryxdesign/core/TextInput";
import { TextArea } from "@astryxdesign/core/TextArea";
import { Selector } from "@astryxdesign/core/Selector";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Divider } from "@astryxdesign/core/Divider";
import { Drawer, useApi } from "@/components/admin/ui";
import {
  DEFAULT_EMAIL_FOOTER, DEFAULT_FOOTER, EMAIL_BODY_MAX, WA_BODY_MAX, checkTemplateText, countChars, renderText,
} from "@/lib/notify-template-core";
import { API, LANGUAGES, humanKey, languageLabel, type Overview, type Template } from "./shared";

type Channel = "whatsapp" | "email";

/** Edit one message: its WhatsApp or email text, per language, with a live preview and checks. */
export function TemplateEditor({
  data,
  tplKey,
  initialChannel,
  onClose,
  onSaved,
}: {
  data: Overview;
  tplKey: string;
  initialChannel: Channel;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { call, say } = useApi();
  const [channel, setChannel] = useState<Channel>(initialChannel);
  const [language, setLanguage] = useState("en");
  const existing: Template | undefined = data.templates.find((t) => t.key === tplKey && t.channel === channel && t.language === language);
  const english: Template | undefined = data.templates.find((t) => t.key === tplKey && t.channel === channel && t.language === "en");
  const flowsUsing = data.flows.filter((f) => f.templateKey === tplKey).map((f) => f.name);

  const [body, setBody] = useState("");
  const [subject, setSubject] = useState("");
  const [footer, setFooter] = useState("");
  const [metaName, setMetaName] = useState("");
  const [category, setCategory] = useState<"UTILITY" | "MARKETING">("MARKETING");
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const bodyRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const t = existing;
    setBody(t?.body || "");
    setSubject(t?.subject || "");
    setFooter(t?.footer || (channel === "email" ? DEFAULT_EMAIL_FOOTER : DEFAULT_FOOTER));
    setMetaName(t?.metaName || "");
    setCategory(t?.category || english?.category || "MARKETING");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [channel, language, tplKey, existing?.updatedAt]);

  const problem = useMemo(() => checkTemplateText({ body, subject, footer, channel, language, metaName }), [body, subject, footer, channel, language, metaName]);
  const chars = countChars(body);
  const max = channel === "email" ? EMAIL_BODY_MAX : WA_BODY_MAX;
  const isEmptySlot = language !== "en" && !body.trim();

  const insert = (key: string) => {
    const token = `{{${key}}}`;
    const el = bodyRef.current;
    if (!el) return setBody((b) => b + token);
    const start = el.selectionStart ?? body.length;
    const end = el.selectionEnd ?? body.length;
    const next = body.slice(0, start) + token + body.slice(end);
    setBody(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + token.length, start + token.length);
    });
  };

  const save = async () => {
    if (problem) return;
    setSaving(true);
    const r = await call(API, { body: { action: "save_template", template: { key: tplKey, channel, language, body, subject, footer, metaName, category } } });
    setSaving(false);
    if (!r?.template) return;
    say("ok", "Message saved");
    onSaved();
  };

  const reset = async () => {
    if (!existing) return;
    setResetting(true);
    const r = await call(API, { body: { action: "reset_template", id: existing.id } });
    setResetting(false);
    if (r?.template) {
      say("ok", "Back to the original wording");
      onSaved();
    }
  };

  const otherVars = data.variables.filter((v) => !data.mainVariables.includes(v.key));
  const previewFooter = renderText(footer);

  return (
    <Drawer title={humanKey(tplKey)} subtitle={flowsUsing.length ? `Used by: ${flowsUsing.join(", ")}` : undefined} onClose={onClose} width={560}>
      <SegmentedControl label="Channel" value={channel} onChange={(v) => setChannel(v as Channel)} layout="fill">
        <SegmentedControlItem value="whatsapp" label="WhatsApp" />
        <SegmentedControlItem value="email" label="Email" />
      </SegmentedControl>
      <Selector label="Language" value={language} onChange={(v) => setLanguage(v || "en")} options={LANGUAGES.map((l) => ({ value: l.value, label: l.label }))} width="100%" />
      {isEmptySlot && <Banner status="info" title={`${languageLabel(language)} is empty`} description="Customers who prefer it get the English message until you write this one." collapsible={false} />}

      {channel === "email" && <TextInput label="Subject" value={subject} onChange={setSubject} width="100%" />}

      <TextArea
        ref={bodyRef}
        label="Message"
        value={body}
        onChange={setBody}
        rows={channel === "email" ? 9 : 6}
        width="100%"
        status={body.trim() || language === "en" ? (problem ? { type: "error", message: problem } : undefined) : undefined}
        description="A blank line starts a new paragraph."
      />
      <Text type="supporting" color={chars.raw > max ? "primary" : "secondary"} data-testid="char-count">
        {chars.raw} characters · about {chars.rendered} once filled in · limit {max}
      </Text>

      <VStack gap={2}>
        <Text type="label">Add a detail</Text>
        <HStack gap={1} wrap="wrap">
          {data.mainVariables.map((k) => (
            <Button key={k} label={`{{${k}}}`} size="sm" onClick={() => insert(k)} />
          ))}
        </HStack>
        <Selector
          label="More details"
          isLabelHidden
          placeholder="More details…"
          value={null as unknown as string}
          onChange={(v) => v && insert(v)}
          options={otherVars.map((v) => ({ value: v.key, label: `{{${v.key}}} · ${v.label}` }))}
          width="100%"
        />
      </VStack>

      <TextInput
        label="Footer (opt-out line)"
        description="Every message must tell customers how to stop. Keep the word STOP."
        value={footer}
        onChange={setFooter}
        width="100%"
      />

      {channel === "whatsapp" && (
        <>
          <Divider />
          <Heading level={3} className="text-sm">WhatsApp Business API</Heading>
          <TextInput
            label="Meta template name"
            isOptional
            description="Only if the template was approved in Meta WhatsApp Manager under a different name. Empty = same as this message's name. The approved Meta template must carry the same STOP footer, because Meta sends its own approved text."
            value={metaName}
            onChange={(v) => setMetaName(v.toLowerCase().replace(/[^a-z0-9_]/g, ""))}
            placeholder={tplKey}
            width="100%"
          />
          <Grid columns={{ minWidth: 200, repeat: "fill" }} gap={3}>
            <Selector
              label="Message type"
              value={category}
              onChange={(v) => setCategory((v as "UTILITY" | "MARKETING") || "MARKETING")}
              options={[{ value: "UTILITY", label: "Order update (utility)" }, { value: "MARKETING", label: "Promotional (marketing)" }]}
              description="Only the Meta label. Promotional flows always follow the promotional rules (confirmed opt-in, quiet hours, weekly limit), whatever you pick here."
              width="100%"
            />
          </Grid>
        </>
      )}

      <Divider />
      <Heading level={3} className="text-sm">Preview with sample data</Heading>
      <Card padding={3} className="bg-muted min-w-0" data-testid="preview">
        <VStack gap={2}>
          {channel === "email" && <Text weight="bold" className="break-words">{renderText(subject) || "(no subject)"}</Text>}
          <Text className="whitespace-pre-wrap break-words" data-testid="preview-body">{renderText(body) || (isEmptySlot ? "(empty: English is sent)" : "")}</Text>
          {previewFooter ? <Text type="supporting" color="secondary" className="break-words">{previewFooter}</Text> : null}
        </VStack>
      </Card>
      <Text type="supporting" color="secondary">Names, links and numbers above are examples. Real customers get their own details.</Text>

      <Button label="Save message" variant="primary" width="100%" isLoading={saving} isDisabled={!!problem && !isEmptySlot} onClick={save} />
      {existing && language === "en" ? <Button label="Go back to the original wording" variant="ghost" width="100%" isLoading={resetting} onClick={reset} /> : null}
    </Drawer>
  );
}
