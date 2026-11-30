import { Suspense } from "react";
import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { NewProjectForm } from "@/components/project-forms";
import { Card, PageHeader, Skeleton } from "@/components/ui";

export const metadata: Metadata = { title: "Proyek baru" };

async function Guard() {
  await requireUser();
  return <NewProjectForm />;
}

export default function NewProjectPage() {
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader eyebrow="Proyek baru" title="Buat survei untuk klien" description="Setelah dibuat, Anda akan mendapat tautan survei untuk dibagikan kepada peserta." />
      <Card>
        <Suspense fallback={<Skeleton className="h-96" />}>
          <Guard />
        </Suspense>
      </Card>
    </div>
  );
}
