import { Suspense } from "react";
import { AnalysisSection } from "@/components/analysis-section";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, GitCompareArrows } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getProject, getProjectResults, listProjects, type Project, type ProjectResults } from "@/lib/data";
import { CATEGORIES, ITEMS, SCALES, groupStats, type GroupStats } from "@/lib/mvs/engine";
import { Card, EmptyState, LevelTag, PageSkeleton, Skeleton } from "@/components/ui";
import { InventoryBar, LEVEL_COLOR } from "@/components/charts";
import { Delta, GroupedDumbbellChart, PairBars, PrePostLegend } from "@/components/compare-charts";
import { PrintButton } from "@/components/print-button";
import { fmtDate } from "@/components/project-list";

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();
const catName = (k: string) => CATEGORIES.find((c) => c.key === k)?.name ?? k;

function Picker({ current, options, selected }: { current: Project; options: (Project & { total: number })[]; selected?: number }) {
  const same = options.filter((p) => norm(p.company) === norm(current.company));
  const rest = options.filter((p) => norm(p.company) !== norm(current.company));
  const label = (p: Project & { total: number }) => `${p.company} · ${p.phase} · ${p.title} (${p.total} responden)`;
  return (
    <form method="get" className="flex flex-col gap-2 sm:flex-row sm:items-end no-print">
      <div className="flex-1">
        <label className="label" htmlFor="dengan">
          Bandingkan {current.phase} ini dengan
        </label>
        <select id="dengan" name="dengan" className="input" defaultValue={selected ?? ""} required>
          <option value="" disabled>
            Pilih proyek pembanding…
          </option>
          {same.length > 0 && (
            <optgroup label="Perusahaan yang sama">
              {same.map((p) => (
                <option key={p.id} value={p.id}>
                  {label(p)}
                </option>
              ))}
            </optgroup>
          )}
          {rest.length > 0 && (
            <optgroup label="Proyek lain">
              {rest.map((p) => (
                <option key={p.id} value={p.id}>
                  {label(p)}
                </option>
              ))}
            </optgroup>
          )}
        </select>
      </div>
      <button className="btn-secondary">
        <GitCompareArrows className="size-4" /> Bandingkan
      </button>
    </form>
  );
}

async function Content({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ dengan?: string }> }) {
  await requireUser();
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const current = await getProject(Number(id));
  if (!current) notFound();
  const options = (await listProjects()).filter((p) => p.id !== current.id);
  const sameCompany = options.filter((p) => norm(p.company) === norm(current.company));
  const auto = sameCompany.find((p) => p.phase !== current.phase) ?? sameCompany[0];
  const otherId = Number(sp.dengan) || auto?.id;
  const other = otherId ? await getProject(otherId) : undefined;

  if (!other) {
    return (
      <div className="space-y-6">
        <Card>
          <Picker current={current} options={options} />
        </Card>
        <EmptyState icon={<GitCompareArrows className="size-6" />} title="Belum ada proyek pembanding">
          Buat proyek {current.phase === "PRE" ? "POST" : "PRE"} untuk {current.company} (nama perusahaan yang sama), lalu kumpulkan jawabannya. Pasangan akan dipilih
          otomatis di sini.
        </EmptyState>
      </div>
    );
  }

  // PRE first; when both have the same phase, the earlier project counts as "before"
  const [pre, post] =
    current.phase !== other.phase
      ? current.phase === "PRE"
        ? [current, other]
        : [other, current]
      : current.created_at <= other.created_at
        ? [current, other]
        : [other, current];
  const [rPre, rPost] = await Promise.all([getProjectResults(pre.id), getProjectResults(post.id)]);
  return <Comparison current={current} options={options} pre={pre} post={post} rPre={rPre} rPost={rPost} selected={other.id} />;
}

function Comparison({
  current,
  options,
  pre,
  post,
  rPre,
  rPost,
  selected,
}: {
  current: Project;
  options: (Project & { total: number })[];
  pre: Project;
  post: Project;
  rPre: ProjectResults;
  rPost: ProjectResults;
  selected: number;
}) {
  const levels = rPost.levels.map((l) => ({
    id: l.id,
    name: l.name,
    pre: rPre.levels.find((x) => x.id === l.id)!.stats,
    post: l.stats,
    nPre: rPre.levels.find((x) => x.id === l.id)!.people.length,
    nPost: l.people.length,
  }));
  const both = levels.filter((l): l is typeof l & { pre: GroupStats; post: GroupStats } => Boolean(l.pre && l.post));

  // individual change, matched by name
  const preByName = new Map(rPre.respondents.map((r) => [norm(r.name), r]));
  const pairs = rPost.respondents
    .map((p) => {
      const b = preByName.get(norm(p.name));
      return b ? { name: p.name, level: p.level, pre: b.score, post: p.score, delta: p.score.pct.total - b.score.pct.total } : null;
    })
    .filter((x): x is NonNullable<typeof x> => x !== null)
    .sort((a, b) => b.delta - a.delta);
  const improved = pairs.filter((p) => p.delta >= 5).length;
  const declined = pairs.filter((p) => p.delta <= -5).length;
  const stable = pairs.length - improved - declined;

  // item analysis over everyone (all levels)
  const allPre = groupStats(rPre.respondents.map((r) => ({ answers: r.parsed, score: r.score })));
  const allPost = groupStats(rPost.respondents.map((r) => ({ answers: r.parsed, score: r.score })));
  const itemChanges =
    allPre && allPost
      ? ITEMS.map((it, i) => ({ ...it, pre: allPre.items[i].app, post: allPost.items[i].app, d: allPost.items[i].app - allPre.items[i].app })).sort((a, b) => b.d - a.d)
      : [];
  const gains = itemChanges.filter((x) => x.d > 0).slice(0, 6);
  const drops = [...itemChanges].reverse().filter((x) => x.d < 0).slice(0, 6);

  return (
    <div className="space-y-6">
      <Card bodyClassName="p-5 sm:p-6 space-y-5">
        <div className="grid items-center gap-3 md:grid-cols-[1fr_auto_1fr]">
          {[pre, post].map((p, i) => (
            <div key={p.id} className={`rounded-xl border border-line p-4 ${i === 1 ? "md:order-3" : ""} ${p.id === current.id ? "bg-primary-soft" : "bg-surface-2"}`}>
              <div className="flex items-center gap-2">
                <span className="badge bg-surface text-ink">{i === 0 ? "PRE" : "POST"}</span>
                {p.id === current.id && <span className="text-xs text-muted">proyek ini</span>}
              </div>
              <Link href={`/admin/projects/${p.id}`} className="mt-2 block font-semibold text-ink hover:text-primary">
                {p.title}
              </Link>
              <div className="text-xs text-muted">
                {p.company} · dibuat {fmtDate(p.created_at)} · {(i === 0 ? rPre : rPost).respondents.length} responden
              </div>
            </div>
          ))}
          <ArrowRight className="mx-auto hidden size-5 text-muted md:order-2 md:block" />
        </div>
        <Picker current={current} options={options} selected={selected} />
        {pre.phase === post.phase && (
          <p className="rounded-xl bg-warning-soft px-3.5 py-2.5 text-sm text-warning-ink">
            Kedua proyek bertahap {pre.phase}. Proyek yang dibuat lebih dulu dianggap sebagai “sebelum”.
          </p>
        )}
      </Card>

      {!both.length ? (
        <EmptyState icon={<GitCompareArrows className="size-6" />} title="Tidak ada level yang bisa dibandingkan">
          Perbandingan butuh responden pada level yang sama di kedua proyek.
        </EmptyState>
      ) : (
        <>
          <div className="flex flex-wrap items-stretch gap-3">
            <div className="grid flex-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {both.map((l) => (
                <div key={l.id} className="card p-4">
                  <LevelTag level={l.id} name={l.name} />
                  <div className="mt-2 text-xs text-muted">Persentil Total Skills</div>
                  <div className="mt-0.5 flex items-baseline gap-2">
                    <span className="text-lg font-semibold tabular text-muted">{l.pre.pct.total}</span>
                    <ArrowRight className="size-3.5 self-center text-muted" />
                    <span className="text-2xl font-bold tabular text-ink">{l.post.pct.total}</span>
                    <Delta v={l.post.pct.total - l.pre.pct.total} />
                  </div>
                </div>
              ))}
              <div className="card p-4">
                <div className="text-sm font-medium text-ink">Peserta yang sama</div>
                <div className="mt-2 text-2xl font-bold tabular">{pairs.length}</div>
                <div className="mt-1 text-xs text-ink-2">
                  <span className="font-semibold text-success">{improved} membaik</span> · {stable} stabil ·{" "}
                  <span className="font-semibold text-danger">{declined} menurun</span>
                </div>
              </div>
            </div>
            <div className="flex items-start no-print">
              <PrintButton />
            </div>
          </div>

          <Suspense fallback={<Skeleton className="h-40" />}>
            <AnalysisSection scope="compare" projectId={pre.id} otherId={post.id} title="Analisis naratif perbandingan PRE → POST (AI)" />
          </Suspense>

          <Card
            title="Perubahan persentil per skala"
            description="Titik berongga = PRE, titik penuh = POST, untuk setiap level. Garis ke kanan berarti naik; makin panjang makin besar perubahannya."
            actions={<PrePostLegend />}
          >
            <div className="mx-auto max-w-[900px]">
              <GroupedDumbbellChart
                scales={SCALES.map((s) => ({ key: s.key, label: s.name, sub: s.nameId }))}
                levels={both.map((l) => ({
                  id: l.id,
                  short: l.name,
                  name: l.name,
                  color: LEVEL_COLOR[l.id],
                  values: Object.fromEntries(SCALES.map((s) => [s.key, { pre: l.pre.pct[s.key], post: l.post.pct[s.key] }])),
                }))}
              />
            </div>
            <div className="mt-4 flex flex-wrap gap-x-5 gap-y-1.5 border-t border-line pt-3 text-xs text-ink-2">
              {both.map((l) => (
                <span key={l.id} className="inline-flex items-center gap-1.5">
                  <span className="inline-block h-1 w-5 rounded-full" style={{ background: LEVEL_COLOR[l.id] }} />
                  {l.name} <span className="text-muted tabular">n {l.nPre} → {l.nPost}</span>
                </span>
              ))}
            </div>
          </Card>

          <Card title="Detail persentil: PRE → POST" bodyClassName="p-0">
            <div className="overflow-x-auto">
              <table className="table-base">
                <thead>
                  <tr>
                    <th>Skala</th>
                    {both.map((l) => (
                      <th key={l.id} className="text-right">
                        {l.name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {SCALES.map((s) => (
                    <tr key={s.key}>
                      <td className="whitespace-nowrap">
                        <span className="font-semibold">{s.name}</span> <span className="text-xs text-muted">{s.nameId}</span>
                      </td>
                      {both.map((l) => (
                        <td key={l.id} className="text-right whitespace-nowrap tabular">
                          <span className="text-muted">{l.pre.pct[s.key]}</span> → <span className="font-semibold text-ink">{l.post.pct[s.key]}</span>{" "}
                          <span className="ml-1 inline-block w-12 text-left">
                            <Delta v={l.post.pct[s.key] - l.pre.pct[s.key]} />
                          </span>
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <div className="grid gap-6 xl:grid-cols-2">
            <Card title="Value Matrix" description="Kekuatan (skor 5) sebaiknya naik, kelemahan (skor 1–3) sebaiknya turun.">
              <div className="space-y-5">
                {both.map((l) => (
                  <div key={l.id}>
                    <LevelTag level={l.id} name={l.name} />
                    <div className="mt-2 grid gap-4 sm:grid-cols-2">
                      <div>
                        <div className="mb-1 flex items-center justify-between text-xs text-ink-2">
                          Kekuatan <Delta v={l.post.strength - l.pre.strength} unit=" poin" />
                        </div>
                        <PairBars pre={l.pre.strength} post={l.post.strength} color={LEVEL_COLOR[l.id]} />
                      </div>
                      <div>
                        <div className="mb-1 flex items-center justify-between text-xs text-ink-2">
                          Kelemahan <Delta v={l.post.weakness - l.pre.weakness} unit=" poin" lowerIsBetter />
                        </div>
                        <PairBars pre={l.pre.weakness} post={l.post.weakness} color="var(--disagree)" />
                      </div>
                    </div>
                  </div>
                ))}
                <p className="text-xs text-muted">Panah mengikuti arah angka; warna hijau = membaik, merah = memburuk. Pada kelemahan, turun berarti membaik.</p>
              </div>
            </Card>
            <Card title="Skill Inventory" description="Komposisi Team Building / Functional / Survival sebelum dan sesudah.">
              <div className="space-y-5">
                {both.map((l) => (
                  <div key={l.id} className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <LevelTag level={l.id} name={l.name} />
                      <span className="text-xs text-ink-2">
                        Team Building {l.pre.inventoryCount.teamBuilding} → <span className="font-semibold text-ink">{l.post.inventoryCount.teamBuilding}</span>
                      </span>
                    </div>
                    <div className="grid grid-cols-[40px_1fr] items-center gap-2">
                      <span className="text-[10px] font-semibold text-muted">PRE</span>
                      <InventoryBar stats={l.pre} />
                      <span className="text-[10px] font-semibold text-muted">POST</span>
                      <InventoryBar stats={l.post} />
                    </div>
                  </div>
                ))}
                <ul className="flex flex-wrap gap-x-4 gap-y-1 border-t border-line pt-3 text-xs text-ink-2">
                  {[
                    ["var(--cat-team)", "Team Building (> 66)"],
                    ["var(--cat-functional)", "Functional (34–66)"],
                    ["var(--cat-survival)", "Survival (≤ 33)"],
                  ].map(([c, t]) => (
                    <li key={t} className="flex items-center gap-1.5">
                      <span className="size-2.5 rounded-[3px]" style={{ background: c }} /> {t}
                    </li>
                  ))}
                </ul>
              </div>
            </Card>
          </div>

          {(gains.length > 0 || drops.length > 0) && (
            <Card title="Pernyataan dengan perubahan terbesar" description="% jawaban tepat seluruh peserta (semua level), PRE dibandingkan POST.">
              <div className="grid gap-8 lg:grid-cols-2">
                {[
                  { title: "Paling membaik", list: gains },
                  { title: "Paling menurun", list: drops },
                ].map((g) => (
                  <div key={g.title}>
                    <h3 className="mb-3 text-sm font-semibold">{g.title}</h3>
                    {g.list.length ? (
                      <ol className="space-y-4">
                        {g.list.map((it) => (
                          <li key={it.no}>
                            <div className="flex items-start justify-between gap-3">
                              <p className="text-sm text-ink">
                                <span className="mr-1.5 font-semibold tabular text-muted">{it.no}.</span>
                                {it.id}
                              </p>
                              <Delta v={it.d} unit=" poin" />
                            </div>
                            <div className="mt-1.5">
                              <PairBars pre={it.pre} post={it.post} color="var(--primary)" />
                            </div>
                          </li>
                        ))}
                      </ol>
                    ) : (
                      <p className="text-sm text-muted">Tidak ada.</p>
                    )}
                  </div>
                ))}
              </div>
            </Card>
          )}

          <Card
            title={`Perubahan per peserta (${pairs.length} orang ada di kedua survei)`}
            description="Dicocokkan berdasarkan nama. Membaik / menurun = perubahan persentil Total Skills minimal 5 poin."
            bodyClassName="p-0"
          >
            {pairs.length ? (
              <div className="overflow-x-auto">
                <table className="table-base">
                  <thead>
                    <tr>
                      <th>Peserta</th>
                      <th>Level</th>
                      <th className="text-right">Total Skills</th>
                      <th className="text-right">Perubahan</th>
                      <th>Kategori</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pairs.map((p) => (
                      <tr key={p.name}>
                        <td className="font-semibold">{p.name}</td>
                        <td>
                          <LevelTag level={p.level} name={levels.find((l) => l.id === p.level)!.name} />
                        </td>
                        <td className="text-right whitespace-nowrap tabular">
                          <span className="text-muted">{p.pre.pct.total}</span> → <span className="font-semibold">{p.post.pct.total}</span>
                        </td>
                        <td className="text-right">
                          <Delta v={p.delta} />
                        </td>
                        <td className="whitespace-nowrap text-sm text-ink-2">
                          {catName(p.pre.category) === catName(p.post.category) ? (
                            catName(p.post.category)
                          ) : (
                            <>
                              {catName(p.pre.category)} → <span className="font-semibold text-ink">{catName(p.post.category)}</span>
                            </>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="px-6 py-8 text-sm text-muted">Tidak ada nama peserta yang sama di kedua survei.</p>
            )}
          </Card>
        </>
      )}
    </div>
  );
}

export default function ComparePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ dengan?: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Content params={params} searchParams={searchParams} />
    </Suspense>
  );
}
