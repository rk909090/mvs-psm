"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { KeyRound, Trash2, Wand2 } from "lucide-react";
import { addUserAction, deleteUserAction, resetUserPasswordAction } from "@/app/actions";
import { FormMessage, SubmitButton } from "./auth-forms";

/** A readable random password: 12 characters, no ambiguous glyphs. */
function suggestPassword() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
}

export function AddUserForm() {
  const [state, action, pending] = useActionState(addUserAction, undefined);
  const [password, setPassword] = useState("");
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok) {
      formRef.current?.reset();
      // eslint-disable-next-line react-hooks/set-state-in-effect -- clear the controlled field after a successful add
      setPassword("");
    }
  }, [state]);
  return (
    <form ref={formRef} action={action} className="grid gap-4">
      <FormMessage state={state} />
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="new-name">Nama</label>
          <input id="new-name" name="name" required className="input" defaultValue={state?.error ? state.fields?.name : undefined} />
        </div>
        <div>
          <label className="label" htmlFor="new-email">Email</label>
          <input id="new-email" name="email" type="email" required autoComplete="off" className="input" defaultValue={state?.error ? state.fields?.email : undefined} />
        </div>
      </div>
      <div>
        <label className="label" htmlFor="new-password">Kata sandi awal</label>
        <div className="flex gap-2">
          <input
            id="new-password"
            name="password"
            type="text"
            required
            minLength={8}
            autoComplete="new-password"
            className="input font-mono"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <button type="button" className="btn-secondary shrink-0" onClick={() => setPassword(suggestPassword())}>
            <Wand2 className="size-4" /> Buatkan
          </button>
        </div>
        <p className="hint">Minimal 8 karakter. Pengguna dapat menggantinya sendiri lewat menu Akun setelah masuk.</p>
      </div>
      <div className="flex justify-end">
        <SubmitButton pending={pending} className="btn-primary">Tambah pengguna</SubmitButton>
      </div>
    </form>
  );
}

export function UserRowActions({ id, name, isSelf, canDelete }: { id: number; name: string; isSelf: boolean; canDelete: boolean }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState(resetUserPasswordAction, undefined);
  const [password, setPassword] = useState("");
  if (isSelf) return <span className="text-xs text-muted">Akun Anda</span>;
  return (
    <div className="flex flex-col items-end gap-2">
      <div className="flex items-center gap-1">
        <button type="button" className="btn-ghost btn-sm" onClick={() => setOpen(!open)} aria-expanded={open}>
          <KeyRound className="size-3.5" /> Reset kata sandi
        </button>
        {canDelete && (
          <form
            action={deleteUserAction}
            onSubmit={(e) => {
              if (!confirm(`Hapus pengguna ${name}? Ia tidak akan bisa masuk lagi.`)) e.preventDefault();
            }}
          >
            <input type="hidden" name="id" value={id} />
            <button className="btn-ghost btn-sm px-2 hover:text-danger" aria-label={`Hapus ${name}`} title="Hapus pengguna">
              <Trash2 className="size-4" />
            </button>
          </form>
        )}
      </div>
      {open && (
        <form action={action} className="flex w-full max-w-sm flex-col gap-2">
          <input type="hidden" name="id" value={id} />
          <FormMessage state={state} />
          <div className="flex gap-2">
            <input
              name="password"
              type="text"
              required
              minLength={8}
              placeholder="Kata sandi baru"
              autoComplete="new-password"
              className="input h-9 font-mono"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-label={`Kata sandi baru untuk ${name}`}
            />
            <button type="button" className="btn-secondary btn-sm h-9" onClick={() => setPassword(suggestPassword())} title="Buatkan kata sandi">
              <Wand2 className="size-3.5" />
            </button>
          </div>
          <SubmitButton pending={pending} className="btn-primary btn-sm self-end">Simpan</SubmitButton>
        </form>
      )}
    </div>
  );
}
