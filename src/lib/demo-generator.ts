import { ITEMS, REVERSED } from "./mvs/data";
import type { Level } from "./mvs/engine";

/**
 * DUMMY demo data: one company measured before (PRE) and after (POST) a development programme,
 * same 48 participants in both rounds. A line-for-line port of scripts/generate-demo-prepost.mjs
 * with the same deterministic random sequence, so the data is identical to the demo CSV files.
 * Pure (no database access) so it can be checked outside the app.
 */
export const DEMO_COMPANY = "PT Sentosa Jaya Abadi (DEMO)";

type Person = { name: string; level: Level; dept: string; title: string; pre: number; post: number; frank: number; climate: number };
type Row = Person & { answers: number[] };

export function generateDemo(): { PRE: Row[]; POST: Row[] } {
  let state = 20261130;
  const rand = () => (state = (state * 1664525 + 1013904223) >>> 0) / 2 ** 32;
  const pick = <T,>(arr: T[]) => arr[Math.floor(rand() * arr.length)];
  const between = (a: number, b: number) => a + rand() * (b - a);

  const FIRST = ["Andi", "Budi", "Citra", "Dewi", "Eko", "Fajar", "Gita", "Hendra", "Indah", "Joko", "Kartika", "Lukman", "Maya", "Nanda", "Oki", "Putri", "Rizki", "Sari", "Teguh", "Umi", "Vina", "Wahyu", "Yusuf", "Zahra", "Agus", "Bayu", "Dian", "Fitri", "Hadi", "Intan", "Kevin", "Lina", "Meri", "Nur", "Rina", "Sigit", "Tono", "Wulan", "Yoga", "Ratna", "Dimas", "Ayu", "Bima", "Rangga", "Sinta", "Galih"];
  const LAST = ["Pratama", "Santoso", "Wijaya", "Saputra", "Lestari", "Hidayat", "Nugroho", "Kusuma", "Permana", "Siregar", "Harahap", "Wibowo", "Setiawan", "Rahmawati", "Purnomo", "Utami", "Gunawan", "Halim", "Sitompul", "Firmansyah"];
  const DEPTS = ["Produksi", "Keuangan", "HR & GA", "Marketing", "Penjualan", "Logistik", "Quality Control", "IT"];
  const plan: { level: Level; n: number; base: [number, number]; titles: string[] }[] = [
    { level: 1, n: 4, base: [0.6, 0.74], titles: ["Direktur Utama", "Direktur Operasional", "Direktur Keuangan", "Direktur Komersial"] },
    { level: 2, n: 12, base: [0.5, 0.68], titles: ["Manager"] },
    { level: 3, n: 32, base: [0.4, 0.62], titles: ["Supervisor", "Kepala Regu", "Koordinator"] },
  ];

  const used = new Set<string>();
  const people: Person[] = [];
  for (const g of plan) {
    for (let i = 0; i < g.n; i++) {
      let name: string;
      do name = `${pick(FIRST)} ${pick(LAST)}`;
      while (used.has(name));
      used.add(name);
      const dept = g.level === 1 ? "Direksi" : pick(DEPTS);
      const title = g.level === 1 ? g.titles[i] : `${pick(g.titles)} ${dept}`;
      const pre = between(...g.base);
      const r = rand();
      const delta = r < 0.1 ? between(-0.04, 0.02) : r < 0.18 ? between(0.02, 0.06) : between(0.08, 0.2);
      people.push({ name, level: g.level, dept, title, pre, post: Math.min(0.88, pre + delta), frank: between(0.2, 0.45), climate: between(0.15, 0.35) });
    }
  }

  const FRANKNESS_ITEMS = [18, 31, 37, 41, 47, 53, 65, 71];
  const CLIMATE_ONLY_ITEMS = [8, 44, 82];
  const answer = (item: number, p: number, frank: number, climate: number) => {
    const q = FRANKNESS_ITEMS.includes(item) ? frank : CLIMATE_ONLY_ITEMS.includes(item) ? climate : p;
    const w5 = q * q * 1.6;
    const w4 = q * 1.4;
    const w3 = 0.35;
    const w2 = (1 - q) * 1.3;
    const w1 = (1 - q) * (1 - q) * 0.9;
    const total = w5 + w4 + w3 + w2 + w1;
    let x = rand() * total;
    let scored = 5;
    for (const [v, w] of [[5, w5], [4, w4], [3, w3], [2, w2], [1, w1]] as const) {
      if ((x -= w) <= 0) {
        scored = v;
        break;
      }
    }
    return REVERSED.has(item) ? 6 - scored : scored;
  };

  const rounds = { PRE: [] as Row[], POST: [] as Row[] };
  for (const person of people) {
    rounds.PRE.push({ ...person, answers: ITEMS.map((it) => answer(it.no, person.pre, person.frank, person.climate)) });
    rounds.POST.push({ ...person, answers: ITEMS.map((it) => answer(it.no, person.post, person.frank + 0.04, person.climate + 0.08)) });
  }
  return rounds;
}
