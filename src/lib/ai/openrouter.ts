import "server-only";
import type { Effort } from "./config";

/**
 * Minimal OpenRouter client (Chat Completions). Request/response shapes follow
 * https://openrouter.ai/docs/api/reference/overview and the reasoning guide
 * https://openrouter.ai/docs/use-cases/reasoning-tokens.
 */
const BASE = process.env.OPENROUTER_BASE_URL ?? "https://openrouter.ai/api/v1";

// Share of max_tokens OpenRouter gives to reasoning for each effort (from the reasoning guide).
const REASONING_SHARE: Record<Effort, number> = { low: 0.2, medium: 0.5, high: 0.8, xhigh: 0.95, max: 0.95 };
const ANSWER_TOKENS = 6000; // room kept for the written analysis itself

export class AiError extends Error {
  constructor(
    message: string,
    public status?: number,
  ) {
    super(message);
  }
}

function explain(status: number, body: string): string {
  let detail = "";
  try {
    detail = JSON.parse(body)?.error?.message ?? "";
  } catch {}
  const suffix = detail ? ` (${detail.slice(0, 200)})` : "";
  switch (status) {
    case 401:
      return `API key OpenRouter ditolak — periksa kembali key-nya${suffix}.`;
    case 402:
      return `Kredit OpenRouter tidak cukup atau batas key tercapai${suffix}.`;
    case 403:
      return `Batas anggaran OpenRouter tercapai${suffix}.`;
    case 404:
      return `Model tidak ditemukan di OpenRouter — periksa ID model${suffix}.`;
    case 429:
      return `Terlalu banyak permintaan ke OpenRouter, coba lagi beberapa saat lagi${suffix}.`;
    default:
      return `OpenRouter mengembalikan HTTP ${status}${suffix}.`;
  }
}

/** fetch() that turns network failures into an AiError carrying the low-level cause (e.g. ENOTFOUND). */
async function call(url: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(url, init);
  } catch (e) {
    if (e instanceof Error && e.name === "TimeoutError") throw e;
    const cause = (e as { cause?: { code?: string; message?: string } })?.cause;
    const detail = cause?.code ?? cause?.message ?? (e instanceof Error ? e.message : String(e));
    throw new AiError(`Tidak bisa terhubung ke OpenRouter (${detail}).`);
  }
}

export async function checkKey(apiKey: string) {
  const res = await call(`${BASE}/key`, {
    headers: { Authorization: `Bearer ${apiKey}` },
    signal: AbortSignal.timeout(20000),
  });
  const text = await res.text();
  if (!res.ok) throw new AiError(explain(res.status, text), res.status);
  const data = JSON.parse(text)?.data ?? {};
  return {
    label: (data.label as string | undefined) ?? null,
    limitRemaining: (data.limit_remaining as number | null | undefined) ?? null,
    usage: (data.usage as number | undefined) ?? null,
  };
}

export type Completion = { text: string; model: string; cost: number | null; tokensIn: number | null; tokensOut: number | null };

export async function complete(opts: { apiKey: string; model: string; effort: Effort; system: string; user: string }): Promise<Completion> {
  const maxTokens = Math.min(128000, Math.ceil(ANSWER_TOKENS / (1 - REASONING_SHARE[opts.effort])));
  const res = await call(`${BASE}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${opts.apiKey}`,
      "Content-Type": "application/json",
      "X-OpenRouter-Title": "MVS Analysis",
    },
    body: JSON.stringify({
      model: opts.model,
      messages: [
        { role: "system", content: opts.system },
        { role: "user", content: opts.user },
      ],
      max_tokens: maxTokens,
      // reasoning is mandatory for Claude Opus 5.5 on OpenRouter; keep it out of the response body
      reasoning: { effort: opts.effort, exclude: true },
    }),
    signal: AbortSignal.timeout(300000),
  });
  const body = await res.text();
  if (!res.ok) throw new AiError(explain(res.status, body), res.status);
  let json: {
    model?: string;
    choices?: { message?: { content?: string | null }; finish_reason?: string; error?: { message?: string } }[];
    usage?: { cost?: number; prompt_tokens?: number; completion_tokens?: number };
  };
  try {
    json = JSON.parse(body);
  } catch {
    throw new AiError("Respons OpenRouter tidak bisa dibaca.");
  }
  const choice = json.choices?.[0];
  if (choice?.error) throw new AiError(`Model gagal menjawab: ${choice.error.message ?? "tanpa keterangan"}.`);
  const text = (choice?.message?.content ?? "").trim();
  if (choice?.finish_reason === "length") throw new AiError("Jawaban model terpotong karena batas panjang. Coba turunkan tingkat penalaran (effort) lalu ulangi.");
  if (choice?.finish_reason === "content_filter") throw new AiError("Model menolak permintaan ini (content filter).");
  if (!text) throw new AiError("Model tidak mengembalikan teks.");
  return {
    text,
    model: json.model ?? opts.model,
    cost: typeof json.usage?.cost === "number" ? json.usage.cost : null,
    tokensIn: json.usage?.prompt_tokens ?? null,
    tokensOut: json.usage?.completion_tokens ?? null,
  };
}
