// Generates realistic DUMMY MVS data for one company measured twice (PRE and POST a development
// programme), with the same participants in both rounds.
//
//   node scripts/generate-demo-prepost.mjs <outDir> [--seed-local]
//
// Writes two CSV files in the app's import format (Nama Lengkap, Jabatan, Departemen, Level,
// statements "1. ..." … "82. ..." answered with "Sangat Setuju (SS)" … "Sangat Tidak Setuju (STS)").
// With --seed-local it also inserts both projects into the local SQLite database.
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { ITEMS, REVERSED } from "../src/lib/mvs/data.ts";

const COMPANY = "PT Sentosa Jaya Abadi (DEMO)";
const LABELS = ["Sangat Setuju (SS)", "Setuju (S)", "Netral (N)", "Tidak Setuju (TS)", "Sangat Tidak Setuju (STS)"];
const LEVEL_NAME = { 1: "Direktur", 2: "Manager", 3: "Supervisor" };

// deterministic PRNG so the demo is reproducible
let state = 20261130;
const rand = () => ((state = (state * 1664525 + 1013904223) >>> 0) / 2 ** 32);
const pick = (arr) => arr[Math.floor(rand() * arr.length)];
const between = (a, b) => a + rand() * (b - a);

const FIRST = ["Andi", "Budi", "Citra", "Dewi", "Eko", "Fajar", "Gita", "Hendra", "Indah", "Joko", "Kartika", "Lukman", "Maya", "Nanda", "Oki", "Putri", "Rizki", "Sari", "Teguh", "Umi", "Vina", "Wahyu", "Yusuf", "Zahra", "Agus", "Bayu", "Dian", "Fitri", "Hadi", "Intan", "Kevin", "Lina", "Meri", "Nur", "Rina", "Sigit", "Tono", "Wulan", "Yoga", "Ratna", "Dimas", "Ayu", "Bima", "Rangga", "Sinta", "Galih"];
const LAST = ["Pratama", "Santoso", "Wijaya", "Saputra", "Lestari", "Hidayat", "Nugroho", "Kusuma", "Permana", "Siregar", "Harahap", "Wibowo", "Setiawan", "Rahmawati", "Purnomo", "Utami", "Gunawan", "Halim", "Sitompul", "Firmansyah"];
const DEPTS = ["Produksi", "Keuangan", "HR & GA", "Marketing", "Penjualan", "Logistik", "Quality Control", "IT"];

// participants: 4 directors, 12 managers, 32 supervisors
const plan = [
  { level: 1, n: 4, base: [0.6, 0.74], titles: ["Direktur Utama", "Direktur Operasional", "Direktur Keuangan", "Direktur Komersial"] },
  { level: 2, n: 12, base: [0.5, 0.68], titles: ["Manager"] },
  { level: 3, n: 32, base: [0.4, 0.62], titles: ["Supervisor", "Kepala Regu", "Koordinator"] },
];

const used = new Set();
const people = [];
for (const g of plan) {
  for (let i = 0; i < g.n; i++) {
    let name;
    do name = `${pick(FIRST)} ${pick(LAST)}`;
    while (used.has(name));
    used.add(name);
    const dept = g.level === 1 ? "Direksi" : pick(DEPTS);
    const title = g.level === 1 ? g.titles[i] : `${pick(g.titles)} ${dept}`;
    const pre = between(...g.base);
    // most improve after the programme; ~15% barely change, a few slip slightly
    const r = rand();
    const delta = r < 0.1 ? between(-0.04, 0.02) : r < 0.18 ? between(0.02, 0.06) : between(0.08, 0.2);
    people.push({ name, level: g.level, dept, title, pre, post: Math.min(0.88, pre + delta), frank: between(0.2, 0.45), climate: between(0.15, 0.35) });
  }
}

/**
 * Answer one item for a person with "appropriateness" p (0..1).
 * Draw a scored value (5 = most appropriate … 1 = least) then map it back to the raw answer.
 */
const FRANKNESS_ITEMS = [18, 31, 37, 41, 47, 53, 65, 71];
const CLIMATE_ONLY_ITEMS = [8, 44, 82]; // climate items that belong to no other scale

function answer(item, p, frank, climate) {
  // Frankness and climate-only items lean on their own traits so they don't simply track skill
  const q = FRANKNESS_ITEMS.includes(item) ? frank : CLIMATE_ONLY_ITEMS.includes(item) ? climate : p;
  const w5 = q * q * 1.6;
  const w4 = q * 1.4;
  const w3 = 0.35;
  const w2 = (1 - q) * 1.3;
  const w1 = (1 - q) * (1 - q) * 0.9;
  const total = w5 + w4 + w3 + w2 + w1;
  let x = rand() * total;
  let scored = 5;
  for (const [v, w] of [[5, w5], [4, w4], [3, w3], [2, w2], [1, w1]]) {
    if ((x -= w) <= 0) {
      scored = v;
      break;
    }
  }
  return REVERSED.has(item) ? 6 - scored : scored; // raw: 1 = Sangat Setuju … 5 = Sangat Tidak Setuju
}

const rounds = { PRE: [], POST: [] };
for (const person of people) {
  rounds.PRE.push({ ...person, answers: ITEMS.map((it) => answer(it.no, person.pre, person.frank, person.climate)) });
  rounds.POST.push({ ...person, answers: ITEMS.map((it) => answer(it.no, person.post, person.frank + 0.04, person.climate + 0.08)) });
}

const esc = (s) => (/[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
const outDir = process.argv[2] ?? ".";
mkdirSync(outDir, { recursive: true });
for (const [phase, rows] of Object.entries(rounds)) {
  const header = ["Nama Lengkap", "Jabatan", "Departemen", "Level", ...ITEMS.map((it) => `${it.no}. ${it.id}`)];
  const lines = [header, ...rows.map((r) => [r.name, r.title, r.dept, LEVEL_NAME[r.level], ...r.answers.map((a) => LABELS[a - 1])])];
  const file = path.join(outDir, `MVS_DEMO_SentosaJayaAbadi_${phase}.csv`);
  writeFileSync(file, "﻿" + lines.map((l) => l.map(esc).join(",")).join("\r\n"), "utf8");
  console.log(`wrote ${file} (${rows.length} respondents)`);
}

if (process.argv.includes("--seed-local")) {
  const { DatabaseSync } = await import("node:sqlite");
  const db = new DatabaseSync(process.env.SQLITE_PATH ?? "./data/mvs.sqlite");
  const now = new Date().toISOString();
  const companyKey = (s) => s.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim(); // same as src/lib/company.ts
  for (const [phase, rows] of Object.entries(rounds)) {
    const code = `demo-sja-${phase.toLowerCase()}-${Math.random().toString(36).slice(2, 6)}`;
    const p = db
      .prepare("INSERT INTO projects (code, company, company_key, title, phase, status, notes, created_at, updated_at) VALUES (?, ?, ?, ?, ?, 'closed', ?, ?, ?)")
      .run(code, COMPANY, companyKey(COMPANY), `MVS ${phase} Leadership Program 2026`, phase, "Data DUMMY untuk contoh tampilan PRE vs POST", now, now);
    const ins = db.prepare(
      "INSERT INTO respondents (project_id, name, email, phone, position, department, level, answers, source, created_at) VALUES (?, ?, NULL, NULL, ?, ?, ?, ?, 'import', ?)",
    );
    for (const r of rows) ins.run(Number(p.lastInsertRowid), r.name, r.title, r.dept, r.level, r.answers.join(""), now);
    console.log(`seeded local project ${phase} id=${p.lastInsertRowid}`);
  }
}
