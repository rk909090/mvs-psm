"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { ArrowLeft, ArrowRight, Check, Clock, Languages, Loader2, ShieldCheck } from "lucide-react";
import { submitSurveyAction } from "@/app/actions";

type Item = { no: number; en: string; id: string };

const PAGE_SIZE = 10;
const OPTIONS = [
  { v: 1, label: "Sangat Setuju", short: "SS" },
  { v: 2, label: "Setuju", short: "S" },
  { v: 3, label: "Netral", short: "N" },
  { v: 4, label: "Tidak Setuju", short: "TS" },
  { v: 5, label: "Sangat Tidak Setuju", short: "STS" },
];
const LEVELS = [
  { v: 1, name: "Direktur", desc: "Top management" },
  { v: 2, name: "Manager", desc: "Middle management" },
  { v: 3, name: "Supervisor", desc: "Penyelia / manajer lini pertama" },
];

type Identity = { name: string; email: string; phone: string; position: string; department: string; level: number };
type Draft = { identity: Identity; answers: number[]; step: number };

const storageKey = (code: string) => `mvs-draft-${code}`;
const load = (code: string): Draft | null => {
  try {
    const raw = localStorage.getItem(storageKey(code));
    return raw ? (JSON.parse(raw) as Draft) : null;
  } catch {
    return null;
  }
};
const save = (code: string, d: Draft) => {
  try {
    localStorage.setItem(storageKey(code), JSON.stringify(d));
  } catch {
    /* storage unavailable: the survey still works, just without resume */
  }
};

export function ClearDraft({ code }: { code: string }) {
  useEffect(() => {
    try {
      localStorage.removeItem(storageKey(code));
    } catch {}
  }, [code]);
  return null;
}

export function SurveyFlow({ code, company, title, items }: { code: string; company: string; title: string; items: Item[] }) {
  const pages = Math.ceil(items.length / PAGE_SIZE);
  // step 0 = intro, 1 = identity, 2..pages+1 = statements, pages+2 = review
  const lastStep = pages + 2;
  const [step, setStep] = useState(0);
  const [identity, setIdentity] = useState<Identity>({ name: "", email: "", phone: "", position: "", department: "", level: 0 });
  const [answers, setAnswers] = useState<number[]>(() => Array(items.length).fill(0));
  const [en, setEn] = useState(false);
  const [showMissing, setShowMissing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [restored, setRestored] = useState(false);
  const [resumeStep, setResumeStep] = useState(1);
  const [pending, start] = useTransition();
  const topRef = useRef<HTMLDivElement>(null);
  const ready = useRef(false);

  useEffect(() => {
    const d = load(code);
    if (d && d.answers?.length === items.length) {
      // Restoring a draft from localStorage can only happen after hydration (the server has no access to it).
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setIdentity(d.identity);
      setAnswers(d.answers);
      setResumeStep(Math.max(1, Math.min(d.step, lastStep)));
      setRestored(d.answers.some(Boolean) || !!d.identity.name);
    }
    ready.current = true;
  }, [code, items.length, lastStep]);

  useEffect(() => {
    if (ready.current && step > 0) save(code, { identity, answers, step });
  }, [code, identity, answers, step]);

  const answered = answers.filter(Boolean).length;
  const progress = Math.round((answered / items.length) * 100);
  const pageIdx = step - 2;
  const pageItems = useMemo(
    () => (pageIdx >= 0 && pageIdx < pages ? items.slice(pageIdx * PAGE_SIZE, pageIdx * PAGE_SIZE + PAGE_SIZE) : []),
    [items, pageIdx, pages],
  );

  const go = (s: number) => {
    setShowMissing(false);
    setError(null);
    setStep(s);
    requestAnimationFrame(() => topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  const identityValid = identity.name.trim() && identity.position.trim() && identity.level && (!identity.email || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identity.email));

  const next = () => {
    if (step === 1 && !identityValid) {
      setShowMissing(true);
      return;
    }
    if (pageItems.length) {
      const missing = pageItems.find((it) => !answers[it.no - 1]);
      if (missing) {
        setShowMissing(true);
        document.getElementById(`q-${missing.no}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
        return;
      }
    }
    go(step + 1);
  };

  const choose = (no: number, v: number) => {
    setAnswers((a) => {
      const n = [...a];
      n[no - 1] = v;
      return n;
    });
    // gently move to the next unanswered statement on this page
    const nextItem = pageItems.find((it) => it.no > no && !answers[it.no - 1]);
    if (nextItem) {
      setTimeout(() => document.getElementById(`q-${nextItem.no}`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 160);
    }
  };

  const submit = () => {
    const firstMissing = answers.findIndex((a) => !a);
    if (firstMissing >= 0) {
      setError(`Pernyataan nomor ${firstMissing + 1} belum dijawab.`);
      return;
    }
    setError(null);
    start(async () => {
      const res = await submitSurveyAction({ code, ...identity, answers });
      if (res?.error) setError(res.error);
    });
  };

  return (
    <div ref={topRef} className="scroll-mt-24">
      {step > 0 && (
        <div className="sticky top-0 z-20 -mx-4 mb-6 border-b border-line bg-[color-mix(in_oklab,var(--bg)_88%,transparent)] px-4 py-3 backdrop-blur">
          <div className="flex items-center justify-between text-xs font-medium text-ink-2">
            <span>
              {step === 1 ? "Data diri" : step === lastStep ? "Periksa & kirim" : `Bagian ${pageIdx + 1} dari ${pages}`}
            </span>
            <span className="tabular">
              {answered}/{items.length} terjawab
            </span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-surface-3" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-full rounded-full bg-primary transition-[width] duration-500" style={{ width: `${progress}%` }} />
          </div>
        </div>
      )}

      {step === 0 && (
        <div className="space-y-6">
          <div className="card overflow-hidden">
            <div className="border-b border-line px-6 py-8 sm:px-8" style={{ background: "radial-gradient(40rem 16rem at 0% 0%, var(--primary-soft), transparent 70%)" }}>
              <p className="text-xs font-semibold uppercase tracking-wider text-primary">{company}</p>
              <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
              <p className="mt-3 max-w-xl text-sm text-ink-2">
                Survei ini memuat 82 pernyataan tentang konsep, nilai, dan praktik manajemen. Bacalah setiap pernyataan dengan cermat lalu
                pilih jawaban yang paling sesuai dengan pendapat Anda tentang <strong>kondisi yang sebenarnya</strong>.
              </p>
            </div>
            <div className="grid gap-4 px-6 py-6 sm:grid-cols-3 sm:px-8">
              {[
                { icon: Clock, t: "± 15–20 menit", d: "82 pernyataan dalam 9 bagian" },
                { icon: ShieldCheck, t: "Rahasia", d: "Jawaban hanya dipakai untuk analisis" },
                { icon: Check, t: "Tersimpan otomatis", d: "Bisa dilanjutkan bila terputus" },
              ].map(({ icon: Icon, t, d }) => (
                <div key={t} className="flex gap-3">
                  <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary">
                    <Icon className="size-4" />
                  </span>
                  <span>
                    <span className="block text-sm font-semibold">{t}</span>
                    <span className="block text-xs text-muted">{d}</span>
                  </span>
                </div>
              ))}
            </div>
          </div>
          <div className="card p-6 sm:p-8">
            <h2 className="text-sm font-semibold">Pilihan jawaban</h2>
            <ul className="mt-3 grid gap-2 sm:grid-cols-5">
              {OPTIONS.map((o) => (
                <li key={o.v} className="rounded-xl border border-line bg-surface-2 px-3 py-2.5 text-center">
                  <span className="block text-xs font-bold text-primary">{o.short}</span>
                  <span className="block text-xs text-ink-2">{o.label}</span>
                </li>
              ))}
            </ul>
            <p className="mt-4 text-xs text-muted">
              Tidak ada jawaban benar atau salah. Bila ragu terhadap maksud sebuah pernyataan, pilih <strong>Netral</strong>.
            </p>
            {restored && (
              <p className="mt-4 rounded-xl bg-primary-soft px-3.5 py-2.5 text-sm text-primary-ink">
                Kami menemukan jawaban Anda yang belum selesai ({answered} dari {items.length}). Anda dapat melanjutkannya.
              </p>
            )}
            <div className="mt-6 flex justify-end">
              <button className="btn-primary h-11 px-6" onClick={() => go(restored ? resumeStep : 1)}>
                {restored ? "Lanjutkan survei" : "Mulai survei"} <ArrowRight className="size-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {step === 1 && (
        <div className="card p-6 sm:p-8">
          <h2 className="text-lg font-bold tracking-tight">Data diri</h2>
          <p className="mt-1 text-sm text-ink-2">Kolom bertanda * wajib diisi.</p>
          <div className="mt-6 grid gap-5 sm:grid-cols-2">
            <Field label="Nama lengkap *" error={showMissing && !identity.name.trim() ? "Wajib diisi" : undefined} className="sm:col-span-2">
              <input className="input" value={identity.name} onChange={(e) => setIdentity({ ...identity, name: e.target.value })} autoComplete="name" />
            </Field>
            <Field label="Jabatan *" error={showMissing && !identity.position.trim() ? "Wajib diisi" : undefined}>
              <input className="input" value={identity.position} onChange={(e) => setIdentity({ ...identity, position: e.target.value })} autoComplete="organization-title" />
            </Field>
            <Field label="Departemen / bagian">
              <input className="input" value={identity.department} onChange={(e) => setIdentity({ ...identity, department: e.target.value })} />
            </Field>
            <Field label="Email" error={showMissing && identity.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identity.email) ? "Format email tidak valid" : undefined}>
              <input className="input" type="email" value={identity.email} onChange={(e) => setIdentity({ ...identity, email: e.target.value })} autoComplete="email" />
            </Field>
            <Field label="No. WhatsApp">
              <input className="input" type="tel" inputMode="tel" value={identity.phone} onChange={(e) => setIdentity({ ...identity, phone: e.target.value })} autoComplete="tel" />
            </Field>
          </div>
          <fieldset className="mt-6">
            <legend className="label">Level jabatan *</legend>
            <div className="grid gap-2 sm:grid-cols-3">
              {LEVELS.map((l) => (
                <label
                  key={l.v}
                  className="flex cursor-pointer items-start gap-3 rounded-xl border border-line-strong p-3.5 transition-colors hover:border-ink-2 has-[:checked]:border-primary has-[:checked]:bg-primary-soft"
                >
                  <input
                    type="radio"
                    name="level"
                    className="mt-1 accent-[var(--primary)]"
                    checked={identity.level === l.v}
                    onChange={() => setIdentity({ ...identity, level: l.v })}
                  />
                  <span>
                    <span className="block text-sm font-semibold">{l.name}</span>
                    <span className="block text-xs text-muted">{l.desc}</span>
                  </span>
                </label>
              ))}
            </div>
            {showMissing && !identity.level && <p className="mt-1.5 text-xs font-medium text-danger">Pilih level jabatan Anda</p>}
          </fieldset>
        </div>
      )}

      {pageItems.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-ink-2">
              Pernyataan {pageItems[0].no}–{pageItems[pageItems.length - 1].no}
            </h2>
            <button type="button" onClick={() => setEn(!en)} className={`btn-sm btn ${en ? "bg-primary-soft text-primary-ink" : "btn-ghost"}`} aria-pressed={en}>
              <Languages className="size-3.5" /> English
            </button>
          </div>
          {pageItems.map((it) => {
            const val = answers[it.no - 1];
            const missing = showMissing && !val;
            return (
              <fieldset
                key={it.no}
                id={`q-${it.no}`}
                className={`card scroll-mt-28 p-5 transition-[border-color,box-shadow] sm:p-6 ${missing ? "border-danger ring-4 ring-[var(--danger-soft)]" : val ? "border-line" : ""}`}
              >
                <legend className="sr-only">Pernyataan {it.no}</legend>
                <div className="flex gap-3">
                  <span className={`grid size-8 shrink-0 place-items-center rounded-lg text-xs font-bold tabular ${val ? "bg-primary text-white" : "bg-surface-3 text-ink-2"}`}>
                    {val ? <Check className="size-4" /> : it.no}
                  </span>
                  <div>
                    <p className="text-[15px] font-medium leading-relaxed text-ink">{it.id}</p>
                    {en && <p className="mt-1 text-sm italic text-muted">{it.en}</p>}
                  </div>
                </div>
                <div className="mt-4 grid gap-2 sm:grid-cols-5">
                  {OPTIONS.map((o) => (
                    <label
                      key={o.v}
                      className="group flex cursor-pointer items-center gap-3 rounded-xl border border-line-strong px-3.5 py-2.5 text-sm transition-all hover:border-primary hover:bg-primary-soft has-[:checked]:border-primary has-[:checked]:bg-primary has-[:checked]:text-white has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-[var(--ring)] sm:flex-col sm:gap-0.5 sm:px-2 sm:py-3 sm:text-center"
                    >
                      <input type="radio" name={`q${it.no}`} value={o.v} checked={val === o.v} onChange={() => choose(it.no, o.v)} className="sr-only" />
                      <span className="text-xs font-bold opacity-80 sm:text-[11px]">{o.short}</span>
                      <span className="font-medium sm:text-xs">{o.label}</span>
                    </label>
                  ))}
                </div>
                {missing && <p className="mt-2 text-xs font-medium text-danger">Pernyataan ini belum dijawab</p>}
              </fieldset>
            );
          })}
        </div>
      )}

      {step === lastStep && (
        <div className="card p-6 sm:p-8">
          <h2 className="text-lg font-bold tracking-tight">Periksa & kirim</h2>
          <p className="mt-1 text-sm text-ink-2">Pastikan data diri sudah benar. Setelah dikirim, jawaban tidak dapat diubah.</p>
          <dl className="mt-6 grid gap-4 rounded-xl border border-line bg-surface-2 p-4 text-sm sm:grid-cols-2">
            {[
              ["Nama", identity.name],
              ["Jabatan", identity.position],
              ["Departemen", identity.department || "—"],
              ["Level", LEVELS.find((l) => l.v === identity.level)?.name ?? "—"],
              ["Email", identity.email || "—"],
              ["No. WhatsApp", identity.phone || "—"],
            ].map(([k, v]) => (
              <div key={k}>
                <dt className="text-xs text-muted">{k}</dt>
                <dd className="font-medium">{v}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-4 flex items-center gap-2 text-sm">
            <span className={`grid size-6 place-items-center rounded-full ${answered === items.length ? "bg-success-soft text-success" : "bg-danger-soft text-danger"}`}>
              <Check className="size-3.5" />
            </span>
            {answered} dari {items.length} pernyataan terjawab
          </div>
          {error && (
            <p role="alert" className="mt-4 rounded-xl bg-danger-soft px-3.5 py-2.5 text-sm text-danger">
              {error}
            </p>
          )}
        </div>
      )}

      {step > 0 && (
        <div className="sticky bottom-0 z-20 -mx-4 mt-6 border-t border-line bg-[color-mix(in_oklab,var(--bg)_90%,transparent)] px-4 py-3 backdrop-blur sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:p-0 sm:backdrop-blur-none">
          <div className="flex items-center justify-between gap-3">
            <button className="btn-secondary" onClick={() => go(step - 1)} disabled={pending}>
              <ArrowLeft className="size-4" /> Kembali
            </button>
            {step < lastStep ? (
              <button className="btn-primary px-6" onClick={next}>
                Lanjut <ArrowRight className="size-4" />
              </button>
            ) : (
              <button className="btn-primary px-6" onClick={submit} disabled={pending}>
                {pending ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
                Kirim jawaban
              </button>
            )}
          </div>
          {showMissing && pageItems.length > 0 && (
            <p className="mt-2 text-center text-xs font-medium text-danger">Jawab semua pernyataan di bagian ini untuk melanjutkan.</p>
          )}
        </div>
      )}
    </div>
  );
}

function Field({ label, error, children, className = "" }: { label: string; error?: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="label">{label}</span>
      {children}
      {error && <span className="mt-1.5 block text-xs font-medium text-danger">{error}</span>}
    </label>
  );
}
