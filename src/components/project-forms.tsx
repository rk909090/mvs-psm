"use client";

import { useActionState, useMemo, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Building2, Check, Copy, Repeat2, Upload, XCircle } from "lucide-react";
import { createProjectAction, importCsvAction, updateProjectAction } from "@/app/actions";
import { matchCompany } from "@/lib/company";
import { FormMessage, SubmitButton } from "./auth-forms";

type ProjectInput = { id?: number; company?: string; title?: string; phase?: string; status?: string; notes?: string | null };

/** What the "new survey" form needs to know about every registered company. */
export type CompanyOption = { key: string; company: string; preId: number | null; postId: number | null; preTitle: string | null; preTotal: number };

/**
 * New survey. "Perusahaan baru" always creates the company's PRE; "POST untuk perusahaan yang sudah ada"
 * lists only companies that have a PRE and no POST yet. The company name is checked while typing.
 */
export function NewProjectForm({ companies, initialPreId }: { companies: CompanyOption[]; initialPreId?: number }) {
  const [state, action, pending] = useActionState(createProjectAction, undefined);
  const f = state?.fields ?? {};
  const eligible = companies.filter((c) => c.preId && !c.postId);
  const initialMode = (f.mode as string) ?? (initialPreId && eligible.some((c) => c.preId === initialPreId) ? "post" : "new");
  const [mode, setMode] = useState<"new" | "post">(initialMode === "post" ? "post" : "new");
  const [name, setName] = useState(f.company ?? "");
  const [preId, setPreId] = useState<string>(f.preId ?? (initialPreId ? String(initialPreId) : eligible[0]?.preId ? String(eligible[0].preId) : ""));
  const match = useMemo(() => matchCompany(name, companies), [name, companies]);
  const exact = match.exact ? companies.find((c) => c.key === match.exact!.key) : undefined;
  const selected = eligible.find((c) => String(c.preId) === preId);
  // a server message describes the submitted input; hide it as soon as the user changes that input
  const [staleFor, setStaleFor] = useState<typeof state>(undefined);
  const touch = () => setStaleFor(state);

  return (
    <form action={action} className="grid gap-6">
      {staleFor !== state && <FormMessage state={state} />}
      <input type="hidden" name="mode" value={mode} />

      <fieldset>
        <legend className="label">Jenis survei</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {[
            { v: "new" as const, icon: Building2, t: "Perusahaan baru", d: "Daftarkan klien baru dan buat survei PRE (sebelum program).", disabled: false },
            {
              v: "post" as const,
              icon: Repeat2,
              t: "POST untuk perusahaan yang sudah ada",
              d: eligible.length ? `Ukur ulang sesudah program. ${eligible.length} perusahaan siap.` : "Belum ada perusahaan dengan PRE yang menunggu POST.",
              disabled: !eligible.length,
            },
          ].map((o) => (
            <label
              key={o.v}
              className={`flex items-start gap-3 rounded-xl border p-3.5 transition-colors ${
                o.disabled ? "cursor-not-allowed border-line opacity-55" : "cursor-pointer border-line-strong hover:border-ink-2"
              } ${mode === o.v ? "border-primary bg-primary-soft" : ""}`}
            >
              <input type="radio" name="_mode" checked={mode === o.v} disabled={o.disabled} onChange={() => {
                  setMode(o.v);
                  touch();
                }} className="mt-1 accent-[var(--primary)]" />
              <o.icon className="mt-0.5 size-4 shrink-0 text-primary" />
              <span>
                <span className="block text-sm font-semibold">{o.t}</span>
                <span className="block text-xs text-muted">{o.d}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      {mode === "new" ? (
        <div>
          <label className="label" htmlFor="company">Nama perusahaan klien</label>
          <input
            id="company"
            name="company"
            required
            className={`input ${exact ? "border-danger focus:border-danger" : ""}`}
            placeholder="mis. PT Maju Bersama"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              touch();
            }}
            autoComplete="off"
            autoFocus
            aria-invalid={Boolean(exact)}
          />
          {exact ? (
            <div role="alert" className="mt-2 flex items-start gap-2.5 rounded-xl bg-danger-soft px-3.5 py-2.5 text-sm text-danger">
              <XCircle className="mt-0.5 size-4 shrink-0" />
              <div>
                <p>
                  <strong>{exact.company}</strong> sudah terdaftar
                  {exact.postId ? " dan sudah memiliki PRE serta POST." : ". Perusahaan yang sama tidak bisa didaftarkan dua kali."}
                </p>
                <div className="mt-1.5 flex flex-wrap gap-3">
                  {(exact.preId ?? exact.postId) && (
                    <Link href={`/admin/projects/${exact.preId ?? exact.postId}`} className="font-semibold underline">
                      Buka perusahaan ini
                    </Link>
                  )}
                  {exact.preId && !exact.postId && (
                    <button
                      type="button"
                      className="font-semibold underline"
                      onClick={() => {
                        setMode("post");
                        setPreId(String(exact.preId));
                        touch();
                      }}
                    >
                      Buat survei POST untuknya
                    </button>
                  )}
                </div>
              </div>
            </div>
          ) : match.similar.length ? (
            <div className="mt-2 flex items-start gap-2.5 rounded-xl bg-warning-soft px-3.5 py-2.5 text-sm text-warning-ink">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" />
              <p>
                Nama mirip dengan perusahaan yang sudah ada: <strong>{match.similar.map((s) => s.company).join(", ")}</strong>. Pastikan ini perusahaan yang berbeda.
              </p>
            </div>
          ) : (
            <p className="hint">Survei pertama untuk perusahaan ini otomatis bertahap PRE.</p>
          )}
        </div>
      ) : (
        <div>
          <label className="label" htmlFor="preId">Perusahaan</label>
          <select id="preId" name="preId" className="input" value={preId} onChange={(e) => {
            setPreId(e.target.value);
            touch();
          }} required>
            {eligible.map((c) => (
              <option key={c.key} value={String(c.preId)}>
                {c.company}
              </option>
            ))}
          </select>
          {selected && (
            <p className="hint">
              PRE: {selected.preTitle} · {selected.preTotal} responden. Survei POST memakai nama perusahaan yang sama dan akan dibandingkan otomatis dengan PRE ini.
            </p>
          )}
        </div>
      )}

      <div>
        <label className="label" htmlFor="title">Judul survei</label>
        <input
          id="title"
          name="title"
          className="input"
          key={mode + preId}
          defaultValue={f.title ?? (mode === "post" && selected?.preTitle ? selected.preTitle : "Management Values Survey")}
        />
        <p className="hint">Tampil di halaman survei yang dibuka peserta.</p>
      </div>
      <div>
        <label className="label" htmlFor="notes">
          Catatan internal <span className="font-normal text-muted">(opsional)</span>
        </label>
        <textarea id="notes" name="notes" rows={3} className="input" defaultValue={f.notes} />
      </div>
      <div className="flex items-center justify-between gap-3">
        <span className="badge bg-surface-3 text-ink-2">Tahap: {mode === "new" ? "PRE" : "POST"}</span>
        <SubmitButton pending={pending} className="btn-primary" disabled={(mode === "new" && Boolean(exact)) || (mode === "post" && !selected)}>
          {mode === "new" ? "Buat survei PRE" : "Buat survei POST"}
        </SubmitButton>
      </div>
    </form>
  );
}

export function EditProjectForm({ project, hasSibling }: { project: ProjectInput; hasSibling: boolean }) {
  const [state, action, pending] = useActionState(updateProjectAction, undefined);
  return (
    <form action={action} className="grid gap-5">
      <input type="hidden" name="id" value={project.id} />
      <FormMessage state={state} />
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="company">Nama perusahaan klien</label>
          <input id="company" name="company" required className="input" defaultValue={project.company} />
          {hasSibling && <p className="hint">Perubahan nama berlaku untuk survei PRE dan POST perusahaan ini.</p>}
        </div>
        <div>
          <label className="label" htmlFor="title">Judul survei</label>
          <input id="title" name="title" className="input" defaultValue={project.title} />
        </div>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <span className="label">Tahap pengukuran</span>
          <div className="flex h-11 items-center gap-2 rounded-xl border border-line bg-surface-2 px-3.5 text-sm">
            <span className="badge bg-surface text-ink">{project.phase}</span>
            <span className="text-muted">{project.phase === "PRE" ? "sebelum program" : "sesudah program"} · tidak dapat diubah</span>
          </div>
        </div>
        <div>
          <label className="label" htmlFor="status">Status survei</label>
          <select id="status" name="status" className="input" defaultValue={project.status}>
            <option value="open">Dibuka — menerima jawaban</option>
            <option value="closed">Ditutup — tautan tidak menerima jawaban</option>
          </select>
        </div>
      </div>
      <div>
        <label className="label" htmlFor="notes">Catatan internal</label>
        <textarea id="notes" name="notes" rows={3} className="input" defaultValue={project.notes ?? ""} />
      </div>
      <div className="flex justify-end">
        <SubmitButton pending={pending} className="btn-primary">Simpan perubahan</SubmitButton>
      </div>
    </form>
  );
}

export function CopyField({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex gap-2">
      <input readOnly value={value} className="input font-mono text-[13px]" onFocus={(e) => e.currentTarget.select()} aria-label="Tautan survei" />
      <button
        type="button"
        className="btn-secondary shrink-0"
        onClick={async () => {
          await navigator.clipboard.writeText(value);
          setCopied(true);
          setTimeout(() => setCopied(false), 1800);
        }}
      >
        {copied ? <Check className="size-4 text-success" /> : <Copy className="size-4" />}
        {copied ? "Tersalin" : "Salin"}
      </button>
    </div>
  );
}

export function ImportForm({ projectId }: { projectId: number }) {
  const [state, action, pending] = useActionState(importCsvAction, undefined);
  const [fileName, setFileName] = useState("");
  return (
    <form action={action} className="grid gap-4">
      <input type="hidden" name="projectId" value={projectId} />
      <FormMessage state={state} />
      <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-line-strong bg-surface-2 px-4 py-8 text-center transition-colors hover:border-primary hover:bg-primary-soft">
        <Upload className="size-6 text-primary" />
        <span className="text-sm font-semibold">{fileName || "Pilih file Excel (.xlsx) atau CSV hasil ekspor"}</span>
        <span className="text-xs text-muted">
          Kolom: Nama/Name, Jabatan/Position, Level, Departemen/Department, Telepon/Phone, lalu pernyataan 1–82 (Q1…Q82 atau “1. …”)
        </span>
        <input
          type="file"
          name="file"
          accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          className="sr-only"
          onChange={(e) => setFileName(e.target.files?.[0]?.name ?? "")}
          required
        />
      </label>
      <div className="grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
        <div>
          <label className="label" htmlFor="defaultLevel">Level bila kolom “Level” kosong / tidak ada</label>
          <select id="defaultLevel" name="defaultLevel" className="input" defaultValue="0">
            <option value="0">Lewati baris tanpa level</option>
            <option value="1">Direktur</option>
            <option value="2">Manager</option>
            <option value="3">Supervisor</option>
          </select>
        </div>
        <SubmitButton pending={pending} className="btn-primary">Impor data</SubmitButton>
      </div>
    </form>
  );
}
