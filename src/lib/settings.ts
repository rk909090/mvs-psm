import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { get, run, now } from "./db";
import { serverSecret } from "./auth";

export async function getSetting(name: string): Promise<string | null> {
  const r = await get<{ value: string | null }>("SELECT value FROM settings WHERE name = ?", [name]);
  return r?.value ?? null;
}

export async function setSetting(name: string, value: string | null) {
  const existing = await get<{ name: string }>("SELECT name FROM settings WHERE name = ?", [name]);
  if (existing) await run("UPDATE settings SET value = ?, updated_at = ? WHERE name = ?", [value, now(), name]);
  else await run("INSERT INTO settings (name, value, updated_at) VALUES (?, ?, ?)", [name, value, now()]);
}

/* ---- secrets at rest: AES-256-GCM with a key derived from the server secret ---- */

const key = () => createHash("sha256").update(`mvs-settings:${serverSecret()}`).digest();

export function encryptSecret(plain: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(), iv);
  const ct = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return `v1:${iv.toString("base64")}:${c.getAuthTag().toString("base64")}:${ct.toString("base64")}`;
}

/** Returns null when the value cannot be decrypted (e.g. the server secret changed). */
export function decryptSecret(stored: string): string | null {
  try {
    const [v, iv, tag, ct] = stored.split(":");
    if (v !== "v1") return null;
    const d = createDecipheriv("aes-256-gcm", key(), Buffer.from(iv, "base64"));
    d.setAuthTag(Buffer.from(tag, "base64"));
    return Buffer.concat([d.update(Buffer.from(ct, "base64")), d.final()]).toString("utf8");
  } catch {
    return null;
  }
}
