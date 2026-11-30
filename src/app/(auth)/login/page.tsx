import { Suspense } from "react";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getCurrentUser, hasUsers } from "@/lib/auth";
import { LoginForm } from "@/components/auth-forms";
import { Skeleton } from "@/components/ui";

export const metadata: Metadata = { title: "Masuk" };

async function Gate() {
  if (!(await hasUsers())) redirect("/setup");
  if (await getCurrentUser()) redirect("/admin");
  return <LoginForm />;
}

export default function LoginPage() {
  return (
    <div className="card p-7 shadow-pop">
      <h1 className="text-xl font-bold tracking-tight">Masuk ke dashboard</h1>
      <p className="mb-6 mt-1 text-sm text-ink-2">Kelola proyek survei dan lihat hasil analisis MVS.</p>
      <Suspense fallback={<Skeleton className="h-52" />}>
        <Gate />
      </Suspense>
    </div>
  );
}
