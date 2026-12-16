"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Bold,
  Italic,
  Underline,
  Strikethrough,
  List,
  ListOrdered,
  Quote,
  Minus,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  Table as TableIcon,
  Link2,
  Unlink,
  RemoveFormatting,
  ImagePlus,
  Undo2,
  Redo2,
  Loader2,
} from "lucide-react";
import { sanitizeHtml } from "@/lib/rich-html";
import { prepareImageForUpload } from "@/lib/compress-image";

/**
 * WYSIWYG blog editor. What you see is what gets published:
 * bold / italic / underline / headings / lists / tables show up right in the editing box,
 * and the post is saved as clean HTML.
 */
type Props = {
  value: string;
  onChange: (html: string) => void;
  say: (kind: "ok" | "err", msg: string) => void;
};

type Fmt = {
  bold: boolean;
  italic: boolean;
  underline: boolean;
  strike: boolean;
  ul: boolean;
  ol: boolean;
  left: boolean;
  center: boolean;
  right: boolean;
  full: boolean;
  block: string;
};

const NO_FMT: Fmt = {
  bold: false, italic: false, underline: false, strike: false, ul: false, ol: false,
  left: false, center: false, right: false, full: false, block: "p",
};

const isEmptyHtml = (html: string) =>
  !/<(img|hr|table)\b/i.test(html) && html.replace(/<[^>]*>/g, "").replace(/&nbsp;/g, " ").trim() === "";

const Btn = ({
  title, onClick, active, children,
}: { title: string; onClick: () => void; active?: boolean; children: React.ReactNode }) => (
  <button
    type="button"
    title={title}
    aria-label={title}
    aria-pressed={active}
    onMouseDown={(e) => e.preventDefault()}
    onClick={onClick}
    className={`flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-element border-0 transition-colors duration-fast ${
      active ? "bg-honey-tint text-honey-deep" : "bg-transparent text-secondary hover:bg-muted"
    }`}
  >
    {children}
  </button>
);
const Sep = () => <div className="mx-1 h-5 w-px shrink-0 bg-border" />;

export function RichEditor({ value, onChange, say }: Props) {
  const [mode, setMode] = useState<"text" | "html">("text");
  const [fmt, setFmt] = useState<Fmt>(NO_FMT);
  const [empty, setEmpty] = useState(() => isEmptyHtml(value));
  const [uploading, setUploading] = useState(false);

  const editorRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const lastHtml = useRef<string>("");
  const savedRange = useRef<Range | null>(null);

  const inEditor = (node: Node | null) => !!node && !!editorRef.current && editorRef.current.contains(node);

  /* ── keep the editing box in sync with the saved value (switching posts, AI draft, HTML tab) ── */
  useEffect(() => {
    // editor (re)appears: fill it from the current value
    if (mode !== "text" || !editorRef.current) return;
    editorRef.current.innerHTML = sanitizeHtml(value || "");
    lastHtml.current = value;
    setEmpty(isEmptyHtml(value));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  useEffect(() => {
    // value changed from outside (another post, AI draft)
    if (mode !== "text" || !editorRef.current) return;
    if (value !== lastHtml.current) {
      editorRef.current.innerHTML = sanitizeHtml(value || "");
      lastHtml.current = value;
      setEmpty(isEmptyHtml(value));
    }
  }, [value, mode]);

  useEffect(() => {
    try {
      document.execCommand("defaultParagraphSeparator", false, "p");
    } catch {}
  }, []);

  /* ── toolbar state (highlight B / I / U … for the text under the cursor) ── */
  const refreshFmt = useCallback(() => {
    const sel = window.getSelection();
    if (!sel || !sel.rangeCount || !inEditor(sel.anchorNode)) return;
    savedRange.current = sel.getRangeAt(0).cloneRange();
    const q = (c: string) => {
      try { return document.queryCommandState(c); } catch { return false; }
    };
    let block = "p";
    try {
      block = (document.queryCommandValue("formatBlock") || "p").toLowerCase().replace(/[<>]/g, "");
    } catch {}
    setFmt({
      bold: q("bold"),
      italic: q("italic"),
      underline: q("underline"),
      strike: q("strikeThrough"),
      ul: q("insertUnorderedList"),
      ol: q("insertOrderedList"),
      left: q("justifyLeft"),
      center: q("justifyCenter"),
      right: q("justifyRight"),
      full: q("justifyFull"),
      block,
    });
  }, []);

  useEffect(() => {
    document.addEventListener("selectionchange", refreshFmt);
    return () => document.removeEventListener("selectionchange", refreshFmt);
  }, [refreshFmt]);

  const emit = useCallback(() => {
    const el = editorRef.current;
    if (!el) return;
    const html = isEmptyHtml(el.innerHTML) ? "" : el.innerHTML;
    lastHtml.current = html;
    setEmpty(html === "");
    onChange(html);
  }, [onChange]);

  const restoreSel = () => {
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    const r = savedRange.current;
    if (r) {
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(r);
    }
  };

  const exec = (cmd: string, arg?: string) => {
    restoreSel();
    document.execCommand(cmd, false, arg);
    emit();
    refreshFmt();
  };

  const insertHtml = (html: string) => exec("insertHTML", html);

  const setBlock = (tag: string) => exec("formatBlock", `<${tag}>`);

  /* ── toolbar actions ── */
  const addLink = () => {
    const sel = window.getSelection();
    const hasText = !!sel && !sel.isCollapsed && inEditor(sel.anchorNode);
    const raw = window.prompt("Link URL (e.g. /shop or https://…):");
    if (!raw || !raw.trim()) return;
    let url = raw.trim();
    if (!/^(https?:\/\/|mailto:|tel:|\/|#)/i.test(url)) url = `https://${url}`;
    if (hasText) {
      exec("createLink", url);
    } else {
      const safe = url.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
      insertHtml(`<a href="${safe}">${safe}</a>&nbsp;`);
    }
  };

  const addTable = () => {
    const raw = window.prompt("Table size (rows x columns):", "3x3");
    if (!raw) return;
    const m = /^(\d{1,2})\s*[x×*,]\s*(\d{1,2})$/i.exec(raw.trim());
    if (!m) {
      say("err", "Type the size like 3x3 (rows x columns).");
      return;
    }
    const rows = Math.min(20, Math.max(1, +m[1]));
    const cols = Math.min(8, Math.max(1, +m[2]));
    const head = `<tr>${Array.from({ length: cols }, (_, c) => `<th>Heading ${c + 1}</th>`).join("")}</tr>`;
    const body = Array.from({ length: Math.max(0, rows - 1) }, () => `<tr>${Array.from({ length: cols }, () => "<td>Cell</td>").join("")}</tr>`).join("");
    insertHtml(`<table><thead>${head}</thead><tbody>${body}</tbody></table><p><br></p>`);
  };

  const onPickFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.files?.[0];
    e.target.value = "";
    if (!raw) return;
    setUploading(true);
    try {
      const file = await prepareImageForUpload(raw);
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const d = await res.json().catch(() => ({}));
      if (!d.success || !d.url) throw new Error(d.error || `Upload failed (${res.status})`);
      const altRaw = window.prompt("Describe the picture in a few words (for screen readers and Google):", "") || "";
      const alt = altRaw.trim().replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
      insertHtml(`<img src="${d.url}" alt="${alt}"><p><br></p>`);
      say("ok", "Image added to the article.");
    } catch (err: any) {
      say("err", err.message || "Could not upload the image.");
    } finally {
      setUploading(false);
    }
  };

  const onPaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    e.preventDefault();
    const html = e.clipboardData.getData("text/html");
    const text = e.clipboardData.getData("text/plain");
    if (html) {
      document.execCommand("insertHTML", false, sanitizeHtml(html));
    } else {
      document.execCommand("insertText", false, text);
    }
    emit();
  };

  const onEditorFocus = () => {
    const el = editorRef.current;
    if (el && isEmptyHtml(el.innerHTML)) {
      el.innerHTML = "<p><br></p>";
      const r = document.createRange();
      r.selectNodeContents(el.firstChild as Node);
      r.collapse(true);
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(r);
    }
  };


  const blockValue = ["h1", "h2", "h3", "h4"].includes(fmt.block) ? fmt.block : "p";

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-secondary">
          Article text <span className="text-error-text">*</span>
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={uploading || mode !== "text"}
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-element border border-border bg-surface px-3 text-xs font-semibold text-primary transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50"
          >
            {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ImagePlus className="h-3.5 w-3.5" />}
            <span>Add picture</span>
          </button>
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={onPickFile} aria-label="Upload a picture for the article" />
          <div className="inline-flex rounded-element border border-border bg-muted p-0.5 text-xs font-semibold" role="group" aria-label="Editor mode">
            {(["text", "html"] as const).map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={mode === m}
                onClick={() => setMode(m)}
                className={`min-h-[40px] cursor-pointer rounded-inner border-0 px-3 transition-colors ${mode === m ? "bg-ink text-cream" : "bg-transparent text-secondary hover:text-primary"}`}
              >
                {m === "text" ? "Text" : "HTML"}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Toolbar */}
      <div role="toolbar" aria-label="Formatting" className={`flex flex-nowrap items-center gap-1 overflow-x-auto rounded-t-element border border-border bg-muted p-1.5 text-xs ${mode === "html" ? "pointer-events-none opacity-50" : ""}`}>
        <Btn title="Undo" onClick={() => exec("undo")}><Undo2 className="w-4 h-4" /></Btn>
        <Btn title="Redo" onClick={() => exec("redo")}><Redo2 className="w-4 h-4" /></Btn>
        <Sep />
        <select
          value={blockValue}
          onChange={(e) => setBlock(e.target.value)}
          className="min-h-[44px] shrink-0 cursor-pointer rounded-element border border-border-control bg-surface px-2 text-xs font-semibold text-primary outline-none"
          aria-label="Text style"
        >
          <option value="p">Paragraph</option>
          <option value="h1">H1 Heading 1</option>
          <option value="h2">H2 Heading 2</option>
          <option value="h3">H3 Heading 3</option>
        </select>
        <Sep />
        <Btn title="Bold (Ctrl+B)" active={fmt.bold} onClick={() => exec("bold")}><Bold className="w-4 h-4" /></Btn>
        <Btn title="Italic (Ctrl+I)" active={fmt.italic} onClick={() => exec("italic")}><Italic className="w-4 h-4" /></Btn>
        <Btn title="Underline (Ctrl+U)" active={fmt.underline} onClick={() => exec("underline")}><Underline className="w-4 h-4" /></Btn>
        <Btn title="Strikethrough" active={fmt.strike} onClick={() => exec("strikeThrough")}><Strikethrough className="w-4 h-4" /></Btn>
        <Sep />
        <Btn title="Bullet list" active={fmt.ul} onClick={() => exec("insertUnorderedList")}><List className="w-4 h-4" /></Btn>
        <Btn title="Numbered list" active={fmt.ol} onClick={() => exec("insertOrderedList")}><ListOrdered className="w-4 h-4" /></Btn>
        <Btn title="Quote" active={fmt.block === "blockquote"} onClick={() => setBlock(fmt.block === "blockquote" ? "p" : "blockquote")}><Quote className="w-4 h-4" /></Btn>
        <Btn title="Horizontal divider" onClick={() => exec("insertHorizontalRule")}><Minus className="w-4 h-4" /></Btn>
        <Sep />
        <Btn title="Align left" active={fmt.left} onClick={() => exec("justifyLeft")}><AlignLeft className="w-4 h-4" /></Btn>
        <Btn title="Align center" active={fmt.center} onClick={() => exec("justifyCenter")}><AlignCenter className="w-4 h-4" /></Btn>
        <Btn title="Align right" active={fmt.right} onClick={() => exec("justifyRight")}><AlignRight className="w-4 h-4" /></Btn>
        <Btn title="Justify" active={fmt.full} onClick={() => exec("justifyFull")}><AlignJustify className="w-4 h-4" /></Btn>
        <Sep />
        <Btn title="Insert table" onClick={addTable}><TableIcon className="w-4 h-4" /></Btn>
        <Btn title="Insert link" onClick={addLink}><Link2 className="w-4 h-4" /></Btn>
        <Btn title="Remove link" onClick={() => exec("unlink")}><Unlink className="w-4 h-4" /></Btn>
        <Btn
          title="Clear formatting"
          onClick={() => {
            exec("removeFormat");
            exec("unlink");
            setBlock("p");
          }}
        >
          <RemoveFormatting className="w-4 h-4" />
        </Btn>
      </div>

      {/* Editing area */}
      {mode === "text" ? (
        <div className="relative">
          {empty && (
            <p className="pointer-events-none absolute left-5 top-5 select-none text-sm text-secondary">
              Write your recipe, storage tips or brand story here…
            </p>
          )}
          <div
            ref={editorRef}
            contentEditable
            suppressContentEditableWarning
            role="textbox"
            aria-multiline="true"
            aria-label="Article body"
            spellCheck
            onInput={emit}
            onFocus={onEditorFocus}
            onPaste={onPaste}
            onBlur={emit}
            className="lk-prose lk-editor max-h-[640px] min-h-[340px] w-full overflow-y-auto rounded-b-element border border-t-0 border-border bg-surface p-4 text-primary transition-all focus:border-honey-deep focus:outline-none focus:ring-2 focus:ring-honey/30 sm:p-5"
          />
        </div>
      ) : (
        <textarea
          rows={18}
          value={value}
          onChange={(e) => {
            lastHtml.current = e.target.value;
            onChange(e.target.value);
          }}
          spellCheck={false}
          placeholder="<p>HTML of your article…</p>"
          className="w-full rounded-b-element border border-t-0 border-border bg-surface p-4 font-mono text-xs leading-relaxed text-primary focus:border-honey-deep focus:outline-none focus:ring-2 focus:ring-honey/30 sm:text-sm"
        />
      )}
    </div>
  );
}
