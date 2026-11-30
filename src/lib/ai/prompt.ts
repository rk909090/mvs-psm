import "server-only";
import { createHash } from "node:crypto";
import { ITEMS, REVERSED, SCALES, SCALE_OF_ITEM, appropriateSide, type GroupStats, type Level } from "../mvs/engine";
import { SCALE_ITEMS } from "../mvs/data";

/** Bump when the prompt text changes so stored analyses are flagged as outdated. */
export const PROMPT_VERSION = "mvs-2026-11-30.2";

const list = (k: string) => (SCALE_ITEMS as Record<string, readonly number[]>)[k].join(", ");

/**
 * The method section is written only from what the instrument itself contains (the 82 statements,
 * which items form each scale, the keyed direction, the workbook's scoring and norm tables). The
 * source documents carry no theoretical background, so the model is told not to attribute one.
 */
const METHOD = `## Tentang instrumen — satu-satunya acuan metode
- Management Values Survey (MVS) berisi 82 pernyataan tentang konsep, nilai, dan praktik manajemen. Responden menjawab skala 5 titik: Sangat Setuju, Setuju, Netral, Tidak Setuju, Sangat Tidak Setuju. Responden dikelompokkan per level: Direktur (top management), Manager (middle management), Supervisor (penyelia / manajer lini pertama).
- Setiap pernyataan memiliki satu arah jawaban yang dianggap tepat oleh instrumen. Sebagian besar pernyataan berisi keyakinan manajerial yang keliru (jawaban tepat: tidak setuju). ${REVERSED.size} pernyataan berbentuk positif (jawaban tepat: setuju): ${[...REVERSED].join(", ")}. Setiap item diberi skor 1–5, dan 5 = jawaban paling tepat.
- Skala dan isinya (ringkasan dari pernyataan penyusunnya):
  - Task (item ${list("task")}): tanggung jawab atas hasil kerja unit, kejelasan harapan dan tenggat, tindak lanjut pekerjaan, keseimbangan kuantitas–kualitas, peran dalam pengendalian biaya.
  - People (item ${list("people")}): menghargai pendapat bawahan, keterbukaan informasi, keyakinan bahwa karyawan mau berkontribusi, perhatian dan komunikasi dengan bawahan, penghargaan terhadap individu.
  - Systems (item ${list("systems")}): penerimaan terhadap sistem, perencanaan, penjadwalan, pelaporan kinerja, dan penentuan kebutuhan tenaga kerja berbasis sistem.
  - Change (item ${list("change")}): sikap terhadap perubahan, kesediaan menjelaskan dan mengawal perubahan, keyakinan bahwa supervisor mampu memengaruhi keadaan.
  - Cooperation (item ${list("coop")}): kesadaran saling ketergantungan antarbagian, kesediaan bekerja sama lintas bagian, tidak defensif terhadap kesalahan, rasa memiliki perusahaan.
  - Total Skills = Task + People + Systems + Change + Cooperation (37 item) — ukuran utama nilai manajerial.
  - Climate (item ${list("climate")}): persepsi responden tentang iklim organisasi (dukungan dan respons manajemen, kerja sama antarbagian, ruang untuk perubahan). Ini persepsi terhadap lingkungan, bukan keterampilan pribadi. Sebagian itemnya juga termasuk Change dan Cooperation.
  - Frankness (item ${list("validity")}): skala validitas berisi pernyataan yang terlalu ideal (mis. "saya tidak pernah melempar tanggung jawab", "saya selalu bekerja sekeras-kerasnya"). Skor tinggi = menjawab lebih terus terang; skor rendah = cenderung menjawab ideal/defensif, sehingga skala lain perlu ditafsirkan lebih hati-hati.
- Skor mentah dikonversi ke persentil 0–99 memakai tabel norma bawaan instrumen. Persentil grup dihitung dari rata-rata skor mentah grup yang dibulatkan, bukan dari rata-rata persentil individu. Populasi asal norma tidak diketahui; jangan menyebut atau mengira-ngira populasi norma.
- Kategori Skill Inventory dari persentil Total Skills individu: Team Building (> 66), Functional (34–66), Survival (≤ 33).
- Value Matrix, dari 23 item Task + People + Systems: Kekuatan = persentase jawaban berskor 5; Kelemahan = persentase jawaban berskor 1–3. Skor 4 tidak dihitung di keduanya.
- "% tepat" per pernyataan = 100 − persentase jawaban berskor 1–3.`;

const RULES = `## Aturan penulisan
- Tulis dalam Bahasa Indonesia yang profesional, lugas, dan mudah dipahami manajemen klien.
- Gunakan hanya angka yang ada di data. Jangan menghitung ulang, menebak, atau mengarang angka, norma, penelitian, maupun kutipan.
- Jangan mengklaim MVS diturunkan dari teori atau tokoh tertentu. Implikasi boleh dijelaskan dengan bahasa manajemen umum.
- Ini analisis deskriptif tanpa uji statistik: jangan menyatakan "signifikan" dan jangan menyimpulkan sebab-akibat. Untuk grup kecil (n < 5), sebutkan bahwa hasilnya rapuh dan bisa berubah oleh satu orang.
- Data tidak memuat identitas individu; jangan membuat asumsi tentang orang tertentu.
- Sebut angka secukupnya untuk mendukung poin (mis. "persentil 34", "pernyataan 25: 41% tepat"). Jangan menyalin seluruh tabel.
- Format: Markdown sederhana — judul bagian "## ", subjudul "### ", paragraf, daftar "- " atau "1. ", dan **tebal** seperlunya. Jangan memakai tabel, tautan, atau HTML.`;

export function systemPrompt(guidance: string) {
  const extra = guidance.trim()
    ? `\n\n## Panduan interpretasi tambahan dari konsultan\nGunakan panduan berikut bila relevan. Panduan ini melengkapi, bukan menggantikan, definisi metode di atas.\n<panduan>\n${guidance.trim()}\n</panduan>`
    : "";
  return `Anda adalah konsultan pengembangan kepemimpinan yang menafsirkan hasil Management Values Survey (MVS) untuk laporan kepada manajemen perusahaan klien.\n\n${METHOD}\n\n${RULES}${extra}`;
}

type LevelData = { id: Level; name: string; n: number; stats: GroupStats };

const round = (v: number) => Math.round(v);
const scaleObj = (f: (k: (typeof SCALES)[number]["key"]) => number) => Object.fromEntries(SCALES.map((s) => [s.name, f(s.key)]));

function levelSummary(l: LevelData) {
  const s = l.stats;
  return {
    level: l.name,
    n: l.n,
    persentil: scaleObj((k) => s.pct[k]),
    rata_rata_skor_mentah: scaleObj((k) => Number(s.meanRaw[k].toFixed(1))),
    value_matrix: { kekuatan_persen: s.strength, kelemahan_persen: s.weakness },
    skill_inventory: {
      team_building: { orang: s.inventoryCount.teamBuilding, persen: round(s.inventory.teamBuilding * 100) },
      functional: { orang: s.inventoryCount.functional, persen: round(s.inventory.functional * 100) },
      survival: { orang: s.inventoryCount.survival, persen: round(s.inventory.survival * 100) },
    },
  };
}

const statementMeta = (i: number) => {
  const it = ITEMS[i];
  return {
    no: it.no,
    pernyataan: it.id,
    skala: (SCALE_OF_ITEM[it.no] ?? []).map((k) => SCALES.find((s) => s.key === k)!.name),
    jawaban_tepat: appropriateSide(it.no) === "agree" ? "setuju" : "tidak setuju",
  };
};

export const hashInput = (parts: unknown[]) => createHash("sha256").update(JSON.stringify([PROMPT_VERSION, ...parts])).digest("hex");

/** Analysis of one survey round (PRE or POST). Aggregates only — no names, e-mails or phone numbers. */
export function projectPrompt(p: { phase: string; title: string; total: number; levels: LevelData[] }) {
  const data = {
    tahap: p.phase,
    judul_survei: p.title,
    jumlah_responden: p.total,
    level: p.levels.map(levelSummary),
    pernyataan: ITEMS.map((_, i) => ({
      ...statementMeta(i),
      per_level: Object.fromEntries(
        p.levels.map((l) => {
          const st = l.stats.items[i];
          return [l.name, { persen_tepat: round(st.app), setuju: round(st.agree), netral: round(st.neutral), tidak_setuju: round(st.disagree) }];
        }),
      ),
    })),
  };
  const user = `Berikut data agregat hasil MVS tahap ${p.phase} (format JSON). Tulis analisis naratif dengan struktur persis seperti ini:

## Ringkasan eksekutif
3–5 kalimat: gambaran umum nilai manajerial organisasi dan pesan terpenting bagi manajemen.

## Gambaran per level
Satu paragraf untuk setiap level yang ada datanya: posisi Total Skills, skala terkuat dan terlemah, Value Matrix, dan komposisi Skill Inventory.

## Kekuatan utama
2–4 butir: skala atau pola jawaban yang sudah baik, sebutkan level mana.

## Area pengembangan prioritas
3–5 butir. Untuk setiap area sebutkan skala dan level yang terdampak, lalu rujuk 2–3 nomor pernyataan dengan % tepat terendah yang paling menjelaskannya, dan artikan keyakinan keliru apa yang tampak.

## Catatan validitas dan iklim
Tafsirkan Frankness (seberapa terus terang responden) dan Climate (persepsi iklim organisasi), serta pengaruhnya terhadap cara membaca hasil lainnya.

## Rekomendasi
4–6 butir konkret dan dapat dijalankan (topik pelatihan, coaching, atau intervensi organisasi), masing-masing menyebut level sasaran.

Panjang total 600–900 kata.

<data>
${JSON.stringify(data)}
</data>`;
  return { user, hash: hashInput([data]) };
}

/** PRE → POST comparison. Individual change is sent only as counts. */
export function comparePrompt(p: {
  pre: { title: string; total: number };
  post: { title: string; total: number };
  levels: { name: string; nPre: number; nPost: number; pre: GroupStats; post: GroupStats }[];
  matched: { total: number; improved: number; stable: number; declined: number; byLevel: Record<string, { membaik: number; stabil: number; menurun: number }>; transitions: Record<string, number> };
  itemsAll: { pre: GroupStats; post: GroupStats } | null;
}) {
  const data = {
    pre: { judul_survei: p.pre.title, jumlah_responden: p.pre.total },
    post: { judul_survei: p.post.title, jumlah_responden: p.post.total },
    level: p.levels.map((l) => ({
      level: l.name,
      n_pre: l.nPre,
      n_post: l.nPost,
      persentil: Object.fromEntries(SCALES.map((s) => [s.name, { pre: l.pre.pct[s.key], post: l.post.pct[s.key], perubahan: l.post.pct[s.key] - l.pre.pct[s.key] }])),
      value_matrix: {
        kekuatan_persen: { pre: l.pre.strength, post: l.post.strength },
        kelemahan_persen: { pre: l.pre.weakness, post: l.post.weakness },
      },
      skill_inventory_orang: {
        team_building: { pre: l.pre.inventoryCount.teamBuilding, post: l.post.inventoryCount.teamBuilding },
        functional: { pre: l.pre.inventoryCount.functional, post: l.post.inventoryCount.functional },
        survival: { pre: l.pre.inventoryCount.survival, post: l.post.inventoryCount.survival },
      },
    })),
    peserta_yang_sama: {
      jumlah: p.matched.total,
      keterangan: "Dicocokkan berdasarkan nama. Membaik/menurun = perubahan persentil Total Skills individu minimal 5 poin.",
      membaik: p.matched.improved,
      stabil: p.matched.stable,
      menurun: p.matched.declined,
      per_level: p.matched.byLevel,
      perpindahan_kategori: p.matched.transitions,
    },
    pernyataan_semua_level: p.itemsAll
      ? ITEMS.map((_, i) => ({
          ...statementMeta(i),
          persen_tepat_pre: round(p.itemsAll!.pre.items[i].app),
          persen_tepat_post: round(p.itemsAll!.post.items[i].app),
          perubahan: round(p.itemsAll!.post.items[i].app) - round(p.itemsAll!.pre.items[i].app),
        }))
      : [],
  };
  const user = `Berikut data agregat perbandingan hasil MVS sebelum (PRE) dan sesudah (POST) program pengembangan pada organisasi yang sama (format JSON). Tulis analisis naratif dengan struktur persis seperti ini:

## Ringkasan perubahan
3–5 kalimat: apakah nilai manajerial membaik, di level mana, dan seberapa besar.

## Perubahan per level
Satu paragraf untuk setiap level: Total Skills PRE → POST, skala dengan perubahan terbesar dan terkecil, Value Matrix, dan pergeseran Skill Inventory.

## Skala yang berkembang dan yang belum berubah
Butir-butir singkat: skala yang naik paling jelas, serta skala yang stagnan atau turun beserta levelnya.

## Perubahan pada pernyataan kunci
Rujuk beberapa nomor pernyataan dengan kenaikan dan penurunan % tepat terbesar, lalu artikan keyakinan manajerial apa yang bergeser.

## Catatan kehati-hatian
Sebutkan yang relevan dari data: n kecil, jumlah peserta PRE dan POST yang berbeda, perubahan Frankness yang memengaruhi cara membaca skala lain, kemungkinan efek pengukuran ulang, dan bahwa ini perbandingan deskriptif tanpa uji statistik.

## Rekomendasi tindak lanjut
4–6 butir konkret untuk tahap berikutnya, masing-masing menyebut level sasaran.

Panjang total 700–1000 kata.

<data>
${JSON.stringify(data)}
</data>`;
  return { user, hash: hashInput([data]) };
}
