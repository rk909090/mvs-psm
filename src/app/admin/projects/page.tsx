import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { FolderKanban, Plus } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { listProjects } from "@/lib/data";
import { EmptyState, PageHeader, PageSkeleton } from "@/components/ui";
import { ProjectList } from "@/components/project-list";
import { DemoButton } from "@/components/demo-button";
import { DEMO_COMPANY } from "@/lib/demo-generator";

export const metadata: Metadata = { title: "Proyek" };

async function Content() {
  await requireUser();
  const projects = await listProjects();
  const hasDemo = projects.some((p) => p.company === DEMO_COMPANY);
  return (
    <>
      <PageHeader
        title="Proyek"
        description="Setiap proyek mewakili satu survei MVS untuk satu perusahaan klien."
        actions={
          <>
            {!hasDemo && <DemoButton />}
            <Link href="/admin/projects/new" className="btn-primary">
              <Plus className="size-4" /> Proyek baru
            </Link>
          </>
        }
      />
      {projects.length ? (
        <ProjectList projects={projects} />
      ) : (
        <EmptyState icon={<FolderKanban className="size-6" />} title="Belum ada proyek">
          Klik “Proyek baru” untuk memulai, atau “Muat data demo” untuk melihat contoh hasil PRE dan POST.
        </EmptyState>
      )}
    </>
  );
}

export default function ProjectsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Content />
    </Suspense>
  );
}
