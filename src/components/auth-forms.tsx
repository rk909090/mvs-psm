"use client";

import { useActionState } from "react";
import { Loader2 } from "lucide-react";
import { loginAction, setupAction, changePasswordAction, type FormState } from "@/app/actions";

export function FormMessage({ state }: { state: FormState }) {
  if (!state?.error && !state?.ok) return null;
  return (
    <div
      role={state.error ? "alert" : "status"}
      className={`rounded-xl px-3.5 py-2.5 text-sm ${state.error ? "bg-danger-soft text-danger" : "bg-success-soft text-success"}`}
    >
      {state.error ?? state.ok}
    </div>
  );
}

export function SubmitButton({
  pending,
  children,
  className = "btn-primary w-full",
  disabled = false,
}: {
  pending: boolean;
  children: React.ReactNode;
  className?: string;
  disabled?: boolean;
}) {
  return (
    <button type="submit" className={className} disabled={pending || disabled}>
      {pending && <Loader2 className="size-4 animate-spin" />}
      {children}
    </button>
  );
}

export function LoginForm() {
  const [state, action, pending] = useActionState(loginAction, undefined);
  return (
    <form action={action} className="space-y-4">
      <FormMessage state={state} />
      <div>
        <label className="label" htmlFor="email">Email</label>
        <input id="email" name="email" type="email" autoComplete="username" required className="input" defaultValue={state?.fields?.email} />
      </div>
      <div>
        <label className="label" htmlFor="password">Kata sandi</label>
        <input id="password" name="password" type="password" autoComplete="current-password" required className="input" />
      </div>
      <SubmitButton pending={pending}>Masuk</SubmitButton>
    </form>
  );
}

export function SetupForm({ needsToken = false }: { needsToken?: boolean }) {
  const [state, action, pending] = useActionState(setupAction, undefined);
  return (
    <form action={action} className="space-y-4">
      <FormMessage state={state} />
      {needsToken && (
        <div>
          <label className="label" htmlFor="token">Kode penyiapan</label>
          <input id="token" name="token" required autoComplete="off" className="input font-mono" />
          <p className="hint">Kode sekali pakai dari pengelola server, untuk mencegah orang lain mendaftar sebagai admin.</p>
        </div>
      )}
      <div>
        <label className="label" htmlFor="name">Nama</label>
        <input id="name" name="name" required className="input" defaultValue={state?.fields?.name} />
      </div>
      <div>
        <label className="label" htmlFor="email">Email</label>
        <input id="email" name="email" type="email" autoComplete="username" required className="input" defaultValue={state?.fields?.email} />
      </div>
      <div>
        <label className="label" htmlFor="password">Kata sandi</label>
        <input id="password" name="password" type="password" autoComplete="new-password" minLength={8} required className="input" />
        <p className="hint">Minimal 8 karakter.</p>
      </div>
      <SubmitButton pending={pending}>Buat akun admin</SubmitButton>
    </form>
  );
}

export function ChangePasswordForm() {
  const [state, action, pending] = useActionState(changePasswordAction, undefined);
  return (
    <form action={action} className="grid gap-4 sm:max-w-md">
      <FormMessage state={state} />
      <div>
        <label className="label" htmlFor="current">Kata sandi saat ini</label>
        <input id="current" name="current" type="password" autoComplete="current-password" required className="input" />
      </div>
      <div>
        <label className="label" htmlFor="next">Kata sandi baru</label>
        <input id="next" name="next" type="password" autoComplete="new-password" minLength={8} required className="input" />
      </div>
      <SubmitButton pending={pending} className="btn-secondary w-fit">Ubah kata sandi</SubmitButton>
    </form>
  );
}
