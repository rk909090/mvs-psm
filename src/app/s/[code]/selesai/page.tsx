import { Suspense } from "react";
import type { Metadata } from "next";
import { CheckCircle2 } from "lucide-react";
import { Logo } from "@/components/ui";
import { ClearDraft } from "@/components/survey-flow";

export const metadata: Metadata = { title: "Terima kasih", robots: { index: false, follow: false } };

export default function DonePage({ params }: { params: Promise<{ code: string }> }) {
  return (
    <main className="grid min-h-dvh place-items-center px-4">
      <Suspense fallback={null}>
        <ClearDraftFromParams params={params} />
      </Suspense>
      <div className="card w-full max-w-md p-8 text-center shadow-pop">
        <div className="mx-auto mb-5 grid size-14 place-items-center rounded-full bg-success-soft text-success">
          <CheckCircle2 className="size-7" />
        </div>
        <h1 className="text-xl font-bold tracking-tight">Terima kasih!</h1>
        <p className="mt-2 text-sm text-ink-2">
          Jawaban Anda sudah kami terima. Terima kasih atas waktu dan kejujuran Anda dalam mengisi survei ini.
        </p>
        <p className="mt-1 text-xs italic text-muted">Thank you for your time and participation.</p>
        <div className="mt-8 flex justify-center opacity-80">
          <Logo />
        </div>
      </div>
    </main>
  );
}

async function ClearDraftFromParams({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return <ClearDraft code={code} />;
}
