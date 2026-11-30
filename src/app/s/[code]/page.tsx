import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Lock } from "lucide-react";
import { getProjectByCode } from "@/lib/data";
import { ITEMS } from "@/lib/mvs/engine";
import { Logo, Skeleton } from "@/components/ui";
import { SurveyFlow } from "@/components/survey-flow";

export const metadata: Metadata = { title: "Survei", robots: { index: false, follow: false } };

async function Content({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const project = await getProjectByCode(code);
  if (!project) notFound();
  if (project.status !== "open") {
    return (
      <div className="card mx-auto max-w-lg p-8 text-center">
        <div className="mx-auto mb-4 grid size-12 place-items-center rounded-2xl bg-surface-3 text-muted">
          <Lock className="size-6" />
        </div>
        <h1 className="text-lg font-bold">Survei sudah ditutup</h1>
        <p className="mt-1.5 text-sm text-ink-2">
          Survei {project.title} untuk {project.company} tidak lagi menerima jawaban. Hubungi penyelenggara bila Anda merasa ini keliru.
        </p>
      </div>
    );
  }
  return <SurveyFlow code={project.code} company={project.company} title={project.title} items={ITEMS} />;
}

export default function SurveyPage({ params }: { params: Promise<{ code: string }> }) {
  return (
    <div className="min-h-dvh">
      <header className="border-b border-line bg-surface/80 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3">
          <Logo />
          <span className="text-xs font-medium text-muted">Human Plus Indonesia</span>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-6 sm:py-10">
        <Suspense fallback={<Skeleton className="h-96" />}>
          <Content params={params} />
        </Suspense>
      </main>
    </div>
  );
}
