import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { all, get, run, now } from "./db";

const COOKIE = "mvs_session";
const MAX_AGE = 60 * 60 * 12; // 12 hours

/** Server-side secret (SESSION_SECRET or the persisted fallback); also used to encrypt stored settings. */
export function serverSecret(): string {
  if (process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 32) return process.env.SESSION_SECRET;
  // Fallback: a random secret persisted next to the SQLite file (set SESSION_SECRET in production).
  const file = path.resolve(/*turbopackIgnore: true*/ path.dirname(process.env.SQLITE_PATH ?? "./data/mvs.sqlite"), ".session-secret");
  try {
    return fs.readFileSync(file, "utf8").trim();
  } catch {
    const s = randomBytes(48).toString("hex");
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, s, { mode: 0o600 });
    return s;
  }
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16);
  const hash = scryptSync(password, salt, 64);
  return `scrypt$${salt.toString("hex")}$${hash.toString("hex")}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [scheme, saltHex, hashHex] = stored.split("$");
  if (scheme !== "scrypt" || !saltHex || !hashHex) return false;
  const expected = Buffer.from(hashHex, "hex");
  const actual = scryptSync(password, Buffer.from(saltHex, "hex"), expected.length);
  return timingSafeEqual(expected, actual);
}

const sign = (payload: string) => createHmac("sha256", serverSecret()).update(payload).digest("base64url");

function makeToken(userId: number) {
  const payload = `${userId}.${Math.floor(Date.now() / 1000) + MAX_AGE}`;
  return `${payload}.${sign(payload)}`;
}

function readToken(token: string | undefined): number | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const payload = `${parts[0]}.${parts[1]}`;
  const expected = Buffer.from(sign(payload));
  const given = Buffer.from(parts[2]);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  if (Number(parts[1]) < Date.now() / 1000) return null;
  return Number(parts[0]);
}

export type User = { id: number; name: string; email: string };

export async function getCurrentUser(): Promise<User | null> {
  await connection(); // the session check compares against the current time: request-time only
  const id = readToken((await cookies()).get(COOKIE)?.value);
  if (!id) return null;
  const u = await get<User>("SELECT id, name, email FROM users WHERE id = ?", [id]);
  return u ? { ...u, id: Number(u.id) } : null;
}

/** Use at the top of every admin page component and server action. */
export async function requireUser(): Promise<User> {
  const u = await getCurrentUser();
  if (!u) redirect("/login");
  return u;
}

export async function hasUsers(): Promise<boolean> {
  const r = await all<{ c: number }>("SELECT COUNT(*) AS c FROM users");
  return Number(r[0]?.c ?? 0) > 0;
}

export async function createUser(name: string, email: string, password: string) {
  const r = await run("INSERT INTO users (email, name, password_hash, created_at) VALUES (?, ?, ?, ?)", [
    email.toLowerCase(),
    name,
    hashPassword(password),
    now(),
  ]);
  return r.insertId;
}

export async function findUserForLogin(email: string, password: string): Promise<User | null> {
  const u = await get<User & { password_hash: string }>("SELECT * FROM users WHERE email = ?", [email.toLowerCase()]);
  if (!u || !verifyPassword(password, u.password_hash)) return null;
  return { id: Number(u.id), name: u.name, email: u.email };
}

export async function startSession(userId: number) {
  (await cookies()).set(COOKIE, makeToken(userId), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function endSession() {
  (await cookies()).delete(COOKIE);
}

export type UserRow = User & { created_at: string };

export async function listUsers(): Promise<UserRow[]> {
  const rows = await all<UserRow>("SELECT id, name, email, created_at FROM users ORDER BY created_at ASC");
  return rows.map((u) => ({ ...u, id: Number(u.id) }));
}

export async function emailTaken(email: string): Promise<boolean> {
  const u = await get<{ id: number }>("SELECT id FROM users WHERE email = ?", [email.toLowerCase()]);
  return Boolean(u);
}

export async function deleteUser(id: number) {
  await run("DELETE FROM users WHERE id = ?", [id]);
}

export async function updatePassword(userId: number, password: string) {
  await run("UPDATE users SET password_hash = ? WHERE id = ?", [hashPassword(password), userId]);
}
