import "server-only";
import { createProject, getCompanyProjects, insertRespondent } from "./data";
import { companyKey } from "./company";
import { DEMO_COMPANY, generateDemo } from "./demo-generator";

export { DEMO_COMPANY };

/**
 * Inserts the demo company's PRE and POST surveys. A phase that already exists is left untouched,
 * so the demo never duplicates (the database also enforces one PRE and one POST per company).
 * Returns the PRE project id.
 */
export async function seedDemo(): Promise<{ preId: number; created: boolean }> {
  const existing = await getCompanyProjects(companyKey(DEMO_COMPANY));
  const has = (phase: "PRE" | "POST") => existing.find((p) => p.phase === phase);
  if (has("PRE") && has("POST")) return { preId: has("PRE")!.id, created: false };
  const rounds = generateDemo();
  let preId = has("PRE")?.id ?? 0;
  for (const phase of ["PRE", "POST"] as const) {
    if (has(phase)) continue;
    const id = await createProject({
      company: DEMO_COMPANY,
      title: `MVS ${phase} Leadership Program 2026`,
      phase,
      status: "closed",
      notes: "Data DUMMY untuk contoh tampilan PRE vs POST. Aman dihapus.",
      code: `demo-sja-${phase.toLowerCase()}-${Math.random().toString(36).slice(2, 8)}`,
    });
    if (phase === "PRE") preId = id;
    for (const r of rounds[phase]) {
      await insertRespondent({ projectId: id, name: r.name, position: r.title, department: r.dept, level: r.level, answers: r.answers.join(""), source: "import" });
    }
  }
  return { preId, created: true };
}
