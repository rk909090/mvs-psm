import { Suspense } from "react";
import type { Metadata } from "next";
import { listUsers, requireUser } from "@/lib/auth";
import { Card, PageHeader, PageSkeleton } from "@/components/ui";
import { AddUserForm, UserRowActions } from "@/components/user-forms";
import { fmtDate } from "@/components/project-list";

export const metadata: Metadata = { title: "Pengguna" };

async function Content() {
  const me = await requireUser();
  const users = await listUsers();
  return (
    <>
      <PageHeader
        eyebrow="Pengaturan"
        title="Pengguna"
        description="Semua pengguna memiliki akses penuh: mengelola proyek, melihat hasil, impor/ekspor data, dan mengelola pengguna lain."
      />
      <div className="grid gap-6 xl:grid-cols-5">
        <Card className="xl:col-span-3" title={`Daftar pengguna (${users.length})`} bodyClassName="p-0">
          <div className="overflow-x-auto">
            <table className="table-base">
              <thead>
                <tr>
                  <th>Nama</th>
                  <th>Ditambahkan</th>
                  <th className="text-right">Tindakan</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => {
                  const initials = u.name
                    .split(/\s+/)
                    .slice(0, 2)
                    .map((s) => s[0]?.toUpperCase())
                    .join("");
                  return (
                    <tr key={u.id}>
                      <td className="min-w-[220px]">
                        <div className="flex items-center gap-3">
                          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary-soft text-xs font-bold text-primary-ink">{initials}</span>
                          <span className="min-w-0">
                            <span className="block truncate font-semibold text-ink">{u.name}</span>
                            <span className="block truncate text-xs text-muted">{u.email}</span>
                          </span>
                        </div>
                      </td>
                      <td className="whitespace-nowrap text-ink-2">{fmtDate(u.created_at)}</td>
                      <td className="text-right">
                        <UserRowActions id={u.id} name={u.name} isSelf={u.id === me.id} canDelete={users.length > 1} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
        <Card className="xl:col-span-2 xl:self-start" title="Tambah pengguna" description="Buat akun untuk rekan tim. Bagikan email dan kata sandi awal secara pribadi.">
          <AddUserForm />
        </Card>
      </div>
    </>
  );
}

export default function UsersPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Content />
    </Suspense>
  );
}
