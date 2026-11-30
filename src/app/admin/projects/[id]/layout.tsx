import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, Plus } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getCompanyProjects, getProject } from "@/lib/data";
import { companyKey } from "@/lib/company";
import { ProjectTabs } from "@/components/admin-nav";
import { Skeleton, StatusBadge } from "@/components/ui";

async function Header({ params }: { params: Promise<{ id: string }> }) {
  await requireUser();
  const { id } = await params;
  const p = await getProject(Number(id));
  if (!p) notFound();
  const siblings = await getCompanyProjects(p.company_key || companyKey(p.company));
  const pre = siblings.find((x) => x.phase === "PRE");
  const post = siblings.find((x) => x.phase === "POST");
  const seg = (label: "PRE" | "POST", target: typeof pre) =>
    target ? (
      <Link
        key={label}
        href={`/admin/projects/${target.id}`}
        aria-current={target.id === p.id ? "page" : undefined}
        className={`h-8 rounded-lg px-3.5 text-xs font-semibold leading-8 transition-colors ${
          target.id === p.id ? "bg-surface text-ink shadow-card" : "text-muted hover:text-ink"
        }`}
      >
        {label}
      </Link>
    ) : null;
  return (
    <div className="mb-5">
      <Link href="/admin/projects" className="mb-3 inline-flex items-center gap-1 text-sm text-muted hover:text-ink no-print">
        <ChevronLeft className="size-4" /> Semua proyek
      </Link>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold tracking-tight sm:text-[28px]">{p.company}</h1>
        <StatusBadge status={p.status} />
        <div className="flex gap-1 rounded-xl bg-surface-3 p-1 no-print" aria-label="Tahap survei">
          {seg("PRE", pre)}
          {seg("POST", post)}
          {pre && !post && (
            <Link
              href={`/admin/projects/new?pre=${pre.id}`}
              className="inline-flex h-8 items-center gap-1 rounded-lg px-3 text-xs font-semibold text-primary transition-colors hover:bg-surface"
            >
              <Plus className="size-3.5" /> Buat POST
            </Link>
          )}
        </div>
        <span className="hidden badge bg-surface-3 text-ink-2 print:inline-flex">{p.phase}</span>
      </div>
      <p className="mt-1 text-sm text-ink-2">
        {p.title} · survei <strong className="font-semibold text-ink">{p.phase}</strong>
      </p>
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
