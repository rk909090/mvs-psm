import { Suspense } from "react";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { CheckCircle2, Download, ExternalLink } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getCompanyProjects, getProject } from "@/lib/data";
import { companyKey } from "@/lib/company";
import Link from "next/link";
import { deleteProjectAction, toggleProjectStatusAction } from "@/app/actions";
import { Card, PageSkeleton } from "@/components/ui";
import { CopyField, EditProjectForm, ImportForm } from "@/components/project-forms";

async function Content({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string }> }) {
  await requireUser();
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const p = await getProject(Number(id));
  if (!p) notFound();
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
  const url = `${proto}://${host}/s/${p.code}`;
  const siblings = (await getCompanyProjects(p.company_key || companyKey(p.company))).filter((x) => x.id !== p.id);
  const post = p.phase === "PRE" ? siblings.find((x) => x.phase === "POST") : undefined;

  return (
    <div className="space-y-6">
      {sp.created && (
        <div className="flex items-start gap-3 rounded-2xl border border-line bg-success-soft p-4 text-sm text-success">
          <CheckCircle2 className="mt-0.5 size-5 shrink-0" />
          <div>
            <p className="font-semibold">Proyek berhasil dibuat.</p>
            <p className="text-ink-2">Salin tautan di bawah dan bagikan kepada seluruh peserta survei (Direktur, Manager, Supervisor).</p>
          </div>
        </div>
      )}

      <Card
        title="Tautan survei peserta"
        description="Peserta mengisi identitas, memilih level jabatan, lalu menjawab 82 pernyataan. Hasil langsung masuk ke proyek ini."
        actions={
          <form action={toggleProjectStatusAction}>
            <input type="hidden" name="id" value={p.id} />
            <button className={p.status === "open" ? "btn-secondary btn-sm" : "btn-primary btn-sm"}>
              {p.status === "open" ? "Tutup survei" : "Buka kembali survei"}
            </button>
          </form>
        }
      >
        <CopyField value={url} />
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
          <a href={`/s/${p.code}`} target="_blank" rel="noopener" className="inline-flex items-center gap-1.5 font-medium text-primary hover:underline">
            <ExternalLink className="size-4" /> Buka halaman survei
          </a>
          <span className="text-muted">
            Status: {p.status === "open" ? "menerima jawaban" : "ditutup — peserta melihat pesan survei telah berakhir"}
          </span>
        </div>
      </Card>

      <Card title="Detail proyek">
        <EditProjectForm project={p} hasSibling={siblings.length > 0} />
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card
          title="Impor jawaban (Excel / CSV)"
          description="Untuk data dari sistem atau formulir online sebelumnya (.xlsx atau .csv). Angka 1–5 dibaca sebagai 1 = Sangat Setuju … 5 = Sangat Tidak Setuju, sesuai kuesioner; jawaban teks seperti “Sangat Setuju (SS)” dikonversi otomatis. Nama yang sudah ada di survei ini dilewati, dan profil peserta otomatis masuk ke data karyawan perusahaan."
        >
          <ImportForm projectId={p.id} />
        </Card>
        <Card title="Ekspor data" description="File CSV bisa langsung dibuka di Excel.">
          <div className="grid gap-3">
            <a href={`/admin/projects/${p.id}/export?type=scores`} className="btn-secondary justify-start">
              <Download className="size-4" /> Skor & persentil per peserta
            </a>
            <a href={`/admin/projects/${p.id}/export?type=raw`} className="btn-secondary justify-start">
              <Download className="size-4" /> Jawaban mentah (1–5) per pernyataan
            </a>
            <a href={`/admin/projects/${p.id}/export?type=summary`} className="btn-secondary justify-start">
              <Download className="size-4" /> Ringkasan per level & analisis item
            </a>
          </div>
        </Card>
      </div>

      <Card title="Zona berbahaya" className="border-[color-mix(in_oklab,var(--danger)_35%,var(--border))]">
        {post ? (
          <p className="text-sm text-ink-2">
            Survei PRE ini tidak bisa dihapus selama survei POST-nya masih ada, karena POST selalu dibandingkan dengan PRE.{" "}
            <Link href={`/admin/projects/${post.id}/pengaturan`} className="font-semibold text-primary hover:underline">
              Hapus survei POST terlebih dahulu
            </Link>
            .
          </p>
        ) : (
          <form action={deleteProjectAction} className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
            <input type="hidden" name="id" value={p.id} />
            <div>
              <label className="label" htmlFor="confirm">
                Hapus survei {p.phase} ini beserta seluruh jawabannya
                {siblings.length === 0 ? ", termasuk data karyawan perusahaan ini (karena ini survei terakhirnya)" : ""}. Ketik <span className="font-mono font-semibold">{p.company}</span> untuk konfirmasi.
              </label>
              <input id="confirm" name="confirm" className="input" autoComplete="off" />
            </div>
            <button className="btn-danger">Hapus survei {p.phase} permanen</button>
          </form>
        )}
      </Card>
    </div>
  );
}

export default function SettingsPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Content params={params} searchParams={searchParams} />
    </Suspense>
  );
}
