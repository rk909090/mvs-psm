"use client";

import { Printer } from "lucide-react";

export function PrintButton({ label = "Cetak / PDF" }: { label?: string }) {
  return (
    <button type="button" className="btn-secondary no-print" onClick={() => window.print()}>
      <Printer className="size-4" /> {label}
    </button>
  );
}
