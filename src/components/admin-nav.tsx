"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { FolderKanban, LayoutDashboard, Plus, BookOpen, Users, Sparkles } from "lucide-react";

const NAV = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { href: "/admin/projects", label: "Proyek", icon: FolderKanban },
  { href: "/admin/projects/new", label: "Proyek baru", icon: Plus, exact: true },
  { href: "/admin/pengguna", label: "Pengguna", icon: Users },
  { href: "/admin/ai", label: "Analisis AI", icon: Sparkles },
  { href: "/admin/panduan", label: "Panduan skoring", icon: BookOpen },
];

export function AdminNav(props: { orientation?: "vertical" | "horizontal" }) {
  const path = usePathname();
  return <AdminNavLinks {...props} path={path} />;
}

/** Same links without an active marker; used as the Suspense fallback while the pathname streams in. */
export function AdminNavLinks({ orientation = "vertical", path = "" }: { orientation?: "vertical" | "horizontal"; path?: string }) {
  const isActive = (href: string, exact?: boolean) =>
    exact ? path === href : path === href || (path.startsWith(href + "/") && !path.startsWith("/admin/projects/new"));
  return (
    <nav className={orientation === "vertical" ? "flex flex-col gap-1" : "flex gap-1 overflow-x-auto"}>
      {NAV.map(({ href, label, icon: Icon, exact }) => {
        const active = isActive(href, exact);
        return (
          <Link
            key={href}
            href={href}
            className={`flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
              active ? "bg-primary-soft text-primary-ink" : "text-ink-2 hover:bg-surface-3 hover:text-ink"
            }`}
          >
            <Icon className="size-[18px]" strokeWidth={2} />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

export function ProjectTabs({ id }: { id: number }) {
  const path = usePathname();
  const base = `/admin/projects/${id}`;
  const tabs = [
    { href: base, label: "Ringkasan" },
    { href: `${base}/peserta`, label: "Peserta" },
    { href: `${base}/karyawan`, label: "Karyawan" },
    { href: `${base}/item`, label: "Analisis item" },
    { href: `${base}/banding`, label: "Perbandingan" },
    { href: `${base}/pengaturan`, label: "Pengaturan & impor" },
  ];
  return (
    <div className="-mx-1 mb-6 flex gap-1 overflow-x-auto overflow-y-hidden border-b border-line no-print [scrollbar-width:none]">
      {tabs.map((t) => {
        const active = t.href === base ? path === base : path.startsWith(t.href);
        return (
          <Link
            key={t.href}
            href={t.href}
            className={`relative mx-1 whitespace-nowrap px-1 pb-3 pt-1 text-sm font-medium transition-colors ${
              active ? "text-ink" : "text-muted hover:text-ink"
            }`}
          >
            {t.label}
            {active && <span className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-primary" />}
          </Link>
        );
      })}
    </div>
  );
}
