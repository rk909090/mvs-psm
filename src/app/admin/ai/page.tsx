import { Suspense } from "react";
import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { DEFAULT_MODEL, EFFORTS, getAiConfig } from "@/lib/ai/config";
import { Card, PageHeader, PageSkeleton } from "@/components/ui";
import { AiSettingsForm } from "@/components/ai-settings-form";

export const metadata: Metadata = { title: "Analisis AI" };

async function Content() {
  await requireUser();
  const cfg = await getAiConfig();
  return (
    <>
      <PageHeader
        eyebrow="Pengaturan"
        title="Analisis AI"
        description="Penjelasan naratif hasil MVS dibuat oleh model AI melalui OpenRouter. Atur API key dan model di sini."
      />
      <div className="grid gap-6 xl:grid-cols-5">
        <Card className="xl:col-span-3" title="Koneksi OpenRouter">
          <AiSettingsForm
            keySource={cfg.keySource}
            keyHint={cfg.keyHint}
            keyUnreadable={cfg.keyUnreadable}
            model={cfg.model}
            effort={cfg.effort}
            efforts={EFFORTS}
            guidance={cfg.guidance}
            defaultModel={DEFAULT_MODEL}
          />
        </Card>
        <Card className="xl:col-span-2 xl:self-start" title="Cara kerja">
          <ul className="list-disc space-y-2 pl-5 text-sm text-ink-2">
            <li>Analisis tersedia di tab <strong>Ringkasan</strong> setiap proyek (PRE atau POST) dan di tab <strong>Perbandingan</strong>.</li>
            <li>AI hanya dipanggil saat tombol “Buat/Perbarui analisis” ditekan. Hasilnya disimpan, jadi membuka halaman tidak menimbulkan biaya.</li>
            <li>Yang dikirim hanya angka agregat per level dan per pernyataan. Nama, email, nomor WA, dan nama perusahaan tidak dikirim.</li>
            <li>Prompt menjelaskan metode MVS sesuai instrumen: skala dan itemnya, arah jawaban tepat, persentil norma, Value Matrix, dan Skill Inventory. AI diminta tidak mengarang angka atau teori.</li>
            <li>Biaya tergantung model dan effort. Untuk Claude Opus 5.5 (USD 4/20 per juta token input/output), satu analisis biasanya berbiaya beberapa sen hingga puluhan sen dolar; biaya sebenarnya ditampilkan di setiap analisis.</li>
          </ul>
        </Card>
      </div>
    </>
  );
}

export default function AiSettingsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Content />
    </Suspense>
  );
}
