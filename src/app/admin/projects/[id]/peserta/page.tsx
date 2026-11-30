import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Download, Users } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getProject, listRespondents } from "@/lib/data";
import { CATEGORIES } from "@/lib/mvs/engine";
import { EmptyState, PageSkeleton } from "@/components/ui";
import { RespondentTable } from "@/components/respondent-table";

async function Content({ params }: { params: Promise<{ id: string }> }) {
  await requireUser();
  const { id } = await params;
  const project = await getProject(Number(id));
  if (!project) notFound();
  const rs = await listRespondents(project.id);
  if (!rs.length)
    return (
      <EmptyState
        icon={<Users className="size-6" />}
        title="Belum ada peserta"
        action={
          <Link href={`/admin/projects/${project.id}/pengaturan`} className="btn-primary">
            Bagikan tautan / impor Excel atau CSV
          </Link>
        }
      />
    );
  const rows = rs.map((r) => ({
    id: r.id,
    name: r.name,
    position: r.position,
    department: r.department,
    level: r.level,
    total: r.score.pct.total,
    category: CATEGORIES.find((c) => c.key === r.score.category)!.name,
    pct: r.score.pct,
    source: r.source,
    created_at: r.created_at,
  }));
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink-2">
          Angka di tabel adalah <strong>persentil</strong> (0–99) tiap skala. Ubah level langsung dari kolom Level bila peserta salah memilih.
        </p>
        <div className="flex gap-2">
          <a href={`/admin/projects/${project.id}/export?type=scores`} className="btn-secondary btn-sm">
            <Download className="size-3.5" /> Skor (CSV)
          </a>
          <a href={`/admin/projects/${project.id}/export?type=raw`} className="btn-secondary btn-sm">
            <Download className="size-3.5" /> Jawaban mentah (CSV)
          </a>
        </div>
      </div>
      <RespondentTable projectId={project.id} rows={rows} />
    </div>
  );
}

export default function PesertaPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Content params={params} />
    </Suspense>
  );
}
