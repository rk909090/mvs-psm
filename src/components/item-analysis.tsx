"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";

export type ItemRow = {
  no: number;
  id: string;
  en: string;
  scales: string[];
  side: "agree" | "disagree";
  levels: { level: 1 | 2 | 3; name: string; agree: number; neutral: number; disagree: number; app: number; n: number }[];
};

const SCALE_FILTERS = ["Semua", "Task", "People", "Systems", "Change", "Cooperation", "Climate", "Frankness", "Di luar skala"];
const LEVEL_COLOR: Record<number, string> = { 1: "var(--series-1)", 2: "var(--series-2)", 3: "var(--series-3)" };

function Seg({ v, color, ink, tip }: { v: number; color: string; ink: string; tip: string }) {
  if (v <= 0) return null;
  return (
    <div
      className="flex items-center justify-center rounded-[3px] text-[11px] font-semibold tabular"
      style={{ width: `${v}%`, background: color, color: ink }}
      data-tip={tip}
    >
      {v >= 12 ? `${Math.round(v)}%` : ""}
    </div>
  );
}

export function ItemAnalysis({ items }: { items: ItemRow[] }) {
  const [q, setQ] = useState("");
  const [scale, setScale] = useState("Semua");
  const [sort, setSort] = useState<"no" | "low">("no");
  const [en, setEn] = useState(false);

  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    const out = items.filter(
      (it) =>
        (scale === "Semua" || (scale === "Di luar skala" ? it.scales.length === 0 : it.scales.includes(scale))) &&
        (!t || it.id.toLowerCase().includes(t) || it.en.toLowerCase().includes(t) || String(it.no) === t),
    );
    if (sort === "low") {
      const avg = (it: ItemRow) => it.levels.reduce((a, l) => a + l.app, 0) / Math.max(1, it.levels.length);
      out.sort((a, b) => avg(a) - avg(b));
    }
    return out;
  }, [items, q, scale, sort]);

  return (
    <div className="space-y-4">
      <div className="card flex flex-col gap-3 p-4 no-print">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari pernyataan atau nomor…" className="input pl-9" aria-label="Cari pernyataan" />
          </div>
          <select value={sort} onChange={(e) => setSort(e.target.value as "no" | "low")} className="input sm:w-64" aria-label="Urutkan">
            <option value="no">Urut nomor pernyataan</option>
            <option value="low">% tepat terendah dulu</option>
          </select>
          <label className="flex items-center gap-2 text-sm text-ink-2 whitespace-nowrap">
            <input type="checkbox" checked={en} onChange={(e) => setEn(e.target.checked)} className="accent-[var(--primary)]" />
            Teks Inggris
          </label>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {SCALE_FILTERS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setScale(s)}
              className={`h-7 rounded-full border px-3 text-xs font-semibold transition-colors ${
                scale === s ? "border-primary bg-primary-soft text-primary-ink" : "border-line-strong text-ink-2 hover:border-ink-2"
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-xs text-ink-2">
        <span className="flex items-center gap-2"><span className="size-2.5 rounded-[3px]" style={{ background: "var(--agree)" }} /> Setuju (SS + S)</span>
        <span className="flex items-center gap-2"><span className="size-2.5 rounded-[3px]" style={{ background: "var(--neutral-seg)" }} /> Netral</span>
        <span className="flex items-center gap-2"><span className="size-2.5 rounded-[3px]" style={{ background: "var(--disagree)" }} /> Tidak setuju (TS + STS)</span>
        <span className="text-muted">· “% tepat” = persentase jawaban yang sesuai nilai manajemen yang tepat</span>
      </div>

      <div className="space-y-3">
        {list.map((it) => (
          <article key={it.no} className="card p-4 sm:p-5">
            <div className="flex gap-3">
              <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-surface-3 text-xs font-bold tabular">{it.no}</span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-ink">{it.id}</p>
                {en && <p className="mt-0.5 text-[13px] italic text-muted">{it.en}</p>}
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {it.scales.map((s) => (
                    <span key={s} className="badge h-5 bg-primary-soft px-2 text-[11px] text-primary-ink">
                      {s}
                    </span>
                  ))}
                  <span className="badge h-5 bg-surface-3 px-2 text-[11px] text-ink-2">
                    Jawaban tepat: {it.side === "agree" ? "Setuju" : "Tidak setuju"}
                  </span>
                </div>
              </div>
            </div>
            <div className="mt-4 space-y-2">
              {it.levels.map((l) => (
                <div key={l.level} className="grid grid-cols-[92px_1fr_64px] items-center gap-3">
                  <span className="flex items-center gap-1.5 text-xs font-medium text-ink-2">
                    <span className="size-2 rounded-full" style={{ background: LEVEL_COLOR[l.level] }} />
                    {l.name}
                  </span>
                  <div className="flex h-6 gap-[2px]">
                    <Seg v={l.agree} color="var(--agree)" ink="#fff" tip={`${l.name} · Setuju\n${l.agree.toFixed(0)}% dari ${l.n} orang`} />
                    <Seg v={l.neutral} color="var(--neutral-seg)" ink="var(--text)" tip={`${l.name} · Netral\n${l.neutral.toFixed(0)}%`} />
                    <Seg v={l.disagree} color="var(--disagree)" ink="#fff" tip={`${l.name} · Tidak setuju\n${l.disagree.toFixed(0)}%`} />
                  </div>
                  <span className="text-right" data-tip={`% jawaban tepat · ${l.name}`}>
                    <span className={`text-sm font-bold tabular ${l.app < 50 ? "text-danger" : "text-ink"}`}>{Math.round(l.app)}%</span>
                    <span className="block text-[10px] leading-none text-muted">tepat</span>
                  </span>
                </div>
              ))}
            </div>
          </article>
        ))}
        {!list.length && <p className="py-10 text-center text-sm text-muted">Tidak ada pernyataan yang cocok.</p>}
      </div>
    </div>
  );
}
