import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getProject } from "@/lib/data";
import { ProjectTabs } from "@/components/admin-nav";
import { Skeleton, StatusBadge } from "@/components/ui";

async function Header({ params }: { params: Promise<{ id: string }> }) {
  await requireUser();
  const { id } = await params;
  const p = await getProject(Number(id));
  if (!p) notFound();
  return (
    <div className="mb-5">
      <Link href="/admin/projects" className="mb-3 inline-flex items-center gap-1 text-sm text-muted hover:text-ink no-print">
        <ChevronLeft className="size-4" /> Semua proyek
      </Link>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold tracking-tight sm:text-[28px]">{p.company}</h1>
        <StatusBadge status={p.status} />
        <span className="badge bg-surface-3 text-ink-2">{p.phase}</span>
      </div>
      <p className="mt-1 text-sm text-ink-2">{p.title}</p>
      <div className="mt-5">
        <ProjectTabs id={p.id} />
      </div>
    </div>
  );
}

export default function ProjectLayout({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
  return (
    <>
      <Suspense fallback={<Skeleton className="mb-8 h-28" />}>
        <Header params={params} />
      </Suspense>
      {children}
    </>
  );
}
