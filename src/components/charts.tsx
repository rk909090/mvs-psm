import type { GroupStats, Level, ScaleKey } from "@/lib/mvs/engine";
import { CATEGORIES, SCALES } from "@/lib/mvs/engine";

export const LEVEL_COLOR: Record<Level, string> = {
  1: "var(--series-1)",
  2: "var(--series-2)",
  3: "var(--series-3)",
};

type LevelSeries = { id: Level; name: string; stats: GroupStats | null };

const fmt = (v: number) => (Number.isInteger(v) ? String(v) : v.toFixed(1));

/** Column path with a 4px rounded data-end and a square baseline. */
function colPath(x: number, y: number, w: number, h: number, r = 4) {
  if (h <= 0) return "";
  const rr = Math.min(r, h, w / 2);
  return `M${x},${y + h} V${y + rr} Q${x},${y} ${x + rr},${y} H${x + w - rr} Q${x + w},${y} ${x + w},${y + rr} V${y + h} Z`;
}
/** Horizontal bar path, rounded at the right end. */
function barPath(x: number, y: number, w: number, h: number, r = 4) {
  if (w <= 0) return "";
  const rr = Math.min(r, w, h / 2);
  return `M${x},${y} H${x + w - rr} Q${x + w},${y} ${x + w},${y + rr} V${y + h - rr} Q${x + w},${y + h} ${x + w - rr},${y + h} H${x} Z`;
}

export function Legend({ series }: { series: { name: string; color: string; note?: string }[] }) {
  return (
    <ul className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-ink-2">
      {series.map((s) => (
        <li key={s.name} className="flex items-center gap-2">
          <span className="inline-block size-2.5 rounded-[3px]" style={{ background: s.color }} />
          <span className="font-medium text-ink">{s.name}</span>
          {s.note && <span className="text-muted">{s.note}</span>}
        </li>
      ))}
    </ul>
  );
}

/** Grouped columns: percentile per scale, one column per management level. */
export function ScaleChart({ levels }: { levels: LevelSeries[] }) {
  const active = levels.filter((l) => l.stats);
  const W = 760,
    H = 300,
    ml = 34,
    mr = 8,
    mt = 12,
    mb = 46;
  const iw = W - ml - mr,
    ih = H - mt - mb;
  const band = iw / SCALES.length;
  const bw = Math.min(22, (band * 0.62) / Math.max(1, active.length));
  const y = (v: number) => mt + ih - (v / 100) * ih;
  const ticks = [0, 33, 66, 100];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="chart w-full h-auto" role="img" aria-label="Persentil per skala per level">
      {ticks.map((t) => (
        <g key={t}>
          <line x1={ml} x2={W - mr} y1={y(t)} y2={y(t)} stroke={t === 0 ? "var(--axis)" : "var(--grid)"} />
          <text x={ml - 8} y={y(t) + 4} textAnchor="end" className="tabular">
            {t}
          </text>
        </g>
      ))}
      {SCALES.map((s, i) => {
        const cx = ml + band * i + band / 2;
        const groupW = active.length * bw + (active.length - 1) * 3;
        return (
          <g key={s.key}>
            {i === 6 && <line x1={ml + band * i} x2={ml + band * i} y1={mt} y2={mt + ih} stroke="var(--border-strong)" strokeDasharray="0" />}
            {active.map((l, j) => {
              const v = l.stats!.pct[s.key];
              const x = cx - groupW / 2 + j * (bw + 3);
              return (
                <path
                  key={l.id}
                  d={colPath(x, y(v), bw, y(0) - y(v))}
                  fill={LEVEL_COLOR[l.id]}
                  data-tip={`${s.name} · ${l.name}\nPersentil ${v}\nRata-rata skor mentah ${l.stats!.meanRaw[s.key].toFixed(1)}`}
                />
              );
            })}
            {/* transparent hit area per bar group */}
            <text x={cx} y={H - mb + 18} textAnchor="middle" className="t-strong">
              {s.name}
            </text>
            <text x={cx} y={H - mb + 32} textAnchor="middle">
              {s.nameId}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

/** Slope chart: % most-appropriate answers (strength) → % inappropriate answers (weakness). */
export function ValueMatrixChart({ levels }: { levels: LevelSeries[] }) {
  const active = levels.filter((l) => l.stats);
  const W = 520,
    H = 300,
    mt = 16,
    mb = 40,
    x1 = 120,
    x2 = 360;
  const ih = H - mt - mb;
  const y = (v: number) => mt + ih - (v / 100) * ih;
  const ticks = [0, 25, 50, 75, 100];
  // keep end labels from overlapping (3 series max): spread by ≥ 15px
  const spread = (vals: { id: Level; v: number }[]) => {
    const s = [...vals].sort((a, b) => y(a.v) - y(b.v)).map((o) => ({ ...o, ly: y(o.v) }));
    for (let i = 1; i < s.length; i++) if (s[i].ly - s[i - 1].ly < 15) s[i].ly = s[i - 1].ly + 15;
    return Object.fromEntries(s.map((o) => [o.id, o.ly]));
  };
  const leftY = spread(active.map((l) => ({ id: l.id, v: l.stats!.strength })));
  const rightY = spread(active.map((l) => ({ id: l.id, v: l.stats!.weakness })));
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="chart w-full h-auto" role="img" aria-label="Matriks nilai: kekuatan dan kelemahan">
      {ticks.map((t) => (
        <g key={t}>
          <line x1={x1 - 40} x2={x2 + 40} y1={y(t)} y2={y(t)} stroke={t === 0 ? "var(--axis)" : "var(--grid)"} />
          <text x={x1 - 48} y={y(t) + 4} textAnchor="end" className="tabular">
            {t}%
          </text>
        </g>
      ))}
      <line x1={x1} x2={x1} y1={mt} y2={mt + ih} stroke="var(--axis)" />
      <line x1={x2} x2={x2} y1={mt} y2={mt + ih} stroke="var(--axis)" />
      <text x={x1} y={H - 18} textAnchor="middle" className="t-strong">
        Kekuatan (Strength)
      </text>
      <text x={x1} y={H - 4} textAnchor="middle">
        jawaban paling tepat (skor 5)
      </text>
      <text x={x2} y={H - 18} textAnchor="middle" className="t-strong">
        Kelemahan (Weakness)
      </text>
      <text x={x2} y={H - 4} textAnchor="middle">
        jawaban tidak tepat (skor 1–3)
      </text>
      {active.map((l) => {
        const s = l.stats!;
        const tip = `${l.name}\nKekuatan ${s.strength}%\nKelemahan ${s.weakness}%`;
        return (
          <g key={l.id}>
            <line x1={x1} x2={x2} y1={y(s.strength)} y2={y(s.weakness)} stroke={LEVEL_COLOR[l.id]} strokeWidth={2} strokeLinecap="round" />
            <circle cx={x1} cy={y(s.strength)} r={5} fill={LEVEL_COLOR[l.id]} stroke="var(--surface)" strokeWidth={2} data-tip={tip} />
            <circle cx={x2} cy={y(s.weakness)} r={5} fill={LEVEL_COLOR[l.id]} stroke="var(--surface)" strokeWidth={2} data-tip={tip} />
            <text x={x1 - 12} y={leftY[l.id] + 4} textAnchor="end" className="t-strong tabular">
              {s.strength}%
            </text>
            <text x={x2 + 12} y={rightY[l.id] + 4} className="t-strong tabular">
              {s.weakness}%
            </text>
            <text x={x2 + 46} y={rightY[l.id] + 4} className="t-2">
              {l.name}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

/** Strip plot of individual Total Skills percentiles by level over the three inventory bands. */
export function SkillInventoryChart({
  levels,
}: {
  levels: { id: Level; name: string; people: { id: number; name: string; pct: number }[] }[];
}) {
  const W = 760,
    H = 340,
    ml = 34,
    mr = 120,
    mt = 10,
    mb = 34;
  const iw = W - ml - mr,
    ih = H - mt - mb;
  const y = (v: number) => mt + ih - (v / 99) * ih;
  const col = iw / levels.length;
  const jitter = (id: number) => {
    const h = Math.sin(id * 12.9898) * 43758.5453;
    return h - Math.floor(h) - 0.5;
  };
  const bands = [
    { from: 0, to: 33, fill: "var(--band-1)", label: "Survival", sub: "≤ 33" },
    { from: 33, to: 66, fill: "var(--band-2)", label: "Functional", sub: "34–66" },
    { from: 66, to: 99, fill: "var(--band-3)", label: "Team Building", sub: "> 66" },
  ];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="chart w-full h-auto" role="img" aria-label="Sebaran skill inventory per level">
      {bands.map((b) => (
        <g key={b.label}>
          <rect x={ml} width={iw} y={y(b.to)} height={y(b.from) - y(b.to)} fill={b.fill} />
          <text x={W - mr + 12} y={(y(b.to) + y(b.from)) / 2} className="t-strong">
            {b.label}
          </text>
          <text x={W - mr + 12} y={(y(b.to) + y(b.from)) / 2 + 14}>
            persentil {b.sub}
          </text>
        </g>
      ))}
      {[0, 33, 66, 99].map((t) => (
        <g key={t}>
          <line x1={ml} x2={W - mr} y1={y(t)} y2={y(t)} stroke={t === 0 ? "var(--axis)" : "var(--border-strong)"} />
          <text x={ml - 8} y={y(t) + 4} textAnchor="end" className="tabular">
            {t}
          </text>
        </g>
      ))}
      {levels.map((l, i) => {
        const cx = ml + col * i + col / 2;
        return (
          <g key={l.id}>
            <text x={cx} y={H - 12} textAnchor="middle" className="t-strong">
              {l.name} <tspan className="t-2">({l.people.length})</tspan>
            </text>
            {l.people.map((p) => (
              <circle
                key={p.id}
                cx={cx + jitter(p.id) * col * 0.6}
                cy={y(p.pct) + jitter(p.id * 7) * 3}
                r={l.people.length > 80 ? 4 : 5}
                fill={LEVEL_COLOR[l.id]}
                stroke="var(--surface)"
                strokeWidth={1.5}
                data-tip={`${p.name}\n${l.name} · persentil ${p.pct}`}
              />
            ))}
          </g>
        );
      })}
    </svg>
  );
}

/** Tall segmented bar of the three inventory categories for one level. */
export function InventoryBar({ stats }: { stats: GroupStats }) {
  const parts = [
    { key: "teamBuilding", color: "var(--cat-team)", ink: "#fff" },
    { key: "functional", color: "var(--cat-functional)", ink: "#fff" },
    { key: "survival", color: "var(--cat-survival)", ink: "#0b0b0b" },
  ] as const;
  return (
    <div className="flex h-7 w-full gap-[2px] overflow-hidden rounded-[4px]">
      {parts.map((p) => {
        const v = stats.inventory[p.key];
        if (v <= 0) return null;
        const cat = CATEGORIES.find((c) => c.key === p.key)!;
        const pct = Math.round(v * 100);
        return (
          <div
            key={p.key}
            className="flex items-center rounded-[4px] px-2 text-xs font-semibold tabular"
            style={{ width: `${v * 100}%`, background: p.color, color: p.ink }}
            data-tip={`${cat.name}\n${stats.inventoryCount[p.key]} orang · ${pct}%`}
          >
            {v >= 0.09 ? `${pct}%` : ""}
          </div>
        );
      })}
    </div>
  );
}

/** Individual profile: percentile per scale with the level's group percentile as a reference tick. */
export function ProfileChart({
  pct,
  raw,
  group,
  color,
}: {
  pct: Record<ScaleKey, number>;
  raw: Record<ScaleKey, number>;
  group?: Record<ScaleKey, number>;
  color: string;
}) {
  const W = 720,
    rowH = 38,
    ml = 150,
    mr = 44,
    mt = 26;
  const H = mt + SCALES.length * rowH + 8;
  const iw = W - ml - mr;
  const x = (v: number) => ml + (v / 100) * iw;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="chart w-full h-auto" role="img" aria-label="Profil persentil per skala">
      <rect x={x(0)} y={mt - 6} width={x(33) - x(0)} height={H - mt} fill="var(--band-1)" />
      <rect x={x(33)} y={mt - 6} width={x(66) - x(33)} height={H - mt} fill="var(--band-2)" />
      <rect x={x(66)} y={mt - 6} width={x(100) - x(66)} height={H - mt} fill="var(--band-3)" />
      {[0, 33, 66, 100].map((t) => (
        <text key={t} x={x(t)} y={14} textAnchor="middle" className="tabular">
          {t}
        </text>
      ))}
      {SCALES.map((s, i) => {
        const yy = mt + i * rowH + 6;
        const v = pct[s.key];
        return (
          <g key={s.key}>
            <text x={0} y={yy + 11} className="t-strong">
              {s.name}
            </text>
            <text x={0} y={yy + 25}>
              {s.nameId}
            </text>
            <path d={barPath(x(0), yy + 4, x(v) - x(0), 18)} fill={color} data-tip={`${s.name}\nPersentil ${v} · skor mentah ${raw[s.key]}`} />
            <text x={x(v) + 6} y={yy + 17} className="t-strong tabular">
              {v}
            </text>
            {group && (
              <line
                x1={x(group[s.key])}
                x2={x(group[s.key])}
                y1={yy}
                y2={yy + 26}
                stroke="var(--text)"
                strokeWidth={2}
                data-tip={`Persentil grup level\n${s.name}: ${group[s.key]}`}
              />
            )}
          </g>
        );
      })}
    </svg>
  );
}

export { fmt };
