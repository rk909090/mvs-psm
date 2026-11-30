import { getCurrentUser } from "@/lib/auth";
import { getAiConfig } from "@/lib/ai/config";
import { AiError, checkKey } from "@/lib/ai/openrouter";

/**
 * Connection test for the AI settings page. A route handler rather than a server action: it changes
 * nothing, and it avoids re-rendering the page while the request is still in the action phase.
 */
export async function GET() {
  if (!(await getCurrentUser())) return Response.json({ error: "Tidak terautentikasi." }, { status: 401 });
  const cfg = await getAiConfig();
  if (!cfg.apiKey) {
    return Response.json({ error: cfg.keyUnreadable ? "API key tersimpan tidak bisa dibaca. Masukkan ulang." : "Belum ada API key." });
  }
  try {
    const k = await checkKey(cfg.apiKey);
    const remaining = k.limitRemaining === null ? "tanpa batas kredit pada key" : "sisa batas key USD " + k.limitRemaining.toFixed(2);
    return Response.json({ ok: "Koneksi berhasil" + (k.label ? ` (key "${k.label}")` : "") + ": " + remaining + "." }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return Response.json({ error: e instanceof AiError ? e.message : "Tidak bisa terhubung ke OpenRouter." }, { headers: { "Cache-Control": "no-store" } });
  }
}
