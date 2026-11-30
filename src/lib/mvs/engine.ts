/**
 * MVS scoring engine.
 *
 * Re-implements the IMPAC "MVS II" workbook (sheets "calculation #1" and "calculation #2")
 * with its defects corrected:
 *  - item 14 is read from item 14 for every respondent (the workbook read item 25 for supervisors #2+);
 *  - appropriate / inappropriate percentages are not swapped for the positively-worded items;
 *  - every respondent of a level is counted (the workbook stopped at 301 supervisors);
 *  - group means are rounded half-up for every scale (the workbook truncated Total Skills and
 *    gave 0 for a Change mean of exactly 32).
 *
 * Answer coding (as on the paper response sheet): 1 = Sangat Setuju … 5 = Sangat Tidak Setuju.
 */
import { ITEMS, NORMS, REVERSED, SCALE_ITEMS } from "./data";

export const ITEM_COUNT = 82;

export type Level = 1 | 2 | 3;
export const LEVELS: { id: Level; name: string; short: string; description: string }[] = [
  { id: 1, name: "Direktur", short: "DIR", description: "Top management" },
  { id: 2, name: "Manager", short: "MGR", description: "Middle management" },
  { id: 3, name: "Supervisor", short: "SPV", description: "Penyelia / manajer lini pertama" },
];
export const levelName = (l: number) => LEVELS.find((x) => x.id === l)?.name ?? `Level ${l}`;

export type ScaleKey =
  | "total"
  | "task"
  | "people"
  | "systems"
  | "change"
  | "coop"
  | "climate"
  | "validity";

export const SCALES: { key: ScaleKey; name: string; nameId: string; description: string }[] = [
  { key: "total", name: "Total Skills", nameId: "Total Keterampilan", description: "Gabungan lima skala keterampilan manajerial (Task, People, Systems, Change, Cooperation)." },
  { key: "task", name: "Task", nameId: "Tugas", description: "Orientasi pada penyelesaian tugas, tanggung jawab atas hasil, dan tindak lanjut pekerjaan." },
  { key: "people", name: "People", nameId: "Manusia", description: "Kepedulian pada bawahan: mendengar, melibatkan, dan memberi pengakuan." },
  { key: "systems", name: "Systems", nameId: "Sistem", description: "Penerimaan terhadap sistem, perencanaan, pelaporan, dan pengendalian kerja." },
  { key: "change", name: "Change", nameId: "Perubahan", description: "Sikap terhadap perubahan dan kesiapan menjalankannya." },
  { key: "coop", name: "Cooperation", nameId: "Kerja Sama", description: "Kesediaan bekerja sama lintas bagian demi tujuan perusahaan." },
  { key: "climate", name: "Climate", nameId: "Iklim", description: "Persepsi terhadap iklim organisasi dan dukungan manajemen." },
  { key: "validity", name: "Frankness", nameId: "Keterusterangan", description: "Validitas: seberapa terus terang responden menilai dirinya (skor rendah = cenderung menjawab ideal)." },
];
export const SKILL_KEYS: ScaleKey[] = ["task", "people", "systems", "change", "coop"];

/** The 23 items used for the Strength / Weakness value matrix (Task + People + Systems). */
const MATRIX_ITEMS = [...SCALE_ITEMS.task, ...SCALE_ITEMS.people, ...SCALE_ITEMS.systems];

export const SCALE_OF_ITEM: Record<number, ScaleKey[]> = (() => {
  const m: Record<number, ScaleKey[]> = {};
  for (const [k, items] of Object.entries(SCALE_ITEMS)) {
    for (const i of items) (m[i] ??= []).push(k as ScaleKey);
  }
  return m;
})();

export { ITEMS, REVERSED };

/** Answers are stored as an 82-character string: "1".."5", or "0" for a skipped item. */
export type Answers = (number | null)[];

export function parseAnswers(s: string): Answers {
  return Array.from({ length: ITEM_COUNT }, (_, i) => {
    const v = Number(s[i]);
    return v >= 1 && v <= 5 ? v : null;
  });
}
export function serializeAnswers(a: Answers): string {
  return Array.from({ length: ITEM_COUNT }, (_, i) => {
    const v = a[i];
    return v && v >= 1 && v <= 5 ? String(v) : "0";
  }).join("");
}

export function percentile(scale: ScaleKey, raw: number): number {
  const table = NORMS[scale];
  const keys = Object.keys(table).map(Number);
  const max = Math.max(...keys);
  const min = Math.min(...keys);
  if (raw > max) return table[max];
  if (raw < min) return 0;
  return table[raw] ?? 0;
}

/** Excel INT(x + 0.5) for x ≥ 0. */
const roundHalfUp = (x: number) => Math.floor(x + 0.5);

export type Category = "teamBuilding" | "functional" | "survival";
export const CATEGORIES: { key: Category; name: string; range: string; description: string }[] = [
  { key: "teamBuilding", name: "Team Building", range: "> 66", description: "Nilai manajerial kuat; siap membangun dan memimpin tim." },
  { key: "functional", name: "Functional", range: "34–66", description: "Nilai manajerial memadai; perlu penguatan di area tertentu." },
  { key: "survival", name: "Survival", range: "≤ 33", description: "Nilai manajerial belum terbentuk; prioritas pengembangan." },
];
export const categoryOf = (totalPct: number): Category =>
  totalPct > 66 ? "teamBuilding" : totalPct > 33 ? "functional" : "survival";

export type PersonScore = {
  answered: number;
  raw: Record<ScaleKey, number>;
  pct: Record<ScaleKey, number>;
  category: Category;
  /** number of the 23 matrix items answered with the most appropriate response */
  strength: number;
  /** number of the 23 matrix items answered inappropriately (scored 1–3) */
  weakness: number;
  /** per item: 1 = appropriate (scored 5), 2 = inappropriate (scored 1–3), 0 = neither / skipped */
  cls: number[];
};

/** Score an item so that 5 is always the most appropriate answer; 0 when skipped. */
export function scored(item: number, answer: number | null): number {
  if (!answer) return 0;
  return REVERSED.has(item) ? 6 - answer : answer;
}

export function scorePerson(answers: Answers): PersonScore {
  const s = (item: number) => scored(item, answers[item - 1]);
  const raw = {} as Record<ScaleKey, number>;
  for (const k of Object.keys(SCALE_ITEMS) as Exclude<ScaleKey, "total">[]) {
    raw[k] = SCALE_ITEMS[k].reduce((acc, i) => acc + s(i), 0);
  }
  raw.total = SKILL_KEYS.reduce((acc, k) => acc + raw[k], 0);
  const pct = {} as Record<ScaleKey, number>;
  for (const k of Object.keys(raw) as ScaleKey[]) pct[k] = percentile(k, raw[k]);
  const cls = ITEMS.map((it) => {
    const v = s(it.no);
    return v === 5 ? 1 : v >= 1 && v <= 3 ? 2 : 0;
  });
  return {
    answered: answers.filter((a) => a !== null).length,
    raw,
    pct,
    category: categoryOf(pct.total),
    strength: MATRIX_ITEMS.filter((i) => cls[i - 1] === 1).length,
    weakness: MATRIX_ITEMS.filter((i) => cls[i - 1] === 2).length,
    cls,
  };
}

export type ItemStat = {
  /** % appropriate (100 − % inappropriate), as in the workbook */
  app: number;
  inapp: number;
  /** distribution of raw answers among those who answered the item */
  agree: number;
  neutral: number;
  disagree: number;
  answered: number;
};

export type GroupStats = {
  n: number;
  /** effective participant count: answered items / 82 (workbook column CG) */
  nEff: number;
  meanRaw: Record<ScaleKey, number>;
  pct: Record<ScaleKey, number>;
  inventory: Record<Category, number>; // proportions 0..1 of respondents
  inventoryCount: Record<Category, number>;
  strength: number; // %
  weakness: number; // %
  items: ItemStat[];
};

export function groupStats(people: { answers: Answers; score: PersonScore }[]): GroupStats | null {
  const n = people.length;
  if (!n) return null;
  const nEff = people.reduce((a, p) => a + p.score.answered, 0) / ITEM_COUNT;
  if (nEff <= 0) return null;
  const meanRaw = {} as Record<ScaleKey, number>;
  const pct = {} as Record<ScaleKey, number>;
  for (const sc of SCALES) {
    meanRaw[sc.key] = people.reduce((a, p) => a + p.score.raw[sc.key], 0) / nEff;
    pct[sc.key] = percentile(sc.key, roundHalfUp(meanRaw[sc.key]));
  }
  const inventoryCount = { teamBuilding: 0, functional: 0, survival: 0 } as Record<Category, number>;
  for (const p of people) inventoryCount[p.score.category]++;
  const inventory = {
    teamBuilding: inventoryCount.teamBuilding / n,
    functional: inventoryCount.functional / n,
    survival: inventoryCount.survival / n,
  };
  const strength = roundHalfUp((people.reduce((a, p) => a + p.score.strength, 0) / nEff / MATRIX_ITEMS.length) * 100);
  const weakness = roundHalfUp((people.reduce((a, p) => a + p.score.weakness, 0) / nEff / MATRIX_ITEMS.length) * 100);
  const items: ItemStat[] = ITEMS.map((it, idx) => {
    const inapp = (people.filter((p) => p.score.cls[idx] === 2).length / nEff) * 100;
    const ans = people.map((p) => p.answers[idx]).filter((a): a is number => a !== null);
    const c = ans.length || 1;
    return {
      app: 100 - inapp,
      inapp,
      agree: (ans.filter((a) => a <= 2).length / c) * 100,
      neutral: (ans.filter((a) => a === 3).length / c) * 100,
      disagree: (ans.filter((a) => a >= 4).length / c) * 100,
      answered: ans.length,
    };
  });
  return { n, nEff, meanRaw, pct, inventory, inventoryCount, strength, weakness, items };
}

/** The appropriate answer side for an item: positively-worded items should be agreed with. */
export const appropriateSide = (item: number): "agree" | "disagree" =>
  REVERSED.has(item) ? "agree" : "disagree";

export const ANSWER_OPTIONS = [
  { value: 1, label: "Sangat Setuju", short: "SS", en: "Strongly agree" },
  { value: 2, label: "Setuju", short: "S", en: "Agree" },
  { value: 3, label: "Netral", short: "N", en: "Undecided" },
  { value: 4, label: "Tidak Setuju", short: "TS", en: "Disagree" },
  { value: 5, label: "Sangat Tidak Setuju", short: "STS", en: "Strongly disagree" },
] as const;

/** Map an exported answer label (Indonesian or English form) to 1..5. */
export function answerFromLabel(label: string): number | null {
  const t = label.trim().toLowerCase();
  if (!t) return null;
  if (/^[1-5]$/.test(t)) return Number(t);
  const m = t.match(/\(([a-z]+)\)\s*$/);
  const code = m ? m[1] : t;
  const map: Record<string, number> = {
    ss: 1, sa: 1, "sangat setuju": 1, "strongly agree": 1,
    s: 2, a: 2, setuju: 2, agree: 2,
    n: 3, u: 3, tm: 3, netral: 3, undecided: 3, "tidak memberikan keputusan": 3,
    ts: 4, d: 4, "tidak setuju": 4, disagree: 4,
    sts: 5, sd: 5, "sangat tidak setuju": 5, "strongly disagree": 5,
  };
  return map[code] ?? null;
}
