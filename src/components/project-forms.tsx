"use client";

import { useActionState, useState } from "react";
import { Check, Copy, Upload } from "lucide-react";
import { createProjectAction, importCsvAction, updateProjectAction } from "@/app/actions";
import { FormMessage, SubmitButton } from "./auth-forms";

type ProjectInput = { id?: number; company?: string; title?: string; phase?: string; status?: string; notes?: string | null };

function PhaseField({ value }: { value?: string }) {
  return (
    <fieldset>
      <legend className="label">Tahap pengukuran</legend>
      <div className="grid grid-cols-2 gap-2">
        {[
          { v: "PRE", t: "PRE", d: "Sebelum program pengembangan" },
          { v: "POST", t: "POST", d: "Sesudah program pengembangan" },
        ].map((o) => (
          <label
            key={o.v}
            className="flex cursor-pointer items-start gap-3 rounded-xl border border-line-strong p-3 transition-colors has-[:checked]:border-primary has-[:checked]:bg-primary-soft"
          >
            <input type="radio" name="phase" value={o.v} defaultChecked={(value ?? "PRE") === o.v} className="mt-0.5 accent-[var(--primary)]" />
            <span>
              <span className="block text-sm font-semibold">{o.t}</span>
              <span className="block text-xs text-muted">{o.d}</span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function NewProjectForm() {
  const [state, action, pending] = useActionState(createProjectAction, undefined);
  const f = state?.fields ?? {};
  return (
    <form action={action} className="grid gap-5">
      <FormMessage state={state} />
      <div>
        <label className="label" htmlFor="company">Nama perusahaan klien</label>
        <input id="company" name="company" required className="input" placeholder="mis. PT Maju Bersama" defaultValue={f.company} autoFocus />
      </div>
      <div>
        <label className="label" htmlFor="title">Judul survei</label>
        <input id="title" name="title" className="input" defaultValue={f.title ?? "Management Values Survey"} />
        <p className="hint">Tampil di halaman survei yang dibuka peserta.</p>
      </div>
      <PhaseField value={f.phase} />
      <div>
        <label className="label" htmlFor="notes">Catatan internal <span className="font-normal text-muted">(opsional)</span></label>
        <textarea id="notes" name="notes" rows={3} className="input" defaultValue={f.notes} />
      </div>
      <div className="flex justify-end">
        <SubmitButton pending={pending} className="btn-primary">Buat proyek</SubmitButton>
      </div>
    </form>
  );
}

export function EditProjectForm({ project }: { project: ProjectInput }) {
  const [state, action, pending] = useActionState(updateProjectAction, undefined);
  return (
    <form action={action} className="grid gap-5">
      <input type="hidden" name="id" value={project.id} />
      <FormMessage state={state} />
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="company">Nama perusahaan klien</label>
          <input id="company" name="company" required className="input" defaultValue={project.company} />
        </div>
        <div>
          <label className="label" htmlFor="title">Judul survei</label>
          <input id="title" name="title" className="input" defaultValue={project.title} />
        </div>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <PhaseField value={project.phase} />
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
        <span className="text-sm font-semibold">{fileName || "Pilih file CSV hasil ekspor formulir"}</span>
        <span className="text-xs text-muted">Kolom: Nama Lengkap, Jabatan, Level (opsional), lalu pernyataan 1–82</span>
        <input type="file" name="file" accept=".csv,text/csv" className="sr-only" onChange={(e) => setFileName(e.target.files?.[0]?.name ?? "")} required />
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
