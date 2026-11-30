"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronRight, Search, Trash2 } from "lucide-react";
import { changeLevelAction, deleteRespondentAction } from "@/app/actions";
import { LEVELS } from "@/lib/mvs/engine";

export type RespondentListRow = {
  id: number;
  name: string;
  position: string | null;
  department: string | null;
  level: 1 | 2 | 3;
  total: number;
  category: string;
  pct: Record<string, number>;
  source: string;
  created_at: string;
};

const LEVEL_COLOR: Record<number, string> = { 1: "var(--series-1)", 2: "var(--series-2)", 3: "var(--series-3)" };
const CAT_STYLE: Record<string, string> = {
  "Team Building": "bg-[var(--band-3)] text-ink",
  Functional: "bg-[var(--band-2)] text-ink",
  Survival: "bg-surface-3 text-ink-2",
};
const COLS = [
  ["task", "Task"],
  ["people", "People"],
  ["systems", "Systems"],
  ["change", "Change"],
  ["coop", "Coop."],
  ["climate", "Climate"],
  ["validity", "Frank."],
] as const;

export function RespondentTable({ projectId, rows }: { projectId: number; rows: RespondentListRow[] }) {
  const [q, setQ] = useState("");
  const [level, setLevel] = useState(0);
  const filtered = useMemo(() => {
    const t = q.trim().toLowerCase();
    return rows.filter(
      (r) =>
        (!level || r.level === level) &&
        (!t || [r.name, r.position, r.department].some((v) => v?.toLowerCase().includes(t))),
    );
  }, [rows, q, level]);

  return (
    <div className="card overflow-hidden">
      <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari nama, jabatan, departemen…" className="input pl-9" aria-label="Cari peserta" />
        </div>
        <div className="flex gap-1 rounded-xl bg-surface-3 p-1" role="tablist" aria-label="Filter level">
          {[{ id: 0, name: "Semua" }, ...LEVELS].map((l) => (
            <button
              key={l.id}
              type="button"
              role="tab"
              aria-selected={level === l.id}
              onClick={() => setLevel(l.id)}
              className={`h-8 rounded-lg px-3 text-xs font-semibold transition-colors ${level === l.id ? "bg-surface text-ink shadow-card" : "text-muted hover:text-ink"}`}
            >
              {l.name} <span className="tabular opacity-70">{l.id ? rows.filter((r) => r.level === l.id).length : rows.length}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="table-base">
          <thead>
            <tr>
              <th>Peserta</th>
              <th>Level</th>
              <th className="text-right">Total %ile</th>
              <th>Kategori</th>
              {COLS.map(([k, n]) => (
                <th key={k} className="text-right">
                  {n}
                </th>
              ))}
              <th className="w-0" />
            </tr>
          </thead>
          <tbody>
            {filtered.map((r) => (
              <tr key={r.id}>
                <td className="min-w-[220px]">
                  <Link href={`/admin/projects/${projectId}/peserta/${r.id}`} className="font-semibold text-ink hover:text-primary">
                    {r.name}
                  </Link>
                  <div className="text-xs text-muted">{[r.position, r.department].filter(Boolean).join(" · ") || "—"}</div>
                </td>
                <td>
                  <form action={changeLevelAction} className="flex items-center gap-2">
                    <input type="hidden" name="projectId" value={projectId} />
                    <input type="hidden" name="id" value={r.id} />
                    <span className="size-2 shrink-0 rounded-full" style={{ background: LEVEL_COLOR[r.level] }} />
                    <select
                      name="level"
                      defaultValue={r.level}
                      onChange={(e) => e.currentTarget.form?.requestSubmit()}
                      className="h-8 rounded-lg border border-transparent bg-transparent pr-6 text-sm hover:border-line-strong focus:border-primary"
                      aria-label={`Level ${r.name}`}
                    >
                      {LEVELS.map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.name}
                        </option>
                      ))}
                    </select>
                  </form>
                </td>
                <td className="text-right text-base font-bold tabular">{r.total}</td>
                <td>
                  <span className={`badge ${CAT_STYLE[r.category]}`}>{r.category}</span>
                </td>
                {COLS.map(([k]) => (
                  <td key={k} className="text-right tabular text-ink-2">
                    {r.pct[k]}
                  </td>
                ))}
                <td>
                  <div className="flex items-center justify-end gap-1">
                    <form
                      action={deleteRespondentAction}
                      onSubmit={(e) => {
                        if (!confirm(`Hapus data ${r.name}? Tindakan ini tidak bisa dibatalkan.`)) e.preventDefault();
                      }}
                    >
                      <input type="hidden" name="projectId" value={projectId} />
                      <input type="hidden" name="id" value={r.id} />
                      <button className="btn-ghost btn-sm px-2 hover:text-danger" title="Hapus" aria-label={`Hapus ${r.name}`}>
                        <Trash2 className="size-4" />
                      </button>
                    </form>
                    <Link href={`/admin/projects/${projectId}/peserta/${r.id}`} className="btn-ghost btn-sm px-2" aria-label={`Detail ${r.name}`}>
                      <ChevronRight className="size-4" />
                    </Link>
                  </div>
                </td>
              </tr>
            ))}
            {!filtered.length && (
              <tr>
                <td colSpan={12} className="py-10 text-center text-sm text-muted">
                  Tidak ada peserta yang cocok.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
