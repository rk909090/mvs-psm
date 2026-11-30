import { Suspense } from "react";
import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { ChangePasswordForm } from "@/components/auth-forms";
import { Card, PageHeader, Skeleton } from "@/components/ui";

export const metadata: Metadata = { title: "Akun" };

async function Content() {
  const u = await requireUser();
  return (
    <>
      <PageHeader title="Akun" description={`Masuk sebagai ${u.name} (${u.email}).`} />
      <Card title="Ubah kata sandi">
        <ChangePasswordForm />
      </Card>
    </>
  );
}

export default function AccountPage() {
  return (
    <Suspense fallback={<Skeleton className="h-72" />}>
      <Content />
    </Suspense>
  );
}
