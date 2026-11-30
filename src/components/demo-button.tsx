"use client";

import { useFormStatus } from "react-dom";
import { FlaskConical, Loader2 } from "lucide-react";
import { seedDemoAction } from "@/app/actions";

function Inner() {
  const { pending } = useFormStatus();
  return (
    <button className="btn-secondary" disabled={pending} title="Membuat perusahaan contoh dengan data PRE dan POST (dummy)">
      {pending ? <Loader2 className="size-4 animate-spin" /> : <FlaskConical className="size-4" />}
      {pending ? "Membuat data demo…" : "Muat data demo"}
    </button>
  );
}

/** Admin-only: creates "PT Sentosa Jaya Abadi (DEMO)" with 48 dummy participants, PRE and POST. */
export function DemoButton() {
  return (
    <form
      action={seedDemoAction}
      onSubmit={(e) => {
        if (!confirm("Buat perusahaan contoh “PT Sentosa Jaya Abadi (DEMO)” berisi data dummy PRE dan POST (48 peserta)? Bisa dihapus kapan saja.")) e.preventDefault();
      }}
    >
      <Inner />
    </form>
  );
}
