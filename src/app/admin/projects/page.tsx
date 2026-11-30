import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { FolderKanban, Plus } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { listProjects } from "@/lib/data";
import { EmptyState, PageHeader, PageSkeleton } from "@/components/ui";
import { ProjectList } from "@/components/project-list";

export const metadata: Metadata = { title: "Proyek" };

async function Content() {
  await requireUser();
  const projects = await listProjects();
  return (
    <>
      <PageHeader
        title="Proyek"
        description="Setiap proyek mewakili satu survei MVS untuk satu perusahaan klien."
        actions={
          <Link href="/admin/projects/new" className="btn-primary">
            <Plus className="size-4" /> Proyek baru
          </Link>
        }
      />
      {projects.length ? (
        <ProjectList projects={projects} />
      ) : (
        <EmptyState icon={<FolderKanban className="size-6" />} title="Belum ada proyek">
          Klik “Proyek baru” untuk memulai.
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
