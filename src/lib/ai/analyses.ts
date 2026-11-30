import "server-only";
import { createHash } from "node:crypto";
import { all, run, runInBackground, now } from "../db";
import { getProject, getProjectResults } from "../data";
import { CATEGORIES, groupStats } from "../mvs/engine";
import { getAiConfig } from "./config";
import { complete } from "./openrouter";
import { comparePrompt, projectPrompt, systemPrompt } from "./prompt";

export type Scope = "project" | "compare";

export type AnalysisRow = {
  id: number;
  scope: Scope;
  project_id: number;
  other_project_id: number | null;
  status: "pending" | "done" | "error";
  model: string | null;
  content: string | null;
  error: string | null;
  input_hash: string | null;
  cost: string | null;
  tokens_in: number | null;
  tokens_out: number | null;
  created_at: string;
  updated_at: string;
};

/** A pending run older than this is treated as stopped (e.g. the server restarted mid-request). */
const STALE_PENDING_MS = 8 * 60 * 1000;

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();
const catName = (k: string) => CATEGORIES.find((c) => c.key === k)?.name ?? k;

/** Builds the exact prompt for a target, or null when there is nothing to analyse yet. */
async function buildInput(scope: Scope, projectId: number, otherId: number | null) {
  const cfg = await getAiConfig();
  const system = systemPrompt(cfg.guidance);
  if (scope === "project") {
    const project = await getProject(projectId);
    if (!project) return null;
    const r = await getProjectResults(projectId);
    const levels = r.levels.filter((l) => l.stats).map((l) => ({ id: l.id, name: l.name, n: l.people.length, stats: l.stats! }));
    if (!levels.length) return null;
    const p = projectPrompt({ phase: project.phase, title: project.title, total: r.respondents.length, levels });
    return { cfg, system, user: p.user, hash: digest(p.hash, cfg.model, cfg.effort, cfg.guidance) };
  }
  if (!otherId) return null;
  const [pre, post] = await Promise.all([getProject(projectId), getProject(otherId)]);
  if (!pre || !post) return null;
  const [rPre, rPost] = await Promise.all([getProjectResults(pre.id), getProjectResults(post.id)]);
  const levels = rPost.levels
    .map((l) => ({ name: l.name, nPre: rPre.levels.find((x) => x.id === l.id)!.people.length, nPost: l.people.length, pre: rPre.levels.find((x) => x.id === l.id)!.stats, post: l.stats }))
    .filter((l): l is typeof l & { pre: NonNullable<typeof l.pre>; post: NonNullable<typeof l.post> } => Boolean(l.pre && l.post));
  if (!levels.length) return null;
  const preByName = new Map(rPre.respondents.map((x) => [norm(x.name), x]));
  const matched = { total: 0, improved: 0, stable: 0, declined: 0, byLevel: {} as Record<string, { membaik: number; stabil: number; menurun: number }>, transitions: {} as Record<string, number> };
  for (const p of rPost.respondents) {
    const b = preByName.get(norm(p.name));
    if (!b) continue;
    const d = p.score.pct.total - b.score.pct.total;
    const kind = d >= 5 ? "improved" : d <= -5 ? "declined" : "stable";
    matched.total++;
    matched[kind]++;
    const lvl = rPost.levels.find((l) => l.id === p.level)!.name;
    matched.byLevel[lvl] ??= { membaik: 0, stabil: 0, menurun: 0 };
    matched.byLevel[lvl][kind === "improved" ? "membaik" : kind === "declined" ? "menurun" : "stabil"]++;
    const t = `${catName(b.score.category)} → ${catName(p.score.category)}`;
    matched.transitions[t] = (matched.transitions[t] ?? 0) + 1;
  }
  const allPre = groupStats(rPre.respondents.map((x) => ({ answers: x.parsed, score: x.score })));
  const allPost = groupStats(rPost.respondents.map((x) => ({ answers: x.parsed, score: x.score })));
  const c = comparePrompt({
    pre: { title: pre.title, total: rPre.respondents.length },
    post: { title: post.title, total: rPost.respondents.length },
    levels,
    matched,
    itemsAll: allPre && allPost ? { pre: allPre, post: allPost } : null,
  });
  return { cfg, system, user: c.user, hash: digest(c.hash, cfg.model, cfg.effort, cfg.guidance) };
}

const digest = (...parts: string[]) => createHash("sha256").update(parts.join("\u0000")).digest("hex");

export async function getLatestAnalysis(scope: Scope, projectId: number, otherId: number | null) {
  const rows = await all<AnalysisRow>(
    `SELECT * FROM analyses WHERE scope = ? AND project_id = ? AND ${otherId ? "other_project_id = ?" : "other_project_id IS NULL"} ORDER BY id DESC LIMIT 1`,
    otherId ? [scope, projectId, otherId] : [scope, projectId],
  );
  const row = rows[0];
  if (!row) return null;
  const a = { ...row, id: Number(row.id) } as AnalysisRow;
  if (a.status === "pending" && Date.now() - new Date(a.updated_at).getTime() > STALE_PENDING_MS) {
    return { ...a, status: "error" as const, error: "Proses analisis terhenti sebelum selesai (mungkin server dimulai ulang). Silakan buat ulang." };
  }
  return a;
}

/** Most recent successful analysis, shown while a newer run is pending or after it failed. */
export async function getLastDoneAnalysis(scope: Scope, projectId: number, otherId: number | null) {
  const rows = await all<AnalysisRow>(
    `SELECT * FROM analyses WHERE scope = ? AND project_id = ? AND ${otherId ? "other_project_id = ?" : "other_project_id IS NULL"} AND status = 'done' ORDER BY id DESC LIMIT 1`,
    otherId ? [scope, projectId, otherId] : [scope, projectId],
  );
  return rows[0] ? ({ ...rows[0], id: Number(rows[0].id) } as AnalysisRow) : null;
}

/** Hash of the data the model would receive now — compare with the stored one to flag outdated analyses. */
export async function currentInputHash(scope: Scope, projectId: number, otherId: number | null) {
  return (await buildInput(scope, projectId, otherId))?.hash ?? null;
}

/**
 * Creates a pending row and returns a function that performs the model call and stores the result.
 * The caller runs that function after the response (next/server `after`) so slow generations
 * never hold the HTTP request open.
 */
export async function startAnalysis(scope: Scope, projectId: number, otherId: number | null, userId: number) {
  const latest = await getLatestAnalysis(scope, projectId, otherId);
  if (latest?.status === "pending") return { error: "Analisis sedang dibuat. Tunggu hingga selesai." };
  const input = await buildInput(scope, projectId, otherId);
  if (!input) return { error: "Belum ada data yang bisa dianalisis." };
  if (!input.cfg.apiKey) {
    return { error: input.cfg.keyUnreadable ? "API key tersimpan tidak bisa dibaca. Masukkan ulang di menu Analisis AI." : "API key OpenRouter belum diatur. Buka menu Analisis AI." };
  }
  const t = now();
  const r = await run(
    "INSERT INTO analyses (scope, project_id, other_project_id, status, model, input_hash, created_by, created_at, updated_at) VALUES (?, ?, ?, 'pending', ?, ?, ?, ?, ?)",
    [scope, projectId, otherId, input.cfg.model, input.hash, userId, t, t],
  );
  const id = r.insertId;
  const job = async () => {
    try {
      const out = await complete({ apiKey: input.cfg.apiKey!, model: input.cfg.model, effort: input.cfg.effort, system: input.system, user: input.user });
      await runInBackground("UPDATE analyses SET status = 'done', content = ?, model = ?, cost = ?, tokens_in = ?, tokens_out = ?, updated_at = ? WHERE id = ?", [
        out.text,
        out.model,
        out.cost === null ? null : String(out.cost),
        out.tokensIn,
        out.tokensOut,
        now(),
        id,
      ]);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      const friendly =
        e instanceof Error && e.name === "TimeoutError"
          ? "Waktu tunggu habis saat menunggu jawaban model."
          : e instanceof TypeError // fetch() network failure
            ? "Tidak bisa terhubung ke OpenRouter. Periksa koneksi internet server, lalu coba lagi."
            : msg;
      await runInBackground("UPDATE analyses SET status = 'error', error = ?, updated_at = ? WHERE id = ?", [friendly.slice(0, 1000), now(), id]);
    }
  };
  return { id, job };
}

