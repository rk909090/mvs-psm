import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { LEVELS } from "@/lib/mvs/engine";
import { LEVEL_COLOR } from "./charts";
import { StatusBadge } from "./ui";

type P = {
  id: number;
  company: string;
  title: string;
  phase: string;
  status: "open" | "closed";
  updated_at: string;
  byLevel: Record<number, number>;
  total: number;
};

export const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });

export function ProjectList({ projects }: { projects: P[] }) {
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {projects.map((p) => (
        <Link
          key={p.id}
          href={`/admin/projects/${p.id}`}
          className="card group flex flex-col p-5 transition-all hover:-translate-y-0.5 hover:border-line-strong hover:shadow-pop"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 className="truncate text-[15px] font-semibold text-ink">{p.company}</h3>
              <p className="truncate text-[13px] text-muted">{p.title}</p>
            </div>
            <StatusBadge status={p.status} />
          </div>
          <div className="mt-5 flex items-end justify-between">
            <div>
              <div className="text-2xl font-bold tracking-tight">{p.total}</div>
              <div className="text-xs text-muted">responden</div>
            </div>
            <span className="badge bg-surface-3 text-ink-2">{p.phase}</span>
          </div>
          <div className="mt-4 flex h-1.5 w-full gap-[2px] overflow-hidden rounded-full bg-surface-3">
            {p.total > 0 &&
              LEVELS.map((l) =>
                p.byLevel[l.id] ? (
                  <span key={l.id} style={{ width: `${(p.byLevel[l.id] / p.total) * 100}%`, background: LEVEL_COLOR[l.id] }} />
                ) : null,
              )}
          </div>
          <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-2">
            {LEVELS.map((l) => (
              <span key={l.id} className="inline-flex items-center gap-1.5">
                <span className="size-2 rounded-full" style={{ background: LEVEL_COLOR[l.id] }} />
                {l.name} <span className="font-semibold tabular text-ink">{p.byLevel[l.id]}</span>
              </span>
            ))}
          </div>
          <div className="mt-4 flex items-center justify-between border-t border-line pt-3 text-xs text-muted">
            Diperbarui {fmtDate(p.updated_at)}
            <ChevronRight className="size-4 transition-transform group-hover:translate-x-0.5" />
          </div>
        </Link>
      ))}
    </div>
  );
}
