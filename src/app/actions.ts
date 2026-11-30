"use server";

import { timingSafeEqual } from "node:crypto";
import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { after } from "next/server";
import { DEFAULT_MODEL, deleteStoredKey, saveAiConfig } from "@/lib/ai/config";
import { AiError, checkKey } from "@/lib/ai/openrouter";
import { startAnalysis } from "@/lib/ai/analyses";
import { seedDemo } from "@/lib/demo";
import { companyKey } from "@/lib/company";
import {
  createUser,
  deleteUser,
  emailTaken,
  listUsers,
  endSession,
  findUserForLogin,
  hasUsers,
  requireUser,
  startSession,
  updatePassword,
  verifyPassword,
} from "@/lib/auth";
import { get } from "@/lib/db";
import {
  createProject,
  DuplicateProjectError,
  getCompanyProjects,
  renameCompany,
  deleteProject,
  deleteRespondent,
  getProject,
  getProjectByCode,
  insertRespondent,
  answeredNameKeys,
  createEmployee,
  deleteEmployee,
  EmployeeError,
  getEmployee,
  updateEmployee,
  setRespondentLevel,
  updateProject,
} from "@/lib/data";
import { ITEM_COUNT, answerFromLabel, serializeAnswers, type Level } from "@/lib/mvs/engine";
import { readTable, SheetError } from "@/lib/sheet";

export type FormState = { error?: string; ok?: string; fields?: Record<string, string> } | undefined;

const str = (fd: FormData, k: string, max = 190) => String(fd.get(k) ?? "").trim().slice(0, max);
const isEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);

/* ---------------- auth ---------------- */

export async function loginAction(_: FormState, fd: FormData): Promise<FormState> {
  const email = str(fd, "email");
  const password = String(fd.get("password") ?? "");
  const user = await findUserForLogin(email, password);
  if (!user) return { error: "Email atau kata sandi salah.", fields: { email } };
  await startSession(user.id);
  redirect("/admin");
}

export async function setupAction(_: FormState, fd: FormData): Promise<FormState> {
  if (await hasUsers()) redirect("/login");
  const name = str(fd, "name");
  const email = str(fd, "email");
  const password = String(fd.get("password") ?? "");
  const fields = { name, email };
  // On a public server the first-run page is protected by a one-time code (env SETUP_TOKEN).
  const expected = process.env.SETUP_TOKEN ?? "";
  if (expected) {
    const given = Buffer.from(String(fd.get("token") ?? "").trim());
    const want = Buffer.from(expected);
    if (given.length !== want.length || !timingSafeEqual(given, want)) {
      return { error: "Kode penyiapan salah.", fields };
    }
  }
  if (!name) return { error: "Nama wajib diisi.", fields };
  if (!isEmail(email)) return { error: "Format email tidak valid.", fields };
  if (password.length < 8) return { error: "Kata sandi minimal 8 karakter.", fields };
  const id = await createUser(name, email, password);
  await startSession(id);
  redirect("/admin");
}

export async function logoutAction() {
  await endSession();
  redirect("/login");
}

export async function changePasswordAction(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const current = String(fd.get("current") ?? "");
  const next = String(fd.get("next") ?? "");
  const row = await get<{ password_hash: string }>("SELECT password_hash FROM users WHERE id = ?", [user.id]);
  if (!row || !verifyPassword(current, row.password_hash)) return { error: "Kata sandi saat ini salah." };
  if (next.length < 8) return { error: "Kata sandi baru minimal 8 karakter." };
  await updatePassword(user.id, next);
  return { ok: "Kata sandi berhasil diubah." };
}

/* ---------------- user management (every user is a full administrator) ---------------- */

export async function addUserAction(_: FormState, fd: FormData): Promise<FormState> {
  await requireUser();
  const name = str(fd, "name");
  const email = str(fd, "email").toLowerCase();
  const password = String(fd.get("password") ?? "");
  const fields = { name, email };
  if (!name) return { error: "Nama wajib diisi.", fields };
  if (!isEmail(email)) return { error: "Format email tidak valid.", fields };
  if (password.length < 8) return { error: "Kata sandi awal minimal 8 karakter.", fields };
  if (await emailTaken(email)) return { error: "Email ini sudah terdaftar.", fields };
  await createUser(name, email, password);
  refresh();
  return { ok: `Pengguna ${name} berhasil ditambahkan. Berikan email dan kata sandi awal kepadanya secara pribadi.` };
}

export async function resetUserPasswordAction(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireUser();
  const id = Number(fd.get("id"));
  const password = String(fd.get("password") ?? "");
  if (id === me.id) return { error: "Untuk akun Anda sendiri, gunakan menu Akun." };
  if (password.length < 8) return { error: "Kata sandi baru minimal 8 karakter." };
  const exists = await get<{ id: number }>("SELECT id FROM users WHERE id = ?", [id]);
  if (!exists) return { error: "Pengguna tidak ditemukan." };
  await updatePassword(id, password);
  return { ok: "Kata sandi pengguna berhasil diganti." };
}

export async function deleteUserAction(fd: FormData) {
  const me = await requireUser();
  const id = Number(fd.get("id"));
  if (!id || id === me.id) return; // never delete yourself
  if ((await listUsers()).length <= 1) return; // keep at least one administrator
  await deleteUser(id);
  refresh();
}

/* ---------------- projects ---------------- */

/**
 * Create a survey. Two modes only:
 *  - "new":  a company that does not exist yet → its PRE survey;
 *  - "post": the POST survey of a company that already has a PRE (company name taken from the PRE).
 * A POST can therefore never exist without its PRE, and a company can never be entered twice.
 */
export async function createProjectAction(_: FormState, fd: FormData): Promise<FormState> {
  await requireUser();
  const mode = fd.get("mode") === "post" ? "post" : "new";
  const title = str(fd, "title") || "Management Values Survey";
  const notes = str(fd, "notes", 2000);
  if (mode === "new") {
    const company = str(fd, "company").replace(/\s+/g, " ");
    const fields = { mode, company, title, notes };
    if (!companyKey(company)) return { error: "Nama perusahaan wajib diisi.", fields };
    const existing = await getCompanyProjects(companyKey(company));
    if (existing.length) {
      const pre = existing.find((p) => p.phase === "PRE");
      return {
        error: `Perusahaan “${existing[0].company}” sudah terdaftar${pre && !existing.some((p) => p.phase === "POST") ? ". Untuk mengukur ulang, pilih “POST untuk perusahaan yang sudah ada”." : " dan sudah memiliki PRE dan POST."}`,
        fields,
      };
    }
    try {
      const id = await createProject({ company, title, phase: "PRE", notes });
      redirect(`/admin/projects/${id}/pengaturan?created=1`);
    } catch (e) {
      if (e instanceof DuplicateProjectError) return { error: `Perusahaan “${company}” baru saja didaftarkan oleh pengguna lain.`, fields };
      throw e;
    }
  }
  const preId = Number(fd.get("preId"));
  const pre = preId ? await getProject(preId) : undefined;
  const fields = { mode, preId: String(preId || ""), title, notes };
  if (!pre || pre.phase !== "PRE") return { error: "Pilih perusahaan yang sudah memiliki survei PRE.", fields };
  const siblings = await getCompanyProjects(pre.company_key || companyKey(pre.company));
  if (siblings.some((p) => p.phase === "POST")) return { error: `“${pre.company}” sudah memiliki survei POST.`, fields };
  try {
    const id = await createProject({ company: pre.company, title, phase: "POST", notes });
    redirect(`/admin/projects/${id}/pengaturan?created=1`);
  } catch (e) {
    if (e instanceof DuplicateProjectError) return { error: `“${pre.company}” sudah memiliki survei POST.`, fields };
    throw e;
  }
}

export async function updateProjectAction(_: FormState, fd: FormData): Promise<FormState> {
  await requireUser();
  const id = Number(fd.get("id"));
  const p = await getProject(id);
  if (!p) return { error: "Proyek tidak ditemukan." };
  const company = str(fd, "company").replace(/\s+/g, " ");
  if (!companyKey(company)) return { error: "Nama perusahaan wajib diisi." };
  const oldKey = p.company_key || companyKey(p.company);
  if (company !== p.company) {
    const newKey = companyKey(company);
    if (newKey !== oldKey) {
      const clash = await getCompanyProjects(newKey);
      if (clash.length) return { error: `Nama “${company}” sudah dipakai perusahaan lain (“${clash[0].company}”).` };
    }
    try {
      await renameCompany(oldKey, company); // PRE and POST keep the same company name
    } catch (e) {
      if (e instanceof DuplicateProjectError) return { error: e.message };
      throw e;
    }
  }
  await updateProject(id, { title: str(fd, "title") || "Management Values Survey", status: str(fd, "status"), notes: str(fd, "notes", 2000) });
  refresh();
  return { ok: company !== p.company ? "Perubahan tersimpan. Nama perusahaan diperbarui pada PRE dan POST." : "Perubahan tersimpan." };
}

export async function toggleProjectStatusAction(fd: FormData) {
  await requireUser();
  const id = Number(fd.get("id"));
  const p = await getProject(id);
  if (!p) return;
  await updateProject(id, { title: p.title, notes: p.notes, status: p.status === "open" ? "closed" : "open" });
  refresh();
}

export async function deleteProjectAction(fd: FormData) {
  await requireUser();
  const id = Number(fd.get("id"));
  const confirm = str(fd, "confirm");
  const p = await getProject(id);
  if (!p || confirm !== p.company) return;
  // a POST must never be left without its PRE
  if (p.phase === "PRE" && (await getCompanyProjects(p.company_key || companyKey(p.company))).some((x) => x.phase === "POST")) return;
  await deleteProject(id);
  redirect("/admin/projects");
}

/* ---------------- respondents ---------------- */

export async function deleteRespondentAction(fd: FormData) {
  await requireUser();
  const projectId = Number(fd.get("projectId"));
  await deleteRespondent(projectId, Number(fd.get("id")));
  const back = str(fd, "back", 300);
  if (back.startsWith("/admin/")) redirect(back);
  refresh();
}

export async function changeLevelAction(fd: FormData) {
  await requireUser();
  const level = Number(fd.get("level"));
  if (![1, 2, 3].includes(level)) return;
  await setRespondentLevel(Number(fd.get("projectId")), Number(fd.get("id")), level as Level);
  refresh();
}

/* ---------------- import (Excel/CSV exports of the old online form) ---------------- */

const LEVEL_WORDS: [RegExp, Level][] = [
  [/^(1|dir|direktur|director|executive|top)/i, 1],
  [/^(2|mgr|manager|manajer|mid)/i, 2],
  [/^(3|spv|supervisor|penyelia)/i, 3],
];

/** "1. Statement…", "1) …", "Q1", "P1", or a bare "1" → item number; anything else → 0. */
function itemNumber(h: string): number {
  const m = h.match(/^(\d{1,2})\s*[.,)]?\s/) ?? h.match(/^[qp]\s*(\d{1,2})$/i) ?? h.match(/^(\d{1,2})$/);
  const n = m ? Number(m[1]) : 0;
  return n >= 1 && n <= ITEM_COUNT ? n : 0;
}

export async function importCsvAction(_: FormState, fd: FormData): Promise<FormState> {
  await requireUser();
  const projectId = Number(fd.get("projectId"));
  const project = await getProject(projectId);
  if (!project) return { error: "Proyek tidak ditemukan." };
  const defaultLevel = Number(fd.get("defaultLevel")) as Level | 0;
  const file = fd.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "Pilih file Excel (.xlsx) atau CSV terlebih dahulu." };
  if (file.size > 5_000_000) return { error: "File terlalu besar (maks. 5 MB)." };
  let rows: string[][];
  try {
    rows = (await readTable(file)).rows;
  } catch (e) {
    if (e instanceof SheetError) return { error: e.message };
    throw e;
  }
  if (rows.length < 2) return { error: "File kosong atau tidak terbaca." };
  const header = rows[0].map((h) => String(h ?? "").trim());
  const find = (re: RegExp) => header.findIndex((h) => !itemNumber(h) && re.test(h));
  const nameCol = find(/^(nama( lengkap)?|name|full name)$/i);
  if (nameCol < 0) return { error: 'Kolom nama ("Nama Lengkap" atau "Name") tidak ditemukan di baris judul.' };
  const levelCol = find(/^level/i);
  const posCol = find(/^jabatan|^position|^title$/i);
  const deptCol = find(/^departemen|^department|^bagian/i);
  const emailCol = find(/email/i);
  const phoneCol = find(/^(no\.?\s*)?(wa\b|whatsapp|telepon|phone|hp\b)/i);
  // Exports of the newer system mark each row "Completed"; only when that convention is present are other statuses skipped.
  const isDone = (v: string) => /^(completed?|selesai|submitted|done)$/i.test(v.trim());
  const statusColRaw = find(/^status$/i);
  const statusCol = statusColRaw >= 0 && rows.slice(1).some((r) => isDone(String(r[statusColRaw] ?? ""))) ? statusColRaw : -1;
  const itemCols: number[] = Array(ITEM_COUNT).fill(-1);
  header.forEach((h, idx) => {
    const n = itemNumber(h);
    if (n && itemCols[n - 1] < 0) itemCols[n - 1] = idx;
  });
  const missing = itemCols.map((c, i) => (c < 0 ? i + 1 : 0)).filter(Boolean);
  if (missing.length) return { error: `Kolom pernyataan tidak lengkap. Tidak ditemukan: ${missing.slice(0, 10).join(", ")}${missing.length > 10 ? "…" : ""}.` };

  const already = await answeredNameKeys(projectId);
  let imported = 0;
  const skipped: string[] = [];
  const duplicates: string[] = [];
  for (const r of rows.slice(1)) {
    const cell = (c: number) => (c >= 0 ? String(r[c] ?? "").trim() : "");
    const name = cell(nameCol).replace(/\s+/g, " ");
    if (!name) continue;
    const status = cell(statusCol);
    if (statusCol >= 0 && !isDone(status)) {
      skipped.push(`${name} (status “${status || "kosong"}”)`);
      continue;
    }
    let level: Level | 0 = 0;
    if (levelCol >= 0) level = LEVEL_WORDS.find(([re]) => re.test(cell(levelCol)))?.[1] ?? 0;
    if (!level) level = defaultLevel;
    if (!level) {
      skipped.push(`${name} (level tidak diketahui)`);
      continue;
    }
    const answers = itemCols.map((c) => answerFromLabel(String(r[c] ?? "")));
    if (answers.filter((a) => a !== null).length < 41) {
      skipped.push(`${name} (jawaban < 50%)`);
      continue;
    }
    const key = companyKey(name);
    if (already.has(key)) {
      duplicates.push(name);
      continue;
    }
    await insertRespondent({
      projectId,
      name: name.slice(0, 190),
      email: cell(emailCol).slice(0, 190) || null,
      phone: cell(phoneCol).slice(0, 40) || null,
      position: cell(posCol).slice(0, 190) || null,
      department: cell(deptCol).slice(0, 190) || null,
      level,
      answers: serializeAnswers(answers),
      source: "import",
    });
    already.add(key);
    imported++;
  }
  refresh();
  const list = (xs: string[]) => `${xs.slice(0, 5).join("; ")}${xs.length > 5 ? `; dan ${xs.length - 5} lainnya` : ""}`;
  const notes = [
    duplicates.length ? `${duplicates.length} dilewati karena sudah ada di survei ini: ${list(duplicates)}.` : "",
    skipped.length ? `${skipped.length} dilewati: ${list(skipped)}.` : "",
  ]
    .filter(Boolean)
    .join(" ");
  if (!imported) return { error: `Tidak ada data baru yang diimpor. ${notes}`.trim() };
  return { ok: `${imported} responden berhasil diimpor dan tercatat di data karyawan ${project.company}. ${notes}`.trim() };
}

/* ---------------- employees (company level) ---------------- */

const employeeFields = (fd: FormData) => {
  const level = Number(fd.get("level"));
  return {
    name: str(fd, "name").replace(/\s+/g, " "),
    position: str(fd, "position") || null,
    level: [1, 2, 3].includes(level) ? (level as Level) : null,
    department: str(fd, "department") || null,
    phone: str(fd, "phone", 40) || null,
  };
};

/** The company (key) of the survey given in the form; employees are always checked against it. */
async function companyOfForm(fd: FormData) {
  const project = await getProject(Number(fd.get("projectId")));
  return project ? project.company_key || companyKey(project.company) : null;
}

export async function saveEmployeeAction(_: FormState, fd: FormData): Promise<FormState> {
  await requireUser();
  const company = await companyOfForm(fd);
  if (!company) return { error: "Proyek tidak ditemukan." };
  const f = employeeFields(fd);
  if (!f.name) return { error: "Nama karyawan wajib diisi." };
  const id = Number(fd.get("id")) || 0;
  try {
    if (id) {
      const e = await getEmployee(id);
      if (!e || e.company_key !== company) return { error: "Karyawan tidak ditemukan." };
      await updateEmployee(id, f);
    } else {
      await createEmployee(company, f);
    }
  } catch (e) {
    if (e instanceof EmployeeError) return { error: e.message };
    throw e;
  }
  refresh();
  return { ok: id ? `Data ${f.name} tersimpan.` : `${f.name} ditambahkan.` };
}

export async function deleteEmployeeAction(_: FormState, fd: FormData): Promise<FormState> {
  await requireUser();
  const company = await companyOfForm(fd);
  const e = await getEmployee(Number(fd.get("id")));
  if (!company || !e || e.company_key !== company) return { error: "Karyawan tidak ditemukan." };
  try {
    await deleteEmployee(e.id);
  } catch (err) {
    if (err instanceof EmployeeError) return { error: err.message };
    throw err;
  }
  refresh();
  return { ok: `${e.name} dihapus.` };
}

/* ---------------- public survey submission ---------------- */

export type SurveyResult = { error?: string } | undefined;

export async function submitSurveyAction(payload: {
  code: string;
  name: string;
  email: string;
  phone: string;
  position: string;
  department: string;
  level: number;
  answers: number[];
}): Promise<SurveyResult> {
  const project = await getProjectByCode(String(payload.code ?? ""));
  if (!project) return { error: "Survei tidak ditemukan." };
  if (project.status !== "open") return { error: "Survei ini sudah ditutup." };
  const name = String(payload.name ?? "").trim().slice(0, 190);
  const email = String(payload.email ?? "").trim().slice(0, 190);
  const position = String(payload.position ?? "").trim().slice(0, 190);
  const level = Number(payload.level);
  if (!name) return { error: "Nama lengkap wajib diisi." };
  if (!position) return { error: "Jabatan wajib diisi." };
  if (email && !isEmail(email)) return { error: "Format email tidak valid." };
  if (![1, 2, 3].includes(level)) return { error: "Pilih level jabatan." };
  const answers = Array.isArray(payload.answers) ? payload.answers.slice(0, ITEM_COUNT) : [];
  if (answers.length !== ITEM_COUNT || answers.some((a) => !(Number(a) >= 1 && Number(a) <= 5))) {
    return { error: "Semua 82 pernyataan wajib dijawab." };
  }
  await insertRespondent({
    projectId: project.id,
    name,
    email,
    phone: String(payload.phone ?? "").trim().slice(0, 40),
    position,
    department: String(payload.department ?? "").trim().slice(0, 190),
    level: level as Level,
    answers: serializeAnswers(answers.map(Number)),
  });
  redirect(`/s/${project.code}/selesai`);
}

/* ---------------- AI analysis (OpenRouter) ---------------- */

export async function saveAiSettingsAction(_: FormState, fd: FormData): Promise<FormState> {
  await requireUser();
  const apiKey = String(fd.get("apiKey") ?? "").trim();
  const model = str(fd, "model", 120) || DEFAULT_MODEL;
  const effort = str(fd, "effort", 10);
  const guidance = String(fd.get("guidance") ?? "").slice(0, 20000);
  if (apiKey) {
    // verify before storing so a typo never replaces a working key
    try {
      await checkKey(apiKey);
    } catch (e) {
      return { error: e instanceof AiError ? e.message : "API key tidak bisa diverifikasi ke OpenRouter." };
    }
  }
  await saveAiConfig({ apiKey: apiKey || undefined, model, effort, guidance });
  refresh();
  return { ok: apiKey ? "API key terverifikasi dan pengaturan tersimpan." : "Pengaturan tersimpan." };
}

export async function deleteAiKeyAction() {
  await requireUser();
  await deleteStoredKey();
  refresh();
}

export async function generateAnalysisAction(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const scope = fd.get("scope") === "compare" ? "compare" : "project";
  const projectId = Number(fd.get("projectId"));
  const otherId = scope === "compare" ? Number(fd.get("otherId")) || null : null;
  const started = await startAnalysis(scope, projectId, otherId, user.id);
  if ("error" in started) return { error: started.error };
  after(started.job); // the model call runs after this response, so a slow answer never times the request out
  refresh();
  return { ok: "Analisis sedang dibuat. Biasanya selesai dalam 1–3 menit; halaman ini akan diperbarui otomatis." };
}

/* ---------------- demo data ---------------- */

/** Creates the DUMMY PRE/POST demo company (once) and opens its comparison page. */
export async function seedDemoAction() {
  await requireUser();
  const { preId } = await seedDemo();
  redirect(`/admin/projects/${preId}/banding`);
}
