/** Change from a PRE measurement to a POST measurement, shown as a signed value with a direction glyph. */
export function Delta({
  v,
  unit = "",
  size = "sm",
  lowerIsBetter = false,
}: {
  v: number;
  unit?: string;
  size?: "sm" | "lg";
  /** e.g. weakness: the arrow follows the number, the colour says whether that is good */
  lowerIsBetter?: boolean;
}) {
  const r = Math.round(v);
  const cls = size === "lg" ? "text-base" : "text-xs";
  if (r === 0)
    return (
      <span className={`inline-flex items-center gap-0.5 font-semibold tabular text-muted ${cls}`} title="Tidak berubah">
        = 0{unit}
      </span>
    );
  const up = r > 0;
  const good = lowerIsBetter ? !up : up;
  return (
    <span
      className={`inline-flex items-center gap-0.5 font-semibold tabular ${cls} ${good ? "text-success" : "text-danger"}`}
      title={`${up ? "Naik" : "Turun"} (${good ? "membaik" : "memburuk"})`}
    >
      <span aria-hidden>{up ? "▲" : "▼"}</span>
      {up ? "+" : "−"}
      {Math.abs(r)}
      {unit}
    </span>
  );
}

export type DumbbellRow = { key: string; label: string; sub?: string; pre: number; post: number };

/**
 * One row per scale: a hollow marker at the PRE percentile, a solid marker at the POST percentile
 * and a line between them. Background bands mark ≤ 33, 34–66 and > 66.
 */
export function DumbbellChart({ rows, color, title }: { rows: DumbbellRow[]; color: string; title: string }) {
  const W = 460,
    ml = 112,
    mr = 46,
    mt = 22,
    rowH = 32;
  const H = mt + rows.length * rowH + 6;
  const iw = W - ml - mr;
  const x = (v: number) => ml + (Math.max(0, Math.min(100, v)) / 100) * iw;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="chart w-full h-auto" role="img" aria-label={`Perubahan persentil ${title}`}>
      <rect x={x(0)} y={mt - 6} width={x(33) - x(0)} height={H - mt} fill="var(--band-1)" />
      <rect x={x(33)} y={mt - 6} width={x(66) - x(33)} height={H - mt} fill="var(--band-2)" />
      <rect x={x(66)} y={mt - 6} width={x(100) - x(66)} height={H - mt} fill="var(--band-3)" />
      {[0, 33, 66, 100].map((t) => (
        <text key={t} x={x(t)} y={13} textAnchor="middle" className="tabular">
          {t}
        </text>
      ))}
      {rows.map((r, i) => {
        const cy = mt + i * rowH + rowH / 2 - 2;
        const d = Math.round(r.post - r.pre);
        const tip = `${title} · ${r.label}\nPRE ${r.pre} → POST ${r.post} (${d > 0 ? "+" : ""}${d})`;
        return (
          <g key={r.key}>
            <text x={0} y={cy - 1} className="t-strong">
              {r.label}
            </text>
            {r.sub && (
              <text x={0} y={cy + 12}>
                {r.sub}
              </text>
            )}
            <line x1={x(r.pre)} x2={x(r.post)} y1={cy} y2={cy} stroke={color} strokeWidth={2} strokeLinecap="round" />
            <circle cx={x(r.pre)} cy={cy} r={5} fill="var(--surface)" stroke={color} strokeWidth={2} data-tip={tip} />
            <circle cx={x(r.post)} cy={cy} r={5.5} fill={color} stroke="var(--surface)" strokeWidth={2} data-tip={tip} />
            <text x={W - mr + 8} y={cy + 4} className={`tabular ${d > 0 ? "t-strong" : ""}`}>
              {d > 0 ? `+${d}` : d === 0 ? "0" : `−${Math.abs(d)}`}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export type DumbbellGroupLevel = { id: number; short: string; name: string; color: string; values: Record<string, { pre: number; post: number }> };

/**
 * All levels in one chart: for every scale a small group of dumbbells, one per management level,
 * so the change can be compared across levels and across scales at a readable size.
 */
export function GroupedDumbbellChart({
  scales,
  levels,
}: {
  scales: { key: string; label: string; sub?: string }[];
  levels: DumbbellGroupLevel[];
}) {
  const W = 760,
    ml = 170,
    mr = 58,
    mt = 24,
    sub = 17,
    gap = 16;
  const groupH = levels.length * sub + gap;
  const H = mt + scales.length * groupH;
  const iw = W - ml - mr;
  const x = (v: number) => ml + (Math.max(0, Math.min(100, v)) / 100) * iw;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="chart w-full h-auto" role="img" aria-label="Perubahan persentil per skala dan level, PRE ke POST">
      <rect x={x(0)} y={mt - 8} width={x(33) - x(0)} height={H - mt + 4} fill="var(--band-1)" />
      <rect x={x(33)} y={mt - 8} width={x(66) - x(33)} height={H - mt + 4} fill="var(--band-2)" />
      <rect x={x(66)} y={mt - 8} width={x(100) - x(66)} height={H - mt + 4} fill="var(--band-3)" />
      {[0, 33, 66, 100].map((t) => (
        <text key={t} x={x(t)} y={12} textAnchor="middle" className="tabular">
          {t}
        </text>
      ))}
      <text x={W - mr + 20} y={12} className="t-2">
        Δ
      </text>
      {scales.map((s, gi) => {
        const top = mt + gi * groupH;
        return (
          <g key={s.key}>
            {gi > 0 && <line x1={0} x2={W} y1={top - gap / 2} y2={top - gap / 2} stroke="var(--grid)" />}
            <text x={0} y={top + 11} className="t-strong" style={{ fontSize: 13 }}>
              {s.label}
            </text>
            {s.sub && (
              <text x={0} y={top + 26}>
                {s.sub}
              </text>
            )}
            {levels.map((l, li) => {
              const v = l.values[s.key];
              if (!v) return null;
              const cy = top + li * sub + sub / 2;
              const d = Math.round(v.post - v.pre);
              const tip = `${s.label} · ${l.name}\nPRE ${v.pre} → POST ${v.post} (${d > 0 ? "+" : ""}${d})`;
              return (
                <g key={l.id}>
                  <text x={ml - 10} y={cy + 4} textAnchor="end" style={{ fontSize: 10 }}>
                    {l.short}
                  </text>
                  <line x1={x(v.pre)} x2={x(v.post)} y1={cy} y2={cy} stroke={l.color} strokeWidth={2.5} strokeLinecap="round" />
                  <circle cx={x(v.pre)} cy={cy} r={4.5} fill="var(--surface)" stroke={l.color} strokeWidth={2} data-tip={tip} />
                  <circle cx={x(v.post)} cy={cy} r={5} fill={l.color} stroke="var(--surface)" strokeWidth={1.5} data-tip={tip} />
                  <text x={W - mr + 20} y={cy + 4} className={`tabular ${d !== 0 ? "t-strong" : ""}`}>
                    {d > 0 ? `+${d}` : d === 0 ? "0" : `−${Math.abs(d)}`}
                  </text>
                </g>
              );
            })}
          </g>
        );
      })}
    </svg>
  );
}

/** Legend for the dumbbell encoding (hollow = PRE, solid = POST). */
export function PrePostLegend({ color = "var(--text-2)" }: { color?: string }) {
  return (
    <ul className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-ink-2">
      <li className="flex items-center gap-2">
        <svg width="14" height="14" aria-hidden>
          <circle cx="7" cy="7" r="4.5" fill="var(--surface)" stroke={color} strokeWidth="2" />
        </svg>
        <span className="font-medium text-ink">PRE</span> sebelum program
      </li>
      <li className="flex items-center gap-2">
        <svg width="14" height="14" aria-hidden>
          <circle cx="7" cy="7" r="5" fill={color} />
        </svg>
        <span className="font-medium text-ink">POST</span> sesudah program
      </li>
      <li className="text-muted">Angka di kanan = perubahan persentil</li>
    </ul>
  );
}

/** Two thin horizontal bars (PRE above POST) for a single percentage. */
export function PairBars({ pre, post, color }: { pre: number; post: number; color: string }) {
  return (
    <div className="w-full space-y-1" data-tip={`PRE ${Math.round(pre)}% → POST ${Math.round(post)}%`}>
      <div className="flex items-center gap-2">
        <span className="w-9 text-[10px] font-semibold text-muted">PRE</span>
        <div className="h-2 flex-1 rounded-full bg-surface-3">
          <div className="h-2 rounded-full opacity-45" style={{ width: `${Math.min(100, pre)}%`, background: color }} />
        </div>
        <span className="w-9 text-right text-xs tabular text-ink-2">{Math.round(pre)}%</span>
      </div>
      <div className="flex items-center gap-2">
        <span className="w-9 text-[10px] font-semibold text-muted">POST</span>
        <div className="h-2 flex-1 rounded-full bg-surface-3">
          <div className="h-2 rounded-full" style={{ width: `${Math.min(100, post)}%`, background: color }} />
        </div>
        <span className="w-9 text-right text-xs font-semibold tabular text-ink">{Math.round(post)}%</span>
      </div>
    </div>
  );
}
