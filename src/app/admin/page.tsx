import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight, ClipboardList, FolderKanban, Plus, Users } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { dashboardTotals, listCompanies } from "@/lib/data";
import { toBoard } from "@/lib/board";
import { EmptyState, PageHeader, PageSkeleton, Stat } from "@/components/ui";
import { CompanyBoard } from "@/components/company-board";

export const metadata: Metadata = { title: "Dashboard" };

async function Content() {
  const user = await requireUser();
  const [totals, companies] = await Promise.all([dashboardTotals(), listCompanies()]);
  const first = user.name.split(" ")[0];
  return (
    <>
      <PageHeader
        eyebrow="Dashboard"
        title={`Halo, ${first}`}
        description="Ringkasan proyek Management Values Survey yang sedang berjalan."
        actions={
          <Link href="/admin/projects/new" className="btn-primary">
            <Plus className="size-4" /> Proyek baru
          </Link>
        }
      />
      <div className="mb-8 grid gap-4 sm:grid-cols-3">
        <Stat label="Perusahaan" value={totals.companies} sub="klien terdaftar" icon={<FolderKanban className="size-4" />} />
        <Stat label="Survei dibuka" value={totals.open} sub="sedang menerima jawaban" icon={<ClipboardList className="size-4" />} />
        <Stat label="Total responden" value={totals.respondents} sub="dari semua proyek" icon={<Users className="size-4" />} />
      </div>
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-base font-semibold">Perusahaan terbaru</h2>
        {companies.length > 6 && (
          <Link href="/admin/projects" className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
            Lihat semua <ArrowRight className="size-4" />
          </Link>
        )}
      </div>
      {companies.length ? (
        <CompanyBoard companies={toBoard(companies.slice(0, 6))} showControls={false} />
      ) : (
        <EmptyState
          icon={<FolderKanban className="size-6" />}
          title="Belum ada proyek"
          action={
            <Link href="/admin/projects/new" className="btn-primary">
              <Plus className="size-4" /> Buat proyek pertama
            </Link>
          }
        >
          Buat proyek untuk satu perusahaan klien, lalu bagikan tautan survei kepada para pesertanya.
        </EmptyState>
      )}
    </>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Content />
    </Suspense>
  );
}
