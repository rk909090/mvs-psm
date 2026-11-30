"use client";

import { useActionState, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Check, MessageCircle, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import { deleteEmployeeAction, saveEmployeeAction } from "@/app/actions";
import { FormMessage, SubmitButton } from "./auth-forms";

export type EmployeeRow = {
  id: number;
  name: string;
  position: string | null;
  level: 1 | 2 | 3 | null;
  department: string | null;
  phone: string | null;
  pre: number | null;
  post: number | null;
};

const LEVEL_NAME: Record<number, string> = { 1: "Direktur", 2: "Manager", 3: "Supervisor" };
const LEVEL_COLOR: Record<number, string> = { 1: "var(--series-1)", 2: "var(--series-2)", 3: "var(--series-3)" };

/** wa.me link only for numbers already written with the Indonesian country code (62…); others are shown as text. */
function waLink(phone: string | null) {
  const digits = (phone ?? "").replace(/[^\d]/g, "");
  return /^62\d{8,13}$/.test(digits) ? `https://wa.me/${digits}` : null;
}

type Filter = "all" | "noPre" | "noPost";

function EmployeeForm({ projectId, employee, onDone }: { projectId: number; employee: EmployeeRow | null; onDone: (msg: string) => void }) {
  const [state, action, pending] = useActionState(saveEmployeeAction, undefined);
  const first = useRef<HTMLInputElement>(null);
  useEffect(() => first.current?.focus(), []);
  useEffect(() => {
    if (state?.ok) onDone(state.ok);
  }, [state, onDone]);
  return (
    <form action={action} className="grid gap-4 border-b border-line bg-surface-2 p-4 sm:p-5">
      <input type="hidden" name="projectId" value={projectId} />
      {employee && <input type="hidden" name="id" value={employee.id} />}
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">{employee ? `Ubah data ${employee.name}` : "Tambah karyawan"}</h3>
        <button type="button" onClick={() => onDone("")} className="btn-ghost btn-sm px-2" aria-label="Tutup formulir">
          <X className="size-4" />
        </button>
      </div>
      {state?.error && <FormMessage state={state} />}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div className="lg:col-span-2">
          <label className="label" htmlFor="emp-name">Nama</label>
          <input ref={first} id="emp-name" name="name" required className="input" defaultValue={employee?.name} />
        </div>
        <div>
          <label className="label" htmlFor="emp-position">Jabatan</label>
          <input id="emp-position" name="position" className="input" defaultValue={employee?.position ?? ""} />
        </div>
        <div>
          <label className="label" htmlFor="emp-level">Level</label>
          <select id="emp-level" name="level" className="input" defaultValue={employee?.level ?? ""}>
            <option value="">—</option>
            <option value="1">Direktur</option>
            <option value="2">Manager</option>
            <option value="3">Supervisor</option>
          </select>
        </div>
        <div>
          <label className="label" htmlFor="emp-phone">Telepon</label>
          <input id="emp-phone" name="phone" inputMode="tel" className="input" defaultValue={employee?.phone ?? ""} />
        </div>
        <div className="sm:col-span-2 lg:col-span-5">
          <label className="label" htmlFor="emp-dept">Departemen</label>
          <input id="emp-dept" name="department" className="input" defaultValue={employee?.department ?? ""} />
        </div>
      </div>
      {employee && (employee.pre || employee.post) ? (
        <p className="text-xs text-muted">Perubahan di sini tidak mengubah jawaban survei yang sudah masuk; level untuk skoring tetap level saat mengisi.</p>
      ) : null}
      <div className="flex justify-end gap-2">
        <button type="button" onClick={() => onDone("")} className="btn-secondary">
          Batal
        </button>
        <SubmitButton pending={pending} className="btn-primary">
          {employee ? "Simpan perubahan" : "Tambah karyawan"}
        </SubmitButton>
      </div>
    </form>
  );
}

export function EmployeeTable({
  projectId,
  rows,
  preProjectId,
  postProjectId,
}: {
  projectId: number;
  rows: EmployeeRow[];
  preProjectId: number | null;
  postProjectId: number | null;
}) {
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [editing, setEditing] = useState<EmployeeRow | "new" | null>(null);
  const [notice, setNotice] = useState("");
  const [delState, delAction] = useActionState(deleteEmployeeAction, undefined);
  // the delete result is shown until the user starts something else
  const [staleDel, setStaleDel] = useState<typeof delState>(undefined);
  const message = notice ? { ok: notice } : staleDel !== delState ? delState : undefined;

  const counts = { all: rows.length, noPre: rows.filter((r) => !r.pre).length, noPost: rows.filter((r) => !r.post).length };
  const filtered = useMemo(() => {
    const t = q.trim().toLowerCase();
    return rows.filter(
      (r) =>
        (filter === "all" || (filter === "noPre" ? !r.pre : !r.post)) &&
        (!t || [r.name, r.position, r.department, r.phone].some((v) => v?.toLowerCase().includes(t))),
    );
  }, [rows, q, filter]);

  const tabs: [Filter, string][] = [["all", "Semua"]];
  if (preProjectId) tabs.push(["noPre", "Belum isi PRE"]);
  if (postProjectId) tabs.push(["noPost", "Belum isi POST"]);

  const phaseCell = (respondentId: number | null, phaseProjectId: number | null, label: string, name: string) =>
    !phaseProjectId ? (
      <span className="text-muted">—</span>
    ) : respondentId ? (
      <Link
        href={`/admin/projects/${phaseProjectId}/peserta/${respondentId}`}
        className="inline-flex items-center gap-1 rounded-full bg-success-soft px-2 py-0.5 text-xs font-semibold text-success hover:underline"
        aria-label={`Hasil ${label} ${name}`}
      >
        <Check className="size-3" /> Sudah
      </Link>
    ) : (
      <span className="inline-flex rounded-full bg-surface-3 px-2 py-0.5 text-xs font-medium text-muted">Belum</span>
    );

  return (
    <div className="card overflow-hidden">
      <div className="flex flex-col gap-3 border-b border-line p-4 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari nama, jabatan, departemen, telepon…" className="input pl-9" aria-label="Cari karyawan" />
        </div>
        {tabs.length > 1 && (
          <div className="flex gap-1 rounded-xl bg-surface-3 p-1" role="tablist" aria-label="Filter keikutsertaan">
            {tabs.map(([k, label]) => (
              <button
                key={k}
                type="button"
                role="tab"
                aria-selected={filter === k}
                onClick={() => setFilter(k)}
                className={`h-8 whitespace-nowrap rounded-lg px-3 text-xs font-semibold transition-colors ${filter === k ? "bg-surface text-ink shadow-card" : "text-muted hover:text-ink"}`}
              >
                {label} <span className="tabular opacity-70">{counts[k]}</span>
              </button>
            ))}
          </div>
        )}
        <button
          type="button"
          onClick={() => {
            setNotice("");
            setStaleDel(delState);
            setEditing("new");
          }}
          className="btn-primary"
        >
          <Plus className="size-4" /> Tambah karyawan
        </button>
      </div>

      {editing && (
        <EmployeeForm
          key={editing === "new" ? "new" : editing.id}
          projectId={projectId}
          employee={editing === "new" ? null : editing}
          onDone={(msg) => {
            setEditing(null);
            setNotice(msg);
            setStaleDel(delState);
          }}
        />
      )}
      {(message?.error || message?.ok) && (
        <div className="border-b border-line px-4 py-3">
          <FormMessage state={message} />
        </div>
      )}

      <form id="employee-delete" action={delAction} className="hidden">
        <input type="hidden" name="projectId" value={projectId} />
      </form>

      <div className="overflow-x-auto">
        <table className="table-base">
          <thead>
            <tr>
              <th>Nama</th>
              <th>Jabatan</th>
              <th>Level</th>
              <th>Departemen</th>
              <th>Telepon</th>
              <th>PRE</th>
              <th>POST</th>
              <th className="w-0" />
            </tr>
          </thead>
          <tbody>
            {filtered.map((r) => {
              const wa = waLink(r.phone);
              const answered = Boolean(r.pre || r.post);
              return (
                <tr key={r.id}>
                  <td className="min-w-[180px] font-semibold text-ink">{r.name}</td>
                  <td className="text-ink-2">{r.position || "—"}</td>
                  <td className="whitespace-nowrap">
                    {r.level ? (
                      <span className="inline-flex items-center gap-1.5 text-ink-2">
                        <span className="size-2 rounded-full" style={{ background: LEVEL_COLOR[r.level] }} />
                        {LEVEL_NAME[r.level]}
                      </span>
                    ) : (
                      <span className="text-muted">—</span>
                    )}
                  </td>
                  <td className="min-w-[160px] text-ink-2">{r.department || "—"}</td>
                  <td className="whitespace-nowrap tabular">
                    {r.phone ? (
                      wa ? (
                        <a href={wa} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-ink-2 hover:text-primary" title="Buka WhatsApp">
                          <MessageCircle className="size-3.5" /> {r.phone}
                        </a>
                      ) : (
                        <span className="text-ink-2">{r.phone}</span>
                      )
                    ) : (
                      <span className="text-muted">—</span>
                    )}
                  </td>
                  <td>{phaseCell(r.pre, preProjectId, "PRE", r.name)}</td>
                  <td>{phaseCell(r.post, postProjectId, "POST", r.name)}</td>
                  <td>
                    <div className="flex items-center justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setNotice("");
                          setStaleDel(delState);
                          setEditing(r);
                        }}
                        className="btn-ghost btn-sm px-2"
                        title="Ubah"
                        aria-label={`Ubah ${r.name}`}
                      >
                        <Pencil className="size-4" />
                      </button>
                      <button
                        form="employee-delete"
                        name="id"
                        value={r.id}
                        disabled={answered}
                        onClick={(e) => {
                          if (!confirm(`Hapus ${r.name} dari data karyawan?`)) e.preventDefault();
                          else setNotice("");
                        }}
                        className="btn-ghost btn-sm px-2 hover:text-danger disabled:opacity-30"
                        title={answered ? "Sudah mengisi survei — hapus jawabannya di tab Peserta terlebih dahulu" : "Hapus"}
                        aria-label={`Hapus ${r.name}`}
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
            {!filtered.length && (
              <tr>
                <td colSpan={8} className="py-10 text-center text-sm text-muted">
                  {rows.length ? "Tidak ada karyawan yang cocok." : "Belum ada data karyawan."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
