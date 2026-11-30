import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, Trash2 } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getProject, getProjectResults } from "@/lib/data";
import { deleteRespondentAction } from "@/app/actions";
import { ANSWER_OPTIONS, CATEGORIES, ITEMS, SCALES, SCALE_OF_ITEM, appropriateSide, levelName } from "@/lib/mvs/engine";
import { Card, PageSkeleton, Stat } from "@/components/ui";
import { LEVEL_COLOR, ProfileChart } from "@/components/charts";
import { PrintButton } from "@/components/print-button";
import { fmtDate } from "@/components/project-list";

async function Content({ params }: { params: Promise<{ id: string; rid: string }> }) {
  await requireUser();
  const { id, rid } = await params;
  const project = await getProject(Number(id));
  if (!project) notFound();
  const { respondents, levels } = await getProjectResults(project.id);
  const r = respondents.find((x) => x.id === Number(rid));
  if (!r) notFound();
  const group = levels.find((l) => l.id === r.level)?.stats;
  const s = r.score;
  const cat = CATEGORIES.find((c) => c.key === s.category)!;
  const scaleName = (k: string) => SCALES.find((x) => x.key === k)?.name ?? k;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link href={`/admin/projects/${project.id}/peserta`} className="mb-2 inline-flex items-center gap-1 text-sm text-muted hover:text-ink no-print">
            <ChevronLeft className="size-4" /> Daftar peserta
          </Link>
          <h2 className="text-xl font-bold tracking-tight">{r.name}</h2>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-2">
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2 rounded-full" style={{ background: LEVEL_COLOR[r.level] }} />
              {levelName(r.level)}
            </span>
            {r.position && <span>{r.position}</span>}
            {r.department && <span>{r.department}</span>}
            <span className="text-muted">Mengisi {fmtDate(r.created_at)}{r.source === "import" ? " · impor CSV" : ""}</span>
          </p>
          {(r.email || r.phone) && <p className="mt-1 text-xs text-muted">{[r.email, r.phone].filter(Boolean).join(" · ")}</p>}
        </div>
        <div className="flex gap-2 no-print">
          <PrintButton label="Cetak profil" />
          <form action={deleteRespondentAction}>
            <input type="hidden" name="projectId" value={project.id} />
            <input type="hidden" name="id" value={r.id} />
            <input type="hidden" name="back" value={`/admin/projects/${project.id}/peserta`} />
            <button className="btn-danger" title="Hapus peserta">
              <Trash2 className="size-4" /> Hapus
            </button>
          </form>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Persentil Total Skills" value={s.pct.total} sub={`Skor mentah ${s.raw.total} dari 185`} />
        <Stat label="Kategori skill inventory" value={cat.name} sub={cat.description} />
        <Stat
          label="Kekuatan / kelemahan"
          value={
            <span>
              {s.strength}
              <span className="text-lg font-semibold text-muted"> / {s.weakness}</span>
            </span>
          }
          sub="dari 23 item Task, People, Systems"
        />
      </div>

      <Card
        title="Profil persentil"
        description={
          <>
            Batang = persentil peserta. Garis tegak = persentil grup {levelName(r.level)} di proyek ini. Area latar: ≤ 33, 34–66, &gt; 66.
          </>
        }
      >
        <ProfileChart pct={s.pct} raw={s.raw} group={group?.pct} color={LEVEL_COLOR[r.level]} />
      </Card>

      <Card title="Jawaban per pernyataan" description="Tanda ✓ = jawaban sesuai nilai manajemen yang tepat; ✕ = tidak tepat." bodyClassName="p-0">
        <details className="group">
          <summary className="flex cursor-pointer items-center justify-between px-6 py-4 text-sm font-semibold text-primary no-print">
            Tampilkan 82 jawaban
            <span className="text-xs font-normal text-muted group-open:hidden">klik untuk membuka</span>
          </summary>
          <div className="overflow-x-auto border-t border-line">
            <table className="table-base">
              <thead>
                <tr>
                  <th className="w-10">#</th>
                  <th>Pernyataan</th>
                  <th>Skala</th>
                  <th>Jawaban</th>
                  <th className="text-center">Nilai</th>
                </tr>
              </thead>
              <tbody>
                {ITEMS.map((it, i) => {
                  const a = r.parsed[i];
                  const opt = ANSWER_OPTIONS.find((o) => o.value === a);
                  const c = s.cls[i];
                  return (
                    <tr key={it.no}>
                      <td className="tabular text-muted">{it.no}</td>
                      <td className="min-w-[320px] text-ink-2">
                        {it.id}
                        <div className="text-xs text-muted">Tepat: {appropriateSide(it.no) === "agree" ? "setuju" : "tidak setuju"}</div>
                      </td>
                      <td className="text-xs text-muted">{(SCALE_OF_ITEM[it.no] ?? []).map(scaleName).join(", ") || "—"}</td>
                      <td className="whitespace-nowrap">{opt ? opt.label : <span className="text-muted">—</span>}</td>
                      <td className="text-center font-semibold">
                        {c === 1 ? <span className="text-success">✓</span> : c === 2 ? <span className="text-danger">✕</span> : <span className="text-muted">·</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </details>
      </Card>
    </div>
  );
}

export default function RespondentPage({ params }: { params: Promise<{ id: string; rid: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Content params={params} />
    </Suspense>
  );
}
