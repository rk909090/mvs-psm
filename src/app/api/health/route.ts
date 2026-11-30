import { dbHealth } from "@/lib/db";

/** Liveness + database check. Reveals only the driver type, never connection details. */
export async function GET() {
  try {
    const h = await dbHealth();
    return Response.json({ ok: h.ok, db: h.dialect }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ ok: false, db: "error" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
