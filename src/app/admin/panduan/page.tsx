import { Suspense } from "react";
import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { Card, PageHeader, PageSkeleton } from "@/components/ui";
import { CATEGORIES, REVERSED, SCALES } from "@/lib/mvs/engine";
import { SCALE_ITEMS } from "@/lib/mvs/data";

export const metadata: Metadata = { title: "Panduan skoring" };

function GuideContent() {
  const items = (k: string) => (k === "total" ? "Task + People + Systems + Change + Cooperation" : (SCALE_ITEMS as Record<string, readonly number[]>)[k].join(", "));
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Referensi" title="Panduan skoring MVS" description="Cara aplikasi ini menghitung hasil, sama dengan master Excel IMPAC MVS II (rev. 11/2006) dengan kesalahan rumusnya sudah diperbaiki." />
      <Card title="1 · Kode jawaban">
        <p className="text-sm text-ink-2">
          Sangat Setuju = 1, Setuju = 2, Netral = 3, Tidak Setuju = 4, Sangat Tidak Setuju = 5. Untuk {REVERSED.size} pernyataan berkalimat positif (
          {[...REVERSED].join(", ")}) skor dibalik (6 − jawaban), sehingga untuk semua pernyataan <strong>skor 5 = jawaban paling tepat</strong>.
        </p>
      </Card>
      <Card title="2 · Skala dan item" bodyClassName="p-0">
        <div className="overflow-x-auto">
          <table className="table-base">
            <thead>
              <tr>
                <th>Skala</th>
                <th>Item</th>
                <th>Makna</th>
              </tr>
            </thead>
            <tbody>
              {SCALES.map((s) => (
                <tr key={s.key}>
                  <td className="whitespace-nowrap font-semibold">
                    {s.name} <span className="font-normal text-muted">· {s.nameId}</span>
                  </td>
                  <td className="tabular text-ink-2">{items(s.key)}</td>
                  <td className="text-ink-2">{s.description}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <Card title="3 · Dari skor ke hasil">
        <ul className="list-disc space-y-2 pl-5 text-sm text-ink-2">
          <li><strong>Skor mentah</strong> = jumlah skor item dalam satu skala. Skor mentah dikonversi ke <strong>persentil</strong> (0–99) memakai tabel norma MVS.</li>
          <li><strong>Persentil grup</strong>: rata-rata skor mentah semua peserta dalam satu level dibulatkan, lalu dikonversi dengan tabel norma yang sama.</li>
          <li><strong>Value Matrix</strong>: dari 23 item Task, People, dan Systems, dihitung persentase jawaban paling tepat (skor 5 = kekuatan) dan jawaban tidak tepat (skor 1–3 = kelemahan). Skor 4 tidak dihitung di keduanya.</li>
          <li><strong>Skill Inventory</strong> memakai persentil Total Skills individu: {CATEGORIES.map((c) => `${c.name} (${c.range})`).join(", ")}.</li>
          <li><strong>Analisis item</strong>: % tepat = 100 − % jawaban tidak tepat (skor 1–3). Distribusi Setuju / Netral / Tidak setuju dihitung dari jawaban asli peserta.</li>
        </ul>
      </Card>
      <Card title="4 · Perbaikan dibanding master Excel">
        <ul className="list-disc space-y-2 pl-5 text-sm text-ink-2">
          <li>Item 14 Supervisor kini dibaca dari jawaban item 14. Di Excel, mulai supervisor kedua yang terbaca justru jawaban item 25.</li>
          <li>Persentase tepat/tidak tepat di Analisis Item tidak lagi tertukar untuk 14 pernyataan positif.</li>
          <li>Semua peserta dihitung tanpa batas. Di Excel, rata-rata hanya memakai 301 supervisor pertama dan nama mulai bergeser sejak orang ke-176.</li>
          <li>Pembulatan rata-rata grup konsisten (bulat ke atas mulai 0,5) untuk semua skala.</li>
          <li>Proporsi Skill Inventory dihitung dari jumlah orang, sehingga totalnya selalu 100%.</li>
        </ul>
      </Card>
    </div>
  );
}

async function Guard() {
  await requireUser();
  return <GuideContent />;
}

export default function GuidePage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Guard />
    </Suspense>
  );
}
