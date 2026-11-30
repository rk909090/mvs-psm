import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Download, Link2, Users } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getProject, getProjectResults } from "@/lib/data";
import { CATEGORIES, SCALES } from "@/lib/mvs/engine";
import { Card, EmptyState, LevelTag, PageSkeleton, Skeleton } from "@/components/ui";
import { AnalysisSection } from "@/components/analysis-section";
import { InventoryBar, LEVEL_COLOR, Legend, ScaleChart, SkillInventoryChart, ValueMatrixChart } from "@/components/charts";
import { PrintButton } from "@/components/print-button";

function pctTone(v: number) {
  if (v > 66) return "bg-[var(--band-3)] text-ink font-semibold";
  if (v > 33) return "bg-[var(--band-2)] text-ink";
  return "text-ink-2";
}

async function Content({ params }: { params: Promise<{ id: string }> }) {
  await requireUser();
  const { id } = await params;
  const project = await getProject(Number(id));
  if (!project) notFound();
  const { respondents, levels } = await getProjectResults(project.id);
  const active = levels.filter((l) => l.stats);

  if (!respondents.length) {
    return (
      <EmptyState
        icon={<Users className="size-6" />}
        title="Belum ada responden"
        action={
          <Link href={`/admin/projects/${project.id}/pengaturan`} className="btn-primary">
            <Link2 className="size-4" /> Ambil tautan survei
          </Link>
        }
      >
        Bagikan tautan survei kepada peserta, atau impor data dari file CSV. Hasil analisis akan muncul otomatis di sini.
      </EmptyState>
    );
  }

  const legend = active.map((l) => ({ name: l.name, color: LEVEL_COLOR[l.id], note: `n=${l.people.length}` }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="grid flex-1 grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="card px-4 py-3">
            <div className="text-xs font-medium text-muted">Total responden</div>
            <div className="text-2xl font-bold tracking-tight">{respondents.length}</div>
          </div>
          {levels.map((l) => (
            <div key={l.id} className="card px-4 py-3">
              <div className="flex items-center gap-1.5 text-xs font-medium text-muted">
                <span className="size-2 rounded-full" style={{ background: LEVEL_COLOR[l.id] }} />
                {l.name}
              </div>
              <div className="text-2xl font-bold tracking-tight">{l.people.length}</div>
            </div>
          ))}
        </div>
        <div className="flex gap-2 no-print">
          <a href={`/admin/projects/${project.id}/export?type=scores`} className="btn-secondary">
            <Download className="size-4" /> Ekspor skor
          </a>
          <PrintButton />
        </div>
      </div>

      <Suspense fallback={<Skeleton className="h-40" />}>
        <AnalysisSection scope="project" projectId={project.id} title={`Analisis naratif hasil ${project.phase} (AI)`} />
      </Suspense>

      <Card
        title="Appropriate Response · persentil per skala"
        description="Rata-rata skor mentah tiap level dibulatkan, lalu dikonversi ke persentil norma MVS (0–99). Makin tinggi makin sesuai nilai manajemen yang tepat."
        actions={<Legend series={legend} />}
      >
        <ScaleChart levels={levels} />
        <div className="mt-6 overflow-x-auto rounded-xl border border-line">
          <table className="table-base">
            <thead>
              <tr>
                <th>Level</th>
                <th className="text-right">n</th>
                {SCALES.map((s) => (
                  <th key={s.key} className="text-right">
                    {s.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {active.map((l) => (
                <tr key={l.id}>
                  <td>
                    <LevelTag level={l.id} name={l.name} />
                  </td>
                  <td className="text-right tabular text-ink-2">{l.people.length}</td>
                  {SCALES.map((s) => (
                    <td key={s.key} className="text-right tabular">
                      <span className={`inline-block min-w-9 rounded-md px-1.5 py-0.5 text-center ${pctTone(l.stats!.pct[s.key])}`}>{l.stats!.pct[s.key]}</span>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-muted">
          Sorotan: persentil &gt; 66 (kuat) dan 34–66 (memadai). Climate dan Frankness bukan bagian dari Total Skills.
        </p>
      </Card>

      <Card
        title="Value Matrix"
        description="Dari 23 item Task, People, dan Systems: persentase jawaban paling tepat (skor 5 = kekuatan) dibandingkan jawaban tidak tepat (skor 1–3 = kelemahan)."
      >
        <div className="grid items-center gap-6 md:grid-cols-[minmax(0,1fr)_280px]">
          <div className="mx-auto w-full max-w-[620px]">
            <ValueMatrixChart levels={levels} />
          </div>
          <div className="space-y-3">
            {active.map((l) => {
              const s = l.stats!;
              const gap = s.weakness - s.strength;
              return (
                <div key={l.id} className="rounded-xl border border-line bg-surface-2 p-3.5">
                  <LevelTag level={l.id} name={l.name} />
                  <div className="mt-2 grid grid-cols-2 gap-2 text-xs text-muted">
                    <div>
                      Kekuatan
                      <div className="text-lg font-bold tabular text-ink">{s.strength}%</div>
                    </div>
                    <div>
                      Kelemahan
                      <div className="text-lg font-bold tabular text-ink">{s.weakness}%</div>
                    </div>
                  </div>
                  <p className="mt-1.5 text-xs text-ink-2">
                    {gap > 0 ? `Jawaban tidak tepat ${gap} poin lebih banyak daripada jawaban paling tepat.` : `Jawaban paling tepat ${-gap} poin lebih banyak daripada jawaban tidak tepat.`}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </Card>

      <Card
        title="Skill Inventory"
        description="Setiap titik adalah satu peserta pada persentil Total Skills-nya. Arahkan kursor ke titik untuk melihat nama."
      >
        <SkillInventoryChart
          levels={levels.map((l) => ({
            id: l.id,
            name: l.name,
            people: l.people.map((p) => ({ id: p.id, name: p.name, pct: p.score.pct.total })),
          }))}
        />
      </Card>

      <Card title="Skill Inventory · komposisi per level" description="Proporsi peserta pada tiap kategori berdasarkan persentil Total Skills individu.">
        <div className="space-y-4">
          {active.map((l) => (
            <div key={l.id} className="grid items-center gap-2 sm:grid-cols-[140px_1fr]">
              <LevelTag level={l.id} name={l.name} />
              <InventoryBar stats={l.stats!} />
            </div>
          ))}
        </div>
        <ul className="mt-5 grid gap-3 border-t border-line pt-4 text-xs sm:grid-cols-3">
          {CATEGORIES.map((c, i) => (
            <li key={c.key} className="flex gap-2.5">
              <span
                className="mt-0.5 inline-block size-3 shrink-0 rounded-[3px]"
                style={{ background: ["var(--cat-team)", "var(--cat-functional)", "var(--cat-survival)"][i] }}
              />
              <span>
                <span className="font-semibold text-ink">
                  {c.name} <span className="font-normal text-muted">(persentil {c.range})</span>
                </span>
                <span className="block text-ink-2">{c.description}</span>
              </span>
            </li>
          ))}
        </ul>
        <div className="mt-5 overflow-x-auto rounded-xl border border-line">
          <table className="table-base">
            <thead>
              <tr>
                <th>Level</th>
                {CATEGORIES.map((c) => (
                  <th key={c.key} className="text-right">
                    {c.name}
                  </th>
                ))}
                <th className="text-right">Kekuatan</th>
                <th className="text-right">Kelemahan</th>
              </tr>
            </thead>
            <tbody>
              {active.map((l) => (
                <tr key={l.id}>
                  <td>
                    <LevelTag level={l.id} name={l.name} />
                  </td>
                  {CATEGORIES.map((c) => (
                    <td key={c.key} className="text-right tabular">
                      {l.stats!.inventoryCount[c.key]} <span className="text-muted">({Math.round(l.stats!.inventory[c.key] * 100)}%)</span>
                    </td>
                  ))}
                  <td className="text-right tabular">{l.stats!.strength}%</td>
                  <td className="text-right tabular">{l.stats!.weakness}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

export default function ProjectSummaryPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Content params={params} />
    </Suspense>
  );
}
