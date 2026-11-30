"use client";

import { useEffect, useRef, useState } from "react";

/**
 * One floating tooltip for every element carrying `data-tip` (multi-line with "\n").
 * Charts stay server-rendered SVG; this only adds the hover layer.
 */
export function ChartTooltip() {
  const [tip, setTip] = useState<{ text: string; x: number; y: number } | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const find = (t: EventTarget | null) =>
      t instanceof Element ? (t.closest("[data-tip]") as HTMLElement | SVGElement | null) : null;
    const over = (e: PointerEvent) => {
      const el = find(e.target);
      if (!el) return setTip(null);
      setTip({ text: el.getAttribute("data-tip") ?? "", x: e.clientX, y: e.clientY });
    };
    const leave = () => setTip(null);
    document.addEventListener("pointermove", over);
    document.addEventListener("scroll", leave, true);
    return () => {
      document.removeEventListener("pointermove", over);
      document.removeEventListener("scroll", leave, true);
    };
  }, []);

  if (!tip) return null;
  const w = typeof window !== "undefined" ? window.innerWidth : 1200;
  const left = Math.min(tip.x + 14, w - 260);
  const lines = tip.text.split("\n");
  return (
    <div
      ref={ref}
      role="tooltip"
      className="pointer-events-none fixed z-50 max-w-[250px] rounded-xl border border-line bg-surface px-3 py-2 text-xs shadow-pop"
      style={{ left, top: tip.y + 14 }}
    >
      <div className="font-semibold text-ink">{lines[0]}</div>
      {lines.slice(1).map((l, i) => (
        <div key={i} className="text-ink-2 tabular">
          {l}
        </div>
      ))}
    </div>
  );
}
