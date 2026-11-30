"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronRight, GitCompareArrows, Plus, Search } from "lucide-react";

type Phase = { id: number; title: string; status: "open" | "closed"; total: number; byLevel: Record<number, number> } | null;
export type BoardCompany = { key: string; company: string; pre: Phase; post: Phase; updatedAt: string; employees: number };

const LEVEL_COLOR: Record<number, string> = { 1: "var(--series-1)", 2: "var(--series-2)", 3: "var(--series-3)" };
const fmtDate = (iso: string) => new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });

type Filter = "all" | "preOnly" | "complete";

function PhaseRow({ label, p }: { label: "PRE" | "POST"; p: NonNullable<Phase> }) {
  return (
    <Link
      href={`/admin/projects/${p.id}`}
      className="group/row flex items-center gap-3 rounded-xl border border-line bg-surface-2 px-3 py-2.5 transition-colors hover:border-line-strong hover:bg-surface"
    >
      <span className="badge w-12 justify-center bg-surface text-ink">{label}</span>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-1.5">
          <span className="text-lg font-bold tabular leading-none text-ink">{p.total}</span>
          <span className="text-xs text-muted">responden</span>
          <span className={`ml-auto inline-flex items-center gap-1 text-[11px] font-semibold ${p.status === "open" ? "text-success" : "text-muted"}`}>
            <span className={`size-1.5 rounded-full ${p.status === "open" ? "bg-success" : "bg-muted"}`} />
            {p.status === "open" ? "Dibuka" : "Ditutup"}
          </span>
        </div>
        <div className="mt-1.5 flex h-1 w-full gap-[2px] overflow-hidden rounded-full bg-surface-3">
          {p.total > 0 &&
            [1, 2, 3].map((l) => (p.byLevel[l] ? <span key={l} style={{ width: `${(p.byLevel[l] / p.total) * 100}%`, background: LEVEL_COLOR[l] }} /> : null))}
        </div>
      </div>
      <ChevronRight className="size-4 shrink-0 text-muted transition-transform group-hover/row:translate-x-0.5" />
    </Link>
  );
}

export function CompanyBoard({ companies, showControls = true }: { companies: BoardCompany[]; showControls?: boolean }) {
  const [filter, setFilter] = useState<Filter>("all");
  const [q, setQ] = useState("");
  const counts = {
    all: companies.length,
    preOnly: companies.filter((c) => c.pre && !c.post).length,
    complete: companies.filter((c) => c.pre && c.post).length,
  };
  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return companies.filter(
      (c) =>
        (filter === "all" || (filter === "preOnly" ? c.pre && !c.post : c.pre && c.post)) && (!t || c.company.toLowerCase().includes(t)),
    );
  }, [companies, filter, q]);

  return (
    <div className="space-y-4">
      {showControls && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex gap-1 rounded-xl bg-surface-3 p-1" role="tablist" aria-label="Filter tahap">
            {(
              [
                ["all", "Semua"],
                ["preOnly", "Baru PRE"],
                ["complete", "Lengkap PRE + POST"],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                role="tab"
                aria-selected={filter === k}
                onClick={() => setFilter(k)}
                className={`h-8 rounded-lg px-3 text-xs font-semibold transition-colors ${filter === k ? "bg-surface text-ink shadow-card" : "text-muted hover:text-ink"}`}
              >
                {label} <span className="tabular opacity-70">{counts[k]}</span>
              </button>
            ))}
          </div>
          <div className="relative sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari perusahaan…" className="input h-10 pl-9" aria-label="Cari perusahaan" />
          </div>
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {list.map((c) => {
          const complete = Boolean(c.pre && c.post);
          return (
            <article key={`${c.key}-${(c.pre ?? c.post)?.id}`} className="card flex flex-col p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="truncate text-[15px] font-semibold text-ink" title={c.company}>
                    {c.company}
                  </h3>
                  <p className="truncate text-[13px] text-muted">{(c.pre ?? c.post)?.title}</p>
                </div>
                <span className={`badge shrink-0 ${complete ? "bg-success-soft text-success" : "bg-warning-soft text-warning-ink"}`}>
                  {complete ? "Lengkap" : c.pre ? "Menunggu POST" : "PRE belum ada"}
                </span>
              </div>

              <div className="mt-4 space-y-2">
                {c.pre && <PhaseRow label="PRE" p={c.pre} />}
                {c.post ? (
                  <PhaseRow label="POST" p={c.post} />
                ) : c.pre ? (
                  <Link
                    href={`/admin/projects/new?pre=${c.pre.id}`}
                    className="flex items-center gap-3 rounded-xl border border-dashed border-line-strong px-3 py-2.5 text-sm font-medium text-ink-2 transition-colors hover:border-primary hover:bg-primary-soft hover:text-primary-ink"
                  >
                    <span className="badge w-12 justify-center bg-surface-3 text-muted">POST</span>
                    <Plus className="size-4" /> Buat survei POST
                  </Link>
                ) : null}
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-line pt-3 text-xs text-muted">
                <span>
                  {(c.pre ?? c.post) && c.employees > 0 ? (
                    <Link href={`/admin/projects/${(c.pre ?? c.post)!.id}/karyawan`} className="font-medium text-ink-2 hover:text-primary hover:underline">
                      {c.employees} karyawan
                    </Link>
                  ) : (
                    "Belum ada karyawan"
                  )}{" "}
                  · Diperbarui {fmtDate(c.updatedAt)}
                </span>
                {complete && (
                  <Link href={`/admin/projects/${c.pre!.id}/banding`} className="inline-flex items-center gap-1 font-semibold text-primary hover:underline">
                    <GitCompareArrows className="size-3.5" /> Bandingkan
                  </Link>
                )}
              </div>
            </article>
          );
        })}
      </div>
      {!list.length && <p className="py-10 text-center text-sm text-muted">Tidak ada perusahaan yang cocok dengan filter ini.</p>}
    </div>
  );
}
