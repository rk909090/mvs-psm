"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AlertTriangle, Loader2, ShieldCheck, Sparkles } from "lucide-react";
import { generateAnalysisAction } from "@/app/actions";
import { FormMessage } from "./auth-forms";
import { Markdown } from "./markdown";

export type PanelAnalysis = {
  status: "pending" | "done" | "error";
  content: string | null;
  error: string | null;
  model: string | null;
  cost: string | null;
  updatedAt: string;
};

const fmt = (iso: string) =>
  new Date(iso).toLocaleString("id-ID", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

export function AnalysisPanel({
  scope,
  projectId,
  otherId,
  analysis,
  previous = null,
  outdated,
  configured,
  title,
}: {
  scope: "project" | "compare";
  projectId: number;
  otherId?: number;
  analysis: PanelAnalysis | null;
  /** last successful analysis, passed when the latest run is pending or failed */
  previous?: PanelAnalysis | null;
  outdated: boolean;
  configured: boolean;
  title: string;
}) {
  const router = useRouter();
  const [state, action, submitting] = useActionState(generateAnalysisAction, undefined);
  const [expanded, setExpanded] = useState(false);
  const pending = analysis?.status === "pending";
  // text to show: the latest run if it succeeded, otherwise the last successful one
  const shown = analysis?.status === "done" ? analysis : previous;

  // while the model is writing, refresh the server data every 5 s
  useEffect(() => {
    if (!pending) return;
    const t = setInterval(() => router.refresh(), 5000);
    return () => clearInterval(t);
  }, [pending, router]);

  const button = (
    <form action={action} className="no-print">
      <input type="hidden" name="scope" value={scope} />
      <input type="hidden" name="projectId" value={projectId} />
      {otherId && <input type="hidden" name="otherId" value={otherId} />}
      <button className={shown && !outdated ? "btn-secondary btn-sm" : "btn-primary btn-sm"} disabled={!configured || pending || submitting}>
        {submitting || pending ? <Loader2 className="size-3.5 animate-spin" /> : <Sparkles className="size-3.5" />}
        {pending ? "Sedang dianalisis…" : shown ? "Perbarui analisis" : "Buat analisis"}
      </button>
    </form>
  );

  return (
    <section className="card overflow-hidden" id="analisis-ai">
      <header className="flex flex-col gap-3 border-b border-line px-5 py-4 sm:flex-row sm:items-start sm:justify-between sm:px-6">
        <div>
          <h2 className="flex items-center gap-2 text-[15px] font-semibold text-ink">
            <span className="grid size-7 place-items-center rounded-lg bg-primary-soft text-primary">
              <Sparkles className="size-4" />
            </span>
            {title}
          </h2>
          <p className="mt-1 text-[13px] text-muted">
            {shown
              ? `Dibuat ${fmt(shown.updatedAt)} · ${shown.model ?? "model AI"}${shown.cost ? ` · biaya ±USD ${Number(shown.cost).toFixed(3)}` : ""}`
              : "Penjelasan naratif oleh AI berdasarkan metode MVS. Dibuat saat tombol ditekan, lalu disimpan."}
          </p>
        </div>
        {button}
      </header>
      <div className="space-y-4 px-5 py-5 sm:px-6">
        <FormMessage state={state} />
        {!configured && (
          <div className="flex items-start gap-3 rounded-xl bg-warning-soft px-4 py-3 text-sm text-warning-ink">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" />
            <span>
              API key OpenRouter belum diatur.{" "}
              <Link href="/admin/ai" className="font-semibold underline">
                Atur di menu Analisis AI
              </Link>
              .
            </span>
          </div>
        )}
        {pending && (
          <div className="flex items-center gap-3 rounded-xl border border-line bg-surface-2 px-4 py-4 text-sm text-ink-2">
            <Loader2 className="size-5 animate-spin text-primary" />
            <span>
              Model sedang membaca data dan menulis analisis (biasanya 1–3 menit). Anda boleh meninggalkan halaman ini; hasilnya tersimpan otomatis.
            </span>
          </div>
        )}
        {analysis?.status === "error" && (
          <div role="alert" className="flex items-start gap-3 rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" />
            <span>Analisis gagal: {analysis.error}</span>
          </div>
        )}
        {shown?.content && (
          <>
            {shown !== analysis && (
              <p className="text-xs text-muted no-print">Menampilkan analisis terakhir yang berhasil ({fmt(shown.updatedAt)}).</p>
            )}
            {outdated && (
              <div className="flex items-start gap-3 rounded-xl bg-warning-soft px-4 py-3 text-sm text-warning-ink no-print">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                <span>Data atau pengaturan AI berubah sejak analisis ini dibuat. Klik “Perbarui analisis” agar penjelasannya sesuai data terbaru.</span>
              </div>
            )}
            <div className={`relative ${expanded ? "" : "max-h-[30rem] overflow-hidden print:max-h-none print:overflow-visible"}`}>
              <Markdown text={shown.content} />
              {!expanded && (
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[var(--surface)] to-transparent print:hidden" />
              )}
            </div>
            <button type="button" className="btn-ghost btn-sm no-print" onClick={() => setExpanded(!expanded)}>
              {expanded ? "Ringkas" : "Tampilkan seluruh analisis"}
            </button>
          </>
        )}
        {!analysis && !shown && configured && <p className="text-sm text-ink-2">Belum ada analisis. Klik “Buat analisis” untuk meminta AI menjelaskan hasil ini.</p>}
        <p className="flex items-start gap-2 border-t border-line pt-3 text-xs text-muted">
          <ShieldCheck className="mt-0.5 size-3.5 shrink-0" />
          Yang dikirim ke OpenRouter hanya angka agregat per level dan per pernyataan — tanpa nama, email, nomor WA, atau nama perusahaan. Analisis AI adalah bantuan
          interpretasi; tinjau kembali sebelum dipakai dalam laporan.
        </p>
      </div>
    </section>
  );
}
