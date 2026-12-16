/**
 * Tiny, safe Markdown → HTML for blog posts (no dependencies).
 * Supports: # ## ### headings, paragraphs, - / 1. lists, > quotes, **bold**, *italic*, `code`,
 * [links](https://… or /path) and ![images](/path). Everything else is escaped.
 * A line containing only [[product:slug]] becomes a product-card placeholder the page fills in.
 */
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const safeUrl = (u: string) => (/^(https?:\/\/|\/)[^\s"'<>]*$/i.test(u) ? u : "#");

function inline(s: string): string {
  let t = esc(s);
  t = t.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (_, alt, src) => `<img src="${safeUrl(src)}" alt="${alt}" loading="lazy">`);
  t = t.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, txt, href) => {
    const u = safeUrl(href);
    const ext = u.startsWith("http") ? ' target="_blank" rel="noopener noreferrer"' : "";
    return `<a href="${u}"${ext}>${txt}</a>`;
  });
  t = t.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>").replace(/(^|[^*])\*([^*]+)\*/g, "$1<em>$2</em>").replace(/`([^`]+)`/g, "<code>$1</code>");
  return t;
}

export type MdBlock = { type: "html"; html: string } | { type: "product"; slug: string };

export function renderMarkdown(md: string): MdBlock[] {
  const out: MdBlock[] = [];
  let html = "";
  const flush = () => {
    if (html) out.push({ type: "html", html });
    html = "";
  };
  const lines = (md || "").replace(/\r/g, "").split("\n");
  let para: string[] = [];
  let list = null as { tag: "ul" | "ol"; items: string[] } | null;
  const endPara = () => {
    if (para.length) html += `<p>${inline(para.join(" "))}</p>`;
    para = [];
  };
  const endList = () => {
    if (list) html += `<${list.tag}>${list.items.map((i) => `<li>${inline(i)}</li>`).join("")}</${list.tag}>`;
    list = null;
  };
  for (const raw of lines) {
    const line = raw.trimEnd();
    const prod = line.trim().match(/^\[\[product:([a-z0-9-]+)\]\]$/i);
    if (prod) { endPara(); endList(); flush(); out.push({ type: "product", slug: prod[1].toLowerCase() }); continue; }
    if (!line.trim()) { endPara(); endList(); continue; }
    const h = line.match(/^(#{1,3})\s+(.*)$/);
    if (h) { endPara(); endList(); const lvl = Math.min(3, h[1].length + 1); html += `<h${lvl}>${inline(h[2])}</h${lvl}>`; continue; }
    const q = line.match(/^>\s?(.*)$/);
    if (q) { endPara(); endList(); html += `<blockquote>${inline(q[1])}</blockquote>`; continue; }
    const ul = line.match(/^\s*[-*]\s+(.*)$/);
    const ol = line.match(/^\s*\d+[.)]\s+(.*)$/);
    if (ul || ol) {
      endPara();
      const tag = ul ? "ul" : "ol";
      if (!list || list.tag !== tag) { endList(); list = { tag, items: [] }; }
      list.items.push((ul || ol)![1]);
      continue;
    }
    endList();
    para.push(line.trim());
  }
  endPara();
  endList();
  flush();
  return out;
}
