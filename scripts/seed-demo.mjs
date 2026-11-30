// Seeds a demo project with synthetic respondents into the local SQLite database.
// Usage: node scripts/seed-demo.mjs <synthetic.json>   (format: {data:{"1":[[first,last,{item:answer}]], "2":..., "3":...}})
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
const src = JSON.parse(readFileSync(process.argv[2], "utf8")).data;
const db = new DatabaseSync(process.env.SQLITE_PATH ?? "./data/mvs.sqlite");
const now = new Date().toISOString();
const companyKey = (s) => s.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim(); // same as src/lib/company.ts
const r = db.prepare("INSERT INTO projects (code, company, company_key, title, phase, status, notes, created_at, updated_at) VALUES (?, ?, ?, ?, 'PRE', 'open', ?, ?, ?)")
  .run("demo" + Math.random().toString(36).slice(2, 8), "PT Contoh Sejahtera (DEMO)", companyKey("PT Contoh Sejahtera (DEMO)"), "Management Values Survey 2026", "Data sintetis untuk uji coba", now, now);
const pid = Number(r.lastInsertRowid);
const ins = db.prepare("INSERT INTO respondents (project_id, name, email, phone, position, department, level, answers, source, created_at) VALUES (?, ?, NULL, NULL, ?, ?, ?, ?, 'import', ?)");
const pos = { 1: "Direktur", 2: "Manager", 3: "Supervisor" };
const depts = ["Produksi", "Keuangan", "HR", "Marketing", "Operasional", "IT"];
let k = 0;
for (const lvl of ["1", "2", "3"]) {
  for (const [f, l, a] of src[lvl]) {
    const ans = Array.from({ length: 82 }, (_, i) => a[String(i + 1)] ?? 0).join("");
    ins.run(pid, `Peserta ${lvl}-${f.slice(1)}`, `${pos[lvl]} ${depts[k % 6]}`, depts[k++ % 6], Number(lvl), ans, now);
  }
}
console.log("seeded project", pid, "with", k, "respondents");
