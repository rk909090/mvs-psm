import "server-only";
import { decryptSecret, encryptSecret, getSetting, setSetting } from "../settings";

/** Model ID as published by OpenRouter (verified against GET https://openrouter.ai/api/v1/models). */
export const DEFAULT_MODEL = "anthropic/claude-opus-5.5";
/** OpenRouter lists reasoning as mandatory for this model with efforts low…max. */
export const EFFORTS = ["low", "medium", "high", "xhigh", "max"] as const;
export type Effort = (typeof EFFORTS)[number];
export const DEFAULT_EFFORT: Effort = "high";

export type AiConfig = {
  apiKey: string | null;
  keySource: "env" | "database" | null;
  keyUnreadable: boolean;
  keyHint: string | null; // last 4 characters only
  model: string;
  effort: Effort;
  guidance: string;
};

export async function getAiConfig(): Promise<AiConfig> {
  const [storedKey, model, effort, guidance] = await Promise.all([
    getSetting("openrouter_api_key"),
    getSetting("ai_model"),
    getSetting("ai_effort"),
    getSetting("ai_guidance"),
  ]);
  let apiKey: string | null = null;
  let keySource: AiConfig["keySource"] = null;
  let keyUnreadable = false;
  if (process.env.OPENROUTER_API_KEY) {
    apiKey = process.env.OPENROUTER_API_KEY;
    keySource = "env";
  } else if (storedKey) {
    apiKey = decryptSecret(storedKey);
    keySource = "database";
    keyUnreadable = apiKey === null;
  }
  return {
    apiKey,
    keySource,
    keyUnreadable,
    keyHint: apiKey ? apiKey.slice(-4) : null,
    model: model?.trim() || DEFAULT_MODEL,
    effort: (EFFORTS as readonly string[]).includes(effort ?? "") ? (effort as Effort) : DEFAULT_EFFORT,
    guidance: guidance ?? "",
  };
}

export async function saveAiConfig(input: { apiKey?: string; model: string; effort: string; guidance: string }) {
  if (input.apiKey) await setSetting("openrouter_api_key", encryptSecret(input.apiKey));
  await setSetting("ai_model", input.model.trim() || DEFAULT_MODEL);
  await setSetting("ai_effort", (EFFORTS as readonly string[]).includes(input.effort) ? input.effort : DEFAULT_EFFORT);
  await setSetting("ai_guidance", input.guidance.slice(0, 20000));
}

export async function deleteStoredKey() {
  await setSetting("openrouter_api_key", null);
}
