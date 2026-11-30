import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { FolderKanban, Plus } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { listCompanies } from "@/lib/data";
import { toBoard } from "@/lib/board";
import { companyKey } from "@/lib/company";
import { DEMO_COMPANY } from "@/lib/demo-generator";
import { EmptyState, PageHeader, PageSkeleton } from "@/components/ui";
import { CompanyBoard } from "@/components/company-board";
import { DemoButton } from "@/components/demo-button";

export const metadata: Metadata = { title: "Proyek" };

async function Content() {
  await requireUser();
  const companies = await listCompanies();
  const hasDemo = companies.some((c) => c.key === companyKey(DEMO_COMPANY));
  return (
    <>
      <PageHeader
        title="Proyek"
        description="Satu kartu untuk setiap perusahaan klien, berisi survei PRE dan POST-nya."
        actions={
          <>
            {!hasDemo && <DemoButton />}
            <Link href="/admin/projects/new" className="btn-primary">
              <Plus className="size-4" /> Proyek baru
            </Link>
          </>
        }
      />
      {companies.length ? (
        <CompanyBoard companies={toBoard(companies)} />
      ) : (
        <EmptyState icon={<FolderKanban className="size-6" />} title="Belum ada proyek">
          Klik “Proyek baru” untuk mendaftarkan perusahaan dan membuat survei PRE, atau “Muat data demo” untuk melihat contoh hasil PRE dan POST.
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
