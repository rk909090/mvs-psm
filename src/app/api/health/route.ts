import { dbHealth } from "@/lib/db";

/** Liveness + database check. Reveals only the driver type and whether the PRE/POST uniqueness index is active, never connection details or data. */
export async function GET() {
  try {
    const h = await dbHealth();
    return Response.json({ ok: h.ok, db: h.dialect, uniqueIndex: h.uniqueIndex }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ ok: false, db: "error" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
