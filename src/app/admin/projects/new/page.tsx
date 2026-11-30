import { Suspense } from "react";
import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { listCompanies } from "@/lib/data";
import { NewProjectForm, type CompanyOption } from "@/components/project-forms";
import { Card, PageHeader, Skeleton } from "@/components/ui";

export const metadata: Metadata = { title: "Proyek baru" };

async function Form({ searchParams }: { searchParams: Promise<{ pre?: string }> }) {
  await requireUser();
  const [sp, companies] = await Promise.all([searchParams, listCompanies()]);
  const options: CompanyOption[] = companies.map((c) => ({
    key: c.key,
    company: c.company,
    preId: c.pre?.id ?? null,
    postId: c.post?.id ?? null,
    preTitle: c.pre?.title ?? null,
    preTotal: c.pre?.total ?? 0,
  }));
  return <NewProjectForm companies={options} initialPreId={Number(sp.pre) || undefined} />;
}

export default function NewProjectPage({ searchParams }: { searchParams: Promise<{ pre?: string }> }) {
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader
        eyebrow="Proyek baru"
        title="Buat survei"
        description="Setiap perusahaan memiliki satu survei PRE (sebelum program) dan satu survei POST (sesudah program). POST hanya bisa dibuat setelah PRE ada."
      />
      <Card>
        <Suspense fallback={<Skeleton className="h-96" />}>
          <Form searchParams={searchParams} />
        </Suspense>
      </Card>
    </div>
  );
}
