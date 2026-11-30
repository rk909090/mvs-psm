import { Suspense } from "react";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { hasUsers } from "@/lib/auth";
import { SetupForm } from "@/components/auth-forms";
import { Skeleton } from "@/components/ui";

export const metadata: Metadata = { title: "Penyiapan awal" };

async function Gate() {
  if (await hasUsers()) redirect("/login");
  return <SetupForm needsToken={Boolean(process.env.SETUP_TOKEN)} />;
}

export default function SetupPage() {
  return (
    <div className="card p-7 shadow-pop">
      <span className="badge mb-3 bg-primary-soft text-primary-ink">Penyiapan awal</span>
      <h1 className="text-xl font-bold tracking-tight">Buat akun administrator</h1>
      <p className="mb-6 mt-1 text-sm text-ink-2">Akun ini dipakai untuk mengelola proyek dan melihat hasil survei. Halaman ini hanya muncul sekali.</p>
      <Suspense fallback={<Skeleton className="h-72" />}>
        <Gate />
      </Suspense>
    </div>
  );
}
