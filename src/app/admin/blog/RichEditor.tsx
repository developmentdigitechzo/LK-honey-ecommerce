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
  Sparkles,
  Loader2,
} from "lucide-react";
import { sanitizeHtml, markdownToEditorHtml } from "@/lib/rich-html";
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
    className={`p-2 rounded-lg transition-colors cursor-pointer ${
      active ? "bg-amber-100 text-amber-800" : "text-stone-600 hover:bg-stone-200/70"
    }`}
  >
    {children}
  </button>
);
const Sep = () => <div className="w-px h-5 bg-stone-300 mx-1" />;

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
    editorRef.current.innerHTML = value || "";
    lastHtml.current = value;
    setEmpty(isEmptyHtml(value));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  useEffect(() => {
    // value changed from outside (another post, AI draft)
    if (mode !== "text" || !editorRef.current) return;
    if (value !== lastHtml.current) {
      editorRef.current.innerHTML = value || "";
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
      insertHtml(`<img src="${d.url}" alt=""><p><br></p>`);
      say("ok", "Image added to the article.");
    } catch (err: any) {
      say("err", err.message || "Could not upload the image.");
    } finally {
      setUploading(false);
    }
  };

  const formatMarkdown = () => {
    const el = editorRef.current;
    if (!el) return;
    const text = el.innerText || "";
    if (!/(^|\n)\s{0,3}(#{1,3}\s|[-*]\s|\d+[.)]\s|>\s)|\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\)/.test(text)) {
      say("ok", "Nothing to format. Your text has no Markdown symbols.");
      return;
    }
    if (!window.confirm("Turn the Markdown symbols (**bold**, # heading, - list…) into real formatting?")) return;
    el.innerHTML = markdownToEditorHtml(text);
    emit();
    say("ok", "Markdown converted to formatted text.");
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
        <label className="text-xs font-bold text-stone-700">
          Article Body Content <span className="text-amber-600">*</span>
        </label>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={uploading || mode !== "text"}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
          >
            {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ImagePlus className="w-3.5 h-3.5 text-amber-700" />}
            <span>Add Media</span>
          </button>
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={onPickFile} />
          <div className="inline-flex rounded-lg border border-stone-200 bg-stone-100 p-0.5 text-xs font-semibold">
            {(["text", "html"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                className={`px-3 py-1 rounded-md transition-all cursor-pointer ${
                  mode === m ? "bg-[#2d1238] text-white shadow-2xs" : "text-stone-600 hover:text-stone-900"
                }`}
              >
                {m === "text" ? "Text" : "HTML"}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Toolbar */}
      <div className={`flex flex-wrap items-center gap-1 p-2 rounded-t-xl border border-stone-200 bg-stone-50 text-xs ${mode === "html" ? "opacity-50 pointer-events-none" : ""}`}>
        <Btn title="Undo" onClick={() => exec("undo")}><Undo2 className="w-4 h-4" /></Btn>
        <Btn title="Redo" onClick={() => exec("redo")}><Redo2 className="w-4 h-4" /></Btn>
        <Sep />
        <select
          value={blockValue}
          onChange={(e) => setBlock(e.target.value)}
          className="px-2 py-1.5 rounded-lg border border-stone-200 bg-white text-xs font-semibold text-stone-700 outline-none cursor-pointer"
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
        <Sep />
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={formatMarkdown}
          className="ml-auto inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-orange-300 bg-white text-orange-700 text-[11px] font-bold hover:bg-orange-50 transition-colors cursor-pointer"
          title="Convert Markdown symbols to formatting"
        >
          <Sparkles className="w-3 h-3 text-orange-500" />
          <span>Format Markdown</span>
        </button>
      </div>

      {/* Editing area */}
      {mode === "text" ? (
        <div className="relative">
          {empty && (
            <p className="absolute left-5 top-5 text-sm text-stone-400 pointer-events-none select-none">
              Write your styling guide, fabric tips or brand story here…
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
            className="zuhi-prose zuhi-editor w-full min-h-[340px] max-h-[640px] overflow-y-auto p-5 rounded-b-xl border border-stone-200 border-t-0 bg-white text-stone-800 focus:outline-none focus:border-[#7b2d8e] focus:ring-2 focus:ring-[#7b2d8e]/15 transition-all"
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
          className="w-full p-4 rounded-b-xl border border-stone-200 border-t-0 bg-white font-mono text-xs sm:text-sm text-stone-800 leading-relaxed focus:outline-none focus:border-[#7b2d8e] focus:ring-2 focus:ring-[#7b2d8e]/15 transition-all"
        />
      )}
    </div>
  );
}
