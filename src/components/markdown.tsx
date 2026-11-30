import type { ReactNode } from "react";

/**
 * Renders the small Markdown subset the analysis prompt asks for (## / ### headings, paragraphs,
 * "- " and "1. " lists, **bold**). Everything is emitted as React text — no HTML is ever injected.
 */
function inline(text: string, keyBase: string): ReactNode[] {
  const out: ReactNode[] = [];
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  parts.forEach((p, i) => {
    if (p.startsWith("**") && p.endsWith("**") && p.length > 4) out.push(<strong key={`${keyBase}-${i}`} className="font-semibold text-ink">{p.slice(2, -2)}</strong>);
    else if (p) out.push(p);
  });
  return out;
}

export function Markdown({ text }: { text: string }) {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const blocks: ReactNode[] = [];
  let para: string[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;
  const flushPara = () => {
    if (para.length) {
      const k = `p${blocks.length}`;
      blocks.push(
        <p key={k} className="text-[15px] leading-7 text-ink-2">
          {inline(para.join(" "), k)}
        </p>,
      );
      para = [];
    }
  };
  const flushList = () => {
    if (list) {
      const k = `l${blocks.length}`;
      const items = list.items.map((it, i) => (
        <li key={i} className="pl-1 text-[15px] leading-7 text-ink-2">
          {inline(it, `${k}-${i}`)}
        </li>
      ));
      blocks.push(
        list.ordered ? (
          <ol key={k} className="list-decimal space-y-1.5 pl-6 marker:font-semibold marker:text-muted">{items}</ol>
        ) : (
          <ul key={k} className="list-disc space-y-1.5 pl-6 marker:text-muted">{items}</ul>
        ),
      );
      list = null;
    }
  };
  for (const raw of lines) {
    const line = raw.trimEnd();
    const h = line.match(/^(#{1,4})\s+(.*)$/);
    const ul = line.match(/^\s*[-*•]\s+(.*)$/);
    const ol = line.match(/^\s*\d+[.)]\s+(.*)$/);
    if (!line.trim()) {
      flushPara();
      flushList();
    } else if (h) {
      flushPara();
      flushList();
      const k = `h${blocks.length}`;
      blocks.push(
        h[1].length <= 2 ? (
          <h3 key={k} className="mt-6 text-base font-bold tracking-tight text-ink first:mt-0">
            {inline(h[2], k)}
          </h3>
        ) : (
          <h4 key={k} className="mt-4 text-[15px] font-semibold text-ink">
            {inline(h[2], k)}
          </h4>
        ),
      );
    } else if (ul || ol) {
      flushPara();
      const ordered = Boolean(ol);
      if (!list || list.ordered !== ordered) {
        flushList();
        list = { ordered, items: [] };
      }
      list.items.push((ul ?? ol)![1]);
    } else if (list && /^\s{2,}\S/.test(raw)) {
      list.items[list.items.length - 1] += " " + line.trim(); // continuation of a list item
    } else {
      flushList();
      para.push(line.trim());
    }
  }
  flushPara();
  flushList();
  return <div className="space-y-3">{blocks}</div>;
}
