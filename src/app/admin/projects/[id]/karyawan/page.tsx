import { Suspense } from "react";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getCompanyProjects, getProject, listEmployees } from "@/lib/data";
import { companyKey } from "@/lib/company";
import { PageSkeleton } from "@/components/ui";
import { EmployeeTable, type EmployeeRow } from "@/components/employee-table";

async function Content({ params }: { params: Promise<{ id: string }> }) {
  await requireUser();
  const { id } = await params;
  const project = await getProject(Number(id));
  if (!project) notFound();
  const key = project.company_key || companyKey(project.company);
  const [siblings, employees] = await Promise.all([getCompanyProjects(key), listEmployees(key)]);
  const pre = siblings.find((p) => p.phase === "PRE") ?? null;
  const post = siblings.find((p) => p.phase === "POST") ?? null;
  const rows: EmployeeRow[] = employees.map((e) => ({
    id: e.id,
    name: e.name,
    position: e.position,
    level: e.level,
    department: e.department,
    phone: e.phone,
    pre: e.pre,
    post: e.post,
  }));
  const stat = (label: string, value: number, of?: number) => (
    <div className="card p-4">
      <div className="text-xs font-medium text-muted">{label}</div>
      <div className="mt-1 text-2xl font-bold tabular text-ink">
        {value}
        {of !== undefined && <span className="text-sm font-medium text-muted"> / {of}</span>}
      </div>
    </div>
  );
  return (
    <div className="space-y-4">
      <p className="text-sm text-ink-2">
        Data karyawan milik <strong className="text-ink">{project.company}</strong> dan dipakai bersama oleh survei PRE dan POST. Data terisi otomatis dari survei
        online dan impor; profil yang sudah ada tidak ditimpa, hanya kolom kosong yang dilengkapi.
      </p>
      <div className="grid gap-3 sm:grid-cols-3">
        {stat("Karyawan", rows.length)}
        {stat("Sudah isi PRE", rows.filter((r) => r.pre).length, pre ? rows.length : undefined)}
        {post ? (
          stat("Sudah isi POST", rows.filter((r) => r.post).length, rows.length)
        ) : (
          <div className="card p-4">
            <div className="text-xs font-medium text-muted">Survei POST</div>
            <div className="mt-2 text-sm text-ink-2">Belum dibuat</div>
          </div>
        )}
      </div>
      <EmployeeTable projectId={project.id} rows={rows} preProjectId={pre?.id ?? null} postProjectId={post?.id ?? null} />
    </div>
  );
}

export default function EmployeesPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Content params={params} />
    </Suspense>
  );
}
