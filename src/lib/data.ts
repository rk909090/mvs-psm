import "server-only";
import { randomBytes } from "node:crypto";
import { all, get, run, now } from "./db";
import {
  groupStats,
  parseAnswers,
  scorePerson,
  LEVELS,
  type Answers,
  type GroupStats,
  type Level,
  type PersonScore,
} from "./mvs/engine";

export type Project = {
  id: number;
  code: string;
  company: string;
  title: string;
  phase: "PRE" | "POST";
  status: "open" | "closed";
  notes: string | null;
  created_at: string;
  updated_at: string;
};

export type RespondentRow = {
  id: number;
  project_id: number;
  name: string;
  email: string | null;
  phone: string | null;
  position: string | null;
  department: string | null;
  level: Level;
  answers: string;
  source: string;
  created_at: string;
};

export type Respondent = RespondentRow & { parsed: Answers; score: PersonScore };

const num = <T extends { id: unknown }>(r: T) => ({ ...r, id: Number(r.id) });

export async function listProjects() {
  const projects = await all<Project>("SELECT * FROM projects ORDER BY created_at DESC");
  const counts = await all<{ project_id: number; level: number; c: number }>(
    "SELECT project_id, level, COUNT(*) AS c FROM respondents GROUP BY project_id, level",
  );
  return projects.map((p) => {
    const byLevel: Record<number, number> = { 1: 0, 2: 0, 3: 0 };
    for (const c of counts) if (Number(c.project_id) === Number(p.id)) byLevel[Number(c.level)] = Number(c.c);
    return { ...num(p), byLevel, total: byLevel[1] + byLevel[2] + byLevel[3] };
  });
}

export async function getProject(id: number) {
  const p = await get<Project>("SELECT * FROM projects WHERE id = ?", [id]);
  return p ? num(p) : undefined;
}

export async function getProjectByCode(code: string) {
  const p = await get<Project>("SELECT * FROM projects WHERE code = ?", [code]);
  return p ? num(p) : undefined;
}

function newCode() {
  // short, unambiguous, URL-safe
  const alphabet = "abcdefghjkmnpqrstuvwxyz23456789";
  const bytes = randomBytes(8);
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
}

export async function createProject(input: { company: string; title: string; phase: string; notes?: string }) {
  const t = now();
  const res = await run(
    "INSERT INTO projects (code, company, title, phase, status, notes, created_at, updated_at) VALUES (?, ?, ?, ?, 'open', ?, ?, ?)",
    [newCode(), input.company, input.title, input.phase === "POST" ? "POST" : "PRE", input.notes ?? null, t, t],
  );
  return res.insertId;
}

export async function updateProject(
  id: number,
  input: { company: string; title: string; phase: string; status: string; notes?: string },
) {
  await run(
    "UPDATE projects SET company = ?, title = ?, phase = ?, status = ?, notes = ?, updated_at = ? WHERE id = ?",
    [
      input.company,
      input.title,
      input.phase === "POST" ? "POST" : "PRE",
      input.status === "closed" ? "closed" : "open",
      input.notes ?? null,
      now(),
      id,
    ],
  );
}

export async function deleteProject(id: number) {
  await run("DELETE FROM respondents WHERE project_id = ?", [id]);
  await run("DELETE FROM projects WHERE id = ?", [id]);
}

export async function listRespondents(projectId: number): Promise<Respondent[]> {
  const rows = await all<RespondentRow>(
    "SELECT * FROM respondents WHERE project_id = ? ORDER BY level ASC, name ASC",
    [projectId],
  );
  return rows.map((r) => {
    const parsed = parseAnswers(String(r.answers));
    return {
      ...num(r),
      project_id: Number(r.project_id),
      level: Number(r.level) as Level,
      parsed,
      score: scorePerson(parsed),
    };
  });
}

export async function getRespondent(projectId: number, id: number): Promise<Respondent | undefined> {
  const r = await get<RespondentRow>("SELECT * FROM respondents WHERE project_id = ? AND id = ?", [projectId, id]);
  if (!r) return undefined;
  const parsed = parseAnswers(String(r.answers));
  return { ...num(r), project_id: Number(r.project_id), level: Number(r.level) as Level, parsed, score: scorePerson(parsed) };
}

export async function insertRespondent(input: {
  projectId: number;
  name: string;
  email?: string | null;
  phone?: string | null;
  position?: string | null;
  department?: string | null;
  level: Level;
  answers: string;
  source?: "form" | "import";
}) {
  const res = await run(
    "INSERT INTO respondents (project_id, name, email, phone, position, department, level, answers, source, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    [
      input.projectId,
      input.name,
      input.email || null,
      input.phone || null,
      input.position || null,
      input.department || null,
      input.level,
      input.answers,
      input.source ?? "form",
      now(),
    ],
  );
  await run("UPDATE projects SET updated_at = ? WHERE id = ?", [now(), input.projectId]);
  return res.insertId;
}

export async function setRespondentLevel(projectId: number, id: number, level: Level) {
  await run("UPDATE respondents SET level = ? WHERE project_id = ? AND id = ?", [level, projectId, id]);
}

export async function deleteRespondent(projectId: number, id: number) {
  await run("DELETE FROM respondents WHERE project_id = ? AND id = ?", [projectId, id]);
}

export type ProjectResults = {
  respondents: Respondent[];
  levels: { id: Level; name: string; short: string; people: Respondent[]; stats: GroupStats | null }[];
};

export async function getProjectResults(projectId: number): Promise<ProjectResults> {
  const respondents = await listRespondents(projectId);
  return {
    respondents,
    levels: LEVELS.map((l) => {
      const people = respondents.filter((r) => r.level === l.id);
      return {
        ...l,
        people,
        stats: groupStats(people.map((p) => ({ answers: p.parsed, score: p.score }))),
      };
    }),
  };
}

export async function dashboardTotals() {
  const p = await get<{ c: number }>("SELECT COUNT(*) AS c FROM projects");
  const o = await get<{ c: number }>("SELECT COUNT(*) AS c FROM projects WHERE status = 'open'");
  const r = await get<{ c: number }>("SELECT COUNT(*) AS c FROM respondents");
  return { projects: Number(p?.c ?? 0), open: Number(o?.c ?? 0), respondents: Number(r?.c ?? 0) };
}
