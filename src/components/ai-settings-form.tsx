"use client";

import { useActionState, useState } from "react";
import { PlugZap, Trash2 } from "lucide-react";
import { deleteAiKeyAction, saveAiSettingsAction, type FormState } from "@/app/actions";
import { FormMessage, SubmitButton } from "./auth-forms";

const EFFORT_LABEL: Record<string, string> = {
  low: "Rendah — paling cepat & murah",
  medium: "Sedang",
  high: "Tinggi — disarankan untuk analisis",
  xhigh: "Sangat tinggi",
  max: "Maksimum — paling lambat & mahal",
};

export function AiSettingsForm({
  keySource,
  keyHint,
  keyUnreadable,
  model,
  effort,
  efforts,
  guidance,
  defaultModel,
}: {
  keySource: "env" | "database" | null;
  keyHint: string | null;
  keyUnreadable: boolean;
  model: string;
  effort: string;
  efforts: readonly string[];
  guidance: string;
  defaultModel: string;
}) {
  const [state, action, pending] = useActionState(saveAiSettingsAction, undefined);
  const [testState, setTestState] = useState<FormState>(undefined);
  const [testing, setTesting] = useState(false);
  const runTest = async () => {
    setTesting(true);
    setTestState(undefined);
    try {
      const res = await fetch("/admin/ai/test", { cache: "no-store" });
      setTestState((await res.json()) as FormState);
    } catch {
      setTestState({ error: "Tidak bisa menghubungi server aplikasi." });
    } finally {
      setTesting(false);
    }
  };
  return (
    <div className="grid gap-6">
      <div className="rounded-xl border border-line bg-surface-2 p-4 text-sm">
        <div className="font-semibold text-ink">Status API key</div>
        <div className="mt-1 text-ink-2">
          {keySource === "env" && <>Diambil dari variabel lingkungan server <code className="font-mono">OPENROUTER_API_KEY</code> (berakhiran …{keyHint}).</>}
          {keySource === "database" && !keyUnreadable && <>Tersimpan terenkripsi di database (berakhiran …{keyHint}).</>}
          {keySource === "database" && keyUnreadable && <span className="text-danger">Key tersimpan tidak bisa dibaca (kunci server berubah). Masukkan ulang.</span>}
          {!keySource && <span className="text-warning-ink">Belum ada API key.</span>}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" onClick={runTest} className="btn-secondary btn-sm" disabled={!keySource || keyUnreadable || testing}>
            <PlugZap className="size-3.5" /> {testing ? "Menguji…" : "Uji koneksi"}
          </button>
          {keySource === "database" && (
            <form
              action={deleteAiKeyAction}
              onSubmit={(e) => {
                if (!confirm("Hapus API key yang tersimpan? Analisis baru tidak bisa dibuat sampai key diisi lagi.")) e.preventDefault();
              }}
            >
              <button className="btn-ghost btn-sm hover:text-danger">
                <Trash2 className="size-3.5" /> Hapus key
              </button>
            </form>
          )}
        </div>
        <div className="mt-3">
          <FormMessage state={testState} />
        </div>
      </div>

      <form action={action} className="grid gap-5">
        <FormMessage state={state} />
        <div>
          <label className="label" htmlFor="apiKey">
            {keySource === "database" ? "Ganti API key OpenRouter" : "API key OpenRouter"}
          </label>
          <input id="apiKey" name="apiKey" type="password" autoComplete="off" placeholder={keySource ? "Biarkan kosong untuk tetap memakai key saat ini" : "sk-or-…"} className="input font-mono" />
          <p className="hint">Key diverifikasi ke OpenRouter sebelum disimpan, lalu disimpan terenkripsi. Key tidak pernah ditampilkan lagi.</p>
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="model">Model</label>
            <input id="model" name="model" className="input font-mono" defaultValue={model} />
            <p className="hint">ID model di OpenRouter. Bawaan: <code className="font-mono">{defaultModel}</code> (Claude Opus 5.5).</p>
          </div>
          <div>
            <label className="label" htmlFor="effort">Tingkat penalaran (effort)</label>
            <select id="effort" name="effort" className="input" defaultValue={effort}>
              {efforts.map((e) => (
                <option key={e} value={e}>
                  {EFFORT_LABEL[e] ?? e}
                </option>
              ))}
            </select>
            <p className="hint">Makin tinggi makin teliti, tetapi lebih lama dan lebih mahal.</p>
          </div>
        </div>
        <div>
          <label className="label" htmlFor="guidance">
            Panduan interpretasi tambahan <span className="font-normal text-muted">(opsional)</span>
          </label>
          <textarea id="guidance" name="guidance" rows={7} className="input" defaultValue={guidance} placeholder="Tempel di sini isi manual/teori MVS dari IMPAC atau panduan interpretasi internal Human Plus. Isi ini ikut dikirim sebagai acuan bagi AI." />
          <p className="hint">Dokumen sumber MVS yang tersedia hanya berisi pernyataan dan rumus skoring, tanpa landasan teori. Panduan di sini membantu AI menafsirkan sesuai metode Anda.</p>
        </div>
        <div className="flex justify-end">
          <SubmitButton pending={pending} className="btn-primary">Simpan pengaturan</SubmitButton>
        </div>
      </form>
    </div>
  );
}
