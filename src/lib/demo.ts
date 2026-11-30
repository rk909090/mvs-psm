import "server-only";
import { get, run, now } from "./db";
import { insertRespondent } from "./data";
import { DEMO_COMPANY, generateDemo } from "./demo-generator";

export { DEMO_COMPANY };

/** Inserts the demo PRE and POST projects unless they already exist. Returns the PRE project id. */
export async function seedDemo(): Promise<{ preId: number; created: boolean }> {
  const existing = await get<{ id: number }>("SELECT id FROM projects WHERE company = ? AND phase = 'PRE' ORDER BY id LIMIT 1", [DEMO_COMPANY]);
  if (existing) return { preId: Number(existing.id), created: false };
  const rounds = generateDemo();
  let preId = 0;
  for (const phase of ["PRE", "POST"] as const) {
    const t = now();
    const code = `demo-sja-${phase.toLowerCase()}-${Math.random().toString(36).slice(2, 8)}`;
    const p = await run(
      "INSERT INTO projects (code, company, title, phase, status, notes, created_at, updated_at) VALUES (?, ?, ?, ?, 'closed', ?, ?, ?)",
      [code, DEMO_COMPANY, `MVS ${phase} Leadership Program 2026`, phase, "Data DUMMY untuk contoh tampilan PRE vs POST. Aman dihapus.", t, t],
    );
    if (phase === "PRE") preId = p.insertId;
    for (const r of rounds[phase]) {
      await insertRespondent({ projectId: p.insertId, name: r.name, position: r.title, department: r.dept, level: r.level, answers: r.answers.join(""), source: "import" });
    }
  }
  return { preId, created: true };
}
