import "server-only";
import { connection } from "next/server";
import path from "node:path";
import fs from "node:fs";
import { companyKey } from "./company";

/**
 * Minimal database adapter.
 *  - DATABASE_URL=mysql://user:pass@127.0.0.1:3306/dbname  -> MySQL (production / Hostinger)
 *  - otherwise                                             -> SQLite file (local development)
 * All queries use `?` placeholders and portable SQL so both drivers run the same statements.
 */
type Row = Record<string, unknown>;
type RunResult = { insertId: number; changes: number };

interface Driver {
  dialect: "mysql" | "sqlite";
  all<T = Row>(sql: string, params?: unknown[]): Promise<T[]>;
  run(sql: string, params?: unknown[]): Promise<RunResult>;
}

const SCHEMA: Record<Driver["dialect"], string[]> = {
  sqlite: [
    `CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email VARCHAR(190) NOT NULL UNIQUE,
      name VARCHAR(190) NOT NULL,
      password_hash VARCHAR(255) NOT NULL,
      created_at VARCHAR(30) NOT NULL)`,
    `CREATE TABLE IF NOT EXISTS projects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code VARCHAR(40) NOT NULL UNIQUE,
      company VARCHAR(190) NOT NULL,
      title VARCHAR(190) NOT NULL,
      phase VARCHAR(8) NOT NULL DEFAULT 'PRE',
      status VARCHAR(10) NOT NULL DEFAULT 'open',
      notes TEXT,
      created_at VARCHAR(30) NOT NULL,
      updated_at VARCHAR(30) NOT NULL)`,
    `CREATE TABLE IF NOT EXISTS respondents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id INTEGER NOT NULL,
      name VARCHAR(190) NOT NULL,
      email VARCHAR(190),
      phone VARCHAR(40),
      position VARCHAR(190),
      department VARCHAR(190),
      level INTEGER NOT NULL,
      answers VARCHAR(82) NOT NULL,
      source VARCHAR(10) NOT NULL DEFAULT 'form',
      created_at VARCHAR(30) NOT NULL)`,
    `CREATE INDEX IF NOT EXISTS idx_respondents_project ON respondents(project_id)`,
    `CREATE TABLE IF NOT EXISTS settings (
      name VARCHAR(100) PRIMARY KEY,
      value TEXT,
      updated_at VARCHAR(30) NOT NULL)`,
    `CREATE TABLE IF NOT EXISTS analyses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      scope VARCHAR(10) NOT NULL,
      project_id INTEGER NOT NULL,
      other_project_id INTEGER,
      status VARCHAR(10) NOT NULL,
      model VARCHAR(120),
      content TEXT,
      error TEXT,
      input_hash VARCHAR(64),
      cost VARCHAR(20),
      tokens_in INTEGER,
      tokens_out INTEGER,
      created_by INTEGER,
      created_at VARCHAR(30) NOT NULL,
      updated_at VARCHAR(30) NOT NULL)`,
    `CREATE INDEX IF NOT EXISTS idx_analyses_target ON analyses(scope, project_id, other_project_id)`,
  ],
  mysql: [
    `CREATE TABLE IF NOT EXISTS users (
      id INT AUTO_INCREMENT PRIMARY KEY,
      email VARCHAR(190) NOT NULL UNIQUE,
      name VARCHAR(190) NOT NULL,
      password_hash VARCHAR(255) NOT NULL,
      created_at VARCHAR(30) NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
    `CREATE TABLE IF NOT EXISTS projects (
      id INT AUTO_INCREMENT PRIMARY KEY,
      code VARCHAR(40) NOT NULL UNIQUE,
      company VARCHAR(190) NOT NULL,
      title VARCHAR(190) NOT NULL,
      phase VARCHAR(8) NOT NULL DEFAULT 'PRE',
      status VARCHAR(10) NOT NULL DEFAULT 'open',
      notes TEXT,
      created_at VARCHAR(30) NOT NULL,
      updated_at VARCHAR(30) NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
    `CREATE TABLE IF NOT EXISTS respondents (
      id INT AUTO_INCREMENT PRIMARY KEY,
      project_id INT NOT NULL,
      name VARCHAR(190) NOT NULL,
      email VARCHAR(190),
      phone VARCHAR(40),
      position VARCHAR(190),
      department VARCHAR(190),
      level TINYINT NOT NULL,
      answers CHAR(82) NOT NULL,
      source VARCHAR(10) NOT NULL DEFAULT 'form',
      created_at VARCHAR(30) NOT NULL,
      INDEX idx_respondents_project (project_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
    `CREATE TABLE IF NOT EXISTS settings (
      name VARCHAR(100) PRIMARY KEY,
      value TEXT,
      updated_at VARCHAR(30) NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
    `CREATE TABLE IF NOT EXISTS analyses (
      id INT AUTO_INCREMENT PRIMARY KEY,
      scope VARCHAR(10) NOT NULL,
      project_id INT NOT NULL,
      other_project_id INT,
      status VARCHAR(10) NOT NULL,
      model VARCHAR(120),
      content MEDIUMTEXT,
      error TEXT,
      input_hash VARCHAR(64),
      cost VARCHAR(20),
      tokens_in INT,
      tokens_out INT,
      created_by INT,
      created_at VARCHAR(30) NOT NULL,
      updated_at VARCHAR(30) NOT NULL,
      INDEX idx_analyses_target (scope, project_id, other_project_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  ],
};

async function createDriver(): Promise<Driver> {
  const url = process.env.DATABASE_URL ?? "";
  if (url.startsWith("mysql://")) {
    const mysql = await import("mysql2/promise");
    const pool = mysql.createPool({ uri: url, connectionLimit: 5, charset: "utf8mb4" });
    return {
      dialect: "mysql",
      async all<T>(sql: string, params: unknown[] = []) {
        const [rows] = await pool.query(sql, params);
        return rows as T[];
      },
      async run(sql: string, params: unknown[] = []) {
        const [res] = await pool.query(sql, params);
        const r = res as { insertId?: number; affectedRows?: number };
        return { insertId: Number(r.insertId ?? 0), changes: Number(r.affectedRows ?? 0) };
      },
    };
  }
  const { DatabaseSync } = await import("node:sqlite");
  const file = path.resolve(/*turbopackIgnore: true*/ process.env.SQLITE_PATH ?? "./data/mvs.sqlite");
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");
  const norm = (params: unknown[]) => params.map((p) => (p === undefined ? null : p)) as never[];
  return {
    dialect: "sqlite",
    async all<T>(sql: string, params: unknown[] = []) {
      return db.prepare(sql).all(...norm(params)) as T[];
    },
    async run(sql: string, params: unknown[] = []) {
      const r = db.prepare(sql).run(...norm(params));
      return { insertId: Number(r.lastInsertRowid), changes: Number(r.changes) };
    },
  };
}

const g = globalThis as unknown as { __mvsDb?: Promise<Driver> };

/**
 * Idempotent migrations for databases created by earlier versions.
 * 1. projects.company_key (normalised company name), back-filled from projects.company.
 * 2. UNIQUE (company_key, phase): at most one PRE and one POST per company, enforced by the database.
 */
async function migrate(d: Driver) {
  const hasColumn =
    d.dialect === "sqlite"
      ? (await d.all<{ name: string }>("PRAGMA table_info(projects)")).some((c) => c.name === "company_key")
      : Number(
          (
            await d.all<{ c: number }>(
              "SELECT COUNT(*) AS c FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'projects' AND COLUMN_NAME = 'company_key'",
            )
          )[0]?.c ?? 0,
        ) > 0;
  if (!hasColumn) await d.run("ALTER TABLE projects ADD COLUMN company_key VARCHAR(190)");

  const missing = await d.all<{ id: number; company: string }>("SELECT id, company FROM projects WHERE company_key IS NULL OR company_key = ''");
  for (const r of missing) await d.run("UPDATE projects SET company_key = ? WHERE id = ?", [companyKey(String(r.company)), r.id]);

  try {
    if (d.dialect === "sqlite") {
      await d.run("CREATE UNIQUE INDEX IF NOT EXISTS ux_projects_company_phase ON projects(company_key, phase)");
    } else {
      const idx = await d.all<{ c: number }>(
        "SELECT COUNT(*) AS c FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'projects' AND INDEX_NAME = 'ux_projects_company_phase'",
      );
      if (Number(idx[0]?.c ?? 0) === 0) await d.run("CREATE UNIQUE INDEX ux_projects_company_phase ON projects (company_key, phase)");
    }
  } catch (e) {
    // Only possible if older data already holds duplicates; the application checks still prevent new ones.
    console.error("[mvs] could not create unique index on projects(company_key, phase):", e);
  }
}

async function driver(): Promise<Driver> {
  g.__mvsDb ??= (async () => {
    const d = await createDriver();
    for (const stmt of SCHEMA[d.dialect]) await d.run(stmt);
    await migrate(d);
    return d;
  })();
  return g.__mvsDb;
}

/** True when an insert/update failed because of a UNIQUE constraint (MySQL or SQLite). */
export function isUniqueViolation(e: unknown): boolean {
  const err = e as { code?: string; errno?: number; message?: string };
  return err?.code === "ER_DUP_ENTRY" || err?.errno === 1062 || /UNIQUE constraint failed/i.test(err?.message ?? "");
}

/** Every query waits for a real request, so nothing from the database is baked in at build time. */
export async function all<T = Row>(sql: string, params: unknown[] = []): Promise<T[]> {
  await connection();
  return (await driver()).all<T>(sql, params);
}
export async function get<T = Row>(sql: string, params: unknown[] = []): Promise<T | undefined> {
  return (await all<T>(sql, params))[0];
}
export async function run(sql: string, params: unknown[] = []): Promise<RunResult> {
  await connection();
  return (await driver()).run(sql, params);
}

/**
 * Same as run(), for background work scheduled with next/server `after()`, which runs once the
 * response is finished — outside the request where connection() applies.
 */
export async function runInBackground(sql: string, params: unknown[] = []): Promise<RunResult> {
  return (await driver()).run(sql, params);
}

export const now = () => new Date().toISOString();

/** For the health check: which driver is active and whether a trivial query succeeds. */
export async function dbHealth(): Promise<{ dialect: Driver["dialect"]; ok: boolean; uniqueIndex: boolean }> {
  await connection();
  const d = await driver();
  const rows = await d.all<{ ok: number }>("SELECT 1 AS ok");
  const idx =
    d.dialect === "sqlite"
      ? (await d.all<{ name: string }>("PRAGMA index_list(projects)")).some((i) => i.name === "ux_projects_company_phase")
      : Number(
          (
            await d.all<{ c: number }>(
              "SELECT COUNT(*) AS c FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'projects' AND INDEX_NAME = 'ux_projects_company_phase'",
            )
          )[0]?.c ?? 0,
        ) > 0;
  return { dialect: d.dialect, ok: Number(rows[0]?.ok) === 1, uniqueIndex: idx };
}
