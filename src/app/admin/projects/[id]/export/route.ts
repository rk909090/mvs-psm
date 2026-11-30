import { getCurrentUser } from "@/lib/auth";
import { getProject, getProjectResults } from "@/lib/data";
import { toCsv } from "@/lib/csv";
import { CATEGORIES, ITEMS, SCALES, levelName } from "@/lib/mvs/engine";

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!(await getCurrentUser())) return new Response("Unauthorized", { status: 401 });
  const { id } = await ctx.params;
  const project = await getProject(Number(id));
  if (!project) return new Response("Not found", { status: 404 });
  const type = new URL(req.url).searchParams.get("type") ?? "scores";
  const { respondents, levels } = await getProjectResults(project.id);
  let rows: (string | number | null)[][];

  if (type === "raw") {
    rows = [
      ["Nama", "Email", "No. WA", "Jabatan", "Departemen", "Level", "Tanggal", ...ITEMS.map((i) => `${i.no}`)],
      ...respondents.map((r) => [
        r.name, r.email, r.phone, r.position, r.department, levelName(r.level), r.created_at.slice(0, 10),
        ...r.parsed.map((a) => a ?? ""),
      ]),
    ];
  } else if (type === "summary") {
    const act = levels.filter((l) => l.stats);
    rows = [
      ["Ringkasan persentil per level"],
      ["Level", "n", ...SCALES.map((s) => s.name), "Kekuatan %", "Kelemahan %", ...CATEGORIES.map((c) => `${c.name} %`)],
      ...act.map((l) => [
        l.name, l.people.length, ...SCALES.map((s) => l.stats!.pct[s.key]), l.stats!.strength, l.stats!.weakness,
        ...CATEGORIES.map((c) => Math.round(l.stats!.inventory[c.key] * 100)),
      ]),
      [],
      ["Analisis item: % jawaban tepat / % setuju / % netral / % tidak setuju"],
      ["No", "Pernyataan", ...act.flatMap((l) => [`${l.short} % tepat`, `${l.short} % setuju`, `${l.short} % netral`, `${l.short} % tidak setuju`])],
      ...ITEMS.map((it, i) => [
        it.no, it.id,
        ...act.flatMap((l) => {
          const s = l.stats!.items[i];
          return [Math.round(s.app), Math.round(s.agree), Math.round(s.neutral), Math.round(s.disagree)];
        }),
      ]),
    ];
  } else {
    rows = [
      ["Nama", "Jabatan", "Departemen", "Level", ...SCALES.flatMap((s) => [`${s.name} mentah`, `${s.name} persentil`]), "Kategori", "Kekuatan (dari 23)", "Kelemahan (dari 23)"],
      ...respondents.map((r) => [
        r.name, r.position, r.department, levelName(r.level),
        ...SCALES.flatMap((s) => [r.score.raw[s.key], r.score.pct[s.key]]),
        CATEGORIES.find((c) => c.key === r.score.category)!.name, r.score.strength, r.score.weakness,
      ]),
    ];
  }
  const safe = project.company.replace(/[^\w\- ]+/g, "").trim().replace(/\s+/g, "_") || "proyek";
  return new Response(toCsv(rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="MVS_${safe}_${project.phase}_${type}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
