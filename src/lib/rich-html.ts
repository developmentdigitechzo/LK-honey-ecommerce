/**
 * Rich-text (HTML) support for blog posts. No dependencies, works on server and browser.
 *  - sanitizeHtml: whitelist sanitizer (no scripts, no event handlers, only safe URLs / text-align styles)
 *  - isHtmlContent: tells new HTML posts apart from older Markdown posts
 *  - contentToBlocks: HTML or Markdown -> blocks the blog pages render ({html} or {product})
 *  - markdownToEditorHtml: opens an older Markdown post inside the rich editor
 *  - contentPlainText: plain text for excerpts, length checks and reading time
 */
import { renderMarkdown, MdBlock } from "./markdown";

const ALLOWED = new Set([
  "p", "br", "h1", "h2", "h3", "h4", "strong", "b", "em", "i", "u", "s", "strike", "del",
  "ul", "ol", "li", "blockquote", "hr", "a", "img", "table", "thead", "tbody", "tr", "th", "td",
  "div", "span",
]);
const VOID = new Set(["br", "hr", "img"]);

const escAttr = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const decodeAttr = (s: string) =>
  s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");

const safeLink = (u: string) => {
  const t = decodeAttr(u).trim();
  return /^(https?:\/\/|mailto:|tel:|\/(?!\/)|#)[^\s"'<>]*$/i.test(t) ? t : "";
};
const safeImg = (u: string) => {
  const t = decodeAttr(u).trim();
  return /^(https?:\/\/|\/(?!\/))[^\s"'<>]*$/i.test(t) ? t : "";
};

function parseAttrs(raw: string): Record<string, string> {
  const out: Record<string, string> = {};
  const re = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>`]+)))?/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(raw))) {
    out[m[1].toLowerCase()] = m[2] ?? m[3] ?? m[4] ?? "";
  }
  return out;
}

function buildTag(name: string, rawAttrs: string): string {
  const a = parseAttrs(rawAttrs);
  let attrs = "";

  // text alignment from style="text-align:..." or align="..."
  const align =
    (/text-align\s*:\s*(left|center|right|justify)/i.exec(a.style || "") || [])[1] ||
    (/^(left|center|right|justify)$/i.test(a.align || "") ? a.align : "");
  if (align && !["a", "img", "br", "hr", "strong", "b", "em", "i", "u", "s", "strike", "del"].includes(name)) {
    attrs += ` style="text-align:${align.toLowerCase()}"`;
  }

  if (name === "a") {
    const href = safeLink(a.href || "");
    if (href) {
      attrs += ` href="${escAttr(href)}"`;
      if (/^https?:/i.test(href)) attrs += ' target="_blank" rel="noopener noreferrer"';
    }
  } else if (name === "img") {
    const src = safeImg(a.src || "");
    if (!src) return "";
    attrs += ` src="${escAttr(src)}" alt="${escAttr(decodeAttr(a.alt || ""))}" loading="lazy"`;
  } else if (name === "td" || name === "th") {
    if (/^\d{1,2}$/.test(a.colspan || "")) attrs += ` colspan="${a.colspan}"`;
    if (/^\d{1,2}$/.test(a.rowspan || "")) attrs += ` rowspan="${a.rowspan}"`;
  }
  return `<${name}${attrs}${VOID.has(name) ? " /" : ""}>`;
}

export function sanitizeHtml(input: string): string {
  let html = String(input || "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<(script|style|iframe|object|embed|noscript|template|svg|math)\b[\s\S]*?<\/\1\s*>/gi, "")
    .replace(/<(script|style|iframe|object|embed|noscript|template|svg|math)\b[^>]*>/gi, "");

  const tagRe = /<(\/?)([a-zA-Z][a-zA-Z0-9]*)\b([^>]*)>/g;
  let out = "";
  let last = 0;
  let m: RegExpExecArray | null;
  const escText = (s: string) => s.replace(/</g, "&lt;");
  while ((m = tagRe.exec(html))) {
    out += escText(html.slice(last, m.index));
    last = m.index + m[0].length;
    const closing = m[1] === "/";
    const name = m[2].toLowerCase();
    if (!ALLOWED.has(name)) continue;
    if (closing) {
      if (!VOID.has(name)) out += `</${name}>`;
    } else {
      out += buildTag(name, m[3] || "");
    }
  }
  out += escText(html.slice(last));
  return out;
}

/** True when the saved content is HTML from the rich editor (older posts are Markdown). */
export function isHtmlContent(s: string): boolean {
  return /^\s*<(p|h[1-6]|div|ul|ol|blockquote|table|img|hr|br)\b/i.test(s || "");
}

export function contentToBlocks(content: string): MdBlock[] {
  if (!isHtmlContent(content)) return renderMarkdown(content || "");
  const clean = sanitizeHtml(content);
  const blocks: MdBlock[] = [];
  const re = /<(p|div)[^>]*>\s*\[\[product:([a-z0-9-]+)\]\]\s*<\/\1>/gi;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(clean))) {
    const before = clean.slice(last, m.index);
    if (before.trim()) blocks.push({ type: "html", html: before });
    blocks.push({ type: "product", slug: m[2].toLowerCase() });
    last = m.index + m[0].length;
  }
  const rest = clean.slice(last);
  if (rest.trim()) blocks.push({ type: "html", html: rest });
  return blocks;
}

export function markdownToEditorHtml(md: string): string {
  return renderMarkdown(md || "")
    .map((b) => (b.type === "html" ? b.html : `<p>[[product:${b.slug}]]</p>`))
    .join("");
}

/** Content ready for the rich editor, whichever format it was saved in. */
export function toEditorHtml(content: string): string {
  return isHtmlContent(content) ? content : markdownToEditorHtml(content || "");
}

export function contentPlainText(content: string): string {
  return String(content || "")
    .replace(/<\/(p|div|h[1-6]|li|tr|blockquote)>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}
