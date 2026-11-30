import { Suspense } from "react";
import Link from "next/link";
import { LogOut } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { logoutAction } from "@/app/actions";
import { AdminNav, AdminNavLinks } from "@/components/admin-nav";
import { ChartTooltip } from "@/components/chart-tooltip";
import { Logo, Skeleton } from "@/components/ui";

async function UserMenu() {
  const user = await getCurrentUser();
  if (!user) return null;
  const initials = user.name
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase())
    .join("");
  return (
    <div className="flex items-center gap-3 rounded-xl border border-line bg-surface-2 p-2.5">
      <Link href="/admin/akun" className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary-soft text-xs font-bold text-primary-ink" title="Akun">
        {initials}
      </Link>
      <Link href="/admin/akun" className="min-w-0 flex-1 leading-tight">
        <span className="block truncate text-sm font-semibold text-ink">{user.name}</span>
        <span className="block truncate text-xs text-muted">{user.email}</span>
      </Link>
      <form action={logoutAction}>
        <button className="btn-ghost btn-sm px-2" title="Keluar" aria-label="Keluar">
          <LogOut className="size-4" />
        </button>
      </form>
    </div>
  );
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh md:pl-64">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-line bg-surface px-4 py-5 md:flex no-print">
        <Link href="/admin" className="mb-8 px-2">
          <Logo />
        </Link>
        <Suspense fallback={<AdminNavLinks />}>
          <AdminNav />
        </Suspense>
        <div className="mt-auto">
          <Suspense fallback={<Skeleton className="h-14" />}>
            <UserMenu />
          </Suspense>
        </div>
      </aside>
      <header className="sticky top-0 z-30 border-b border-line bg-surface/90 backdrop-blur md:hidden no-print">
        <div className="flex items-center justify-between px-4 py-3">
          <Link href="/admin">
            <Logo />
          </Link>
          <form action={logoutAction}>
            <button className="btn-ghost btn-sm" aria-label="Keluar">
              <LogOut className="size-4" />
            </button>
          </form>
        </div>
        <div className="px-3 pb-2">
          <Suspense fallback={<AdminNavLinks orientation="horizontal" />}>
            <AdminNav orientation="horizontal" />
          </Suspense>
        </div>
      </header>
      <main className="mx-auto w-full max-w-[1200px] px-4 py-6 sm:px-6 md:px-10 md:py-10">{children}</main>
      <ChartTooltip />
    </div>
  );
}
