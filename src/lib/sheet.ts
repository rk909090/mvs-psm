import "server-only";
import { readSheet } from "read-excel-file/node";
import { parseCsv } from "./csv";

export class SheetError extends Error {}

const cellText = (v: unknown): string => {
  if (v === null || v === undefined) return "";
  if (v instanceof Date) return v.toISOString();
  if (typeof v === "number") return Number.isFinite(v) ? String(v) : "";
  return String(v).trim();
};

/**
 * Reads an uploaded table as rows of text: Excel .xlsx (first worksheet) or CSV.
 * The format is detected from the file's bytes, not from its name.
 */
export async function readTable(file: File): Promise<{ rows: string[][]; format: "xlsx" | "csv" }> {
  const buf = Buffer.from(await file.arrayBuffer());
  // .xlsx is a ZIP container ("PK\x03\x04")
  if (buf.length > 4 && buf[0] === 0x50 && buf[1] === 0x4b && buf[2] === 0x03 && buf[3] === 0x04) {
    try {
      const data = await readSheet(buf);
      return { rows: data.map((row) => row.map(cellText)), format: "xlsx" };
    } catch {
      throw new SheetError("File Excel tidak bisa dibaca. Pastikan formatnya .xlsx dan tidak rusak atau dilindungi kata sandi.");
    }
  }
  // legacy binary .xls (OLE2 compound file)
  if (buf.length > 4 && buf[0] === 0xd0 && buf[1] === 0xcf && buf[2] === 0x11 && buf[3] === 0xe0) {
    throw new SheetError("Format .xls (Excel 97–2003) belum didukung. Buka di Excel lalu simpan ulang sebagai .xlsx atau CSV.");
  }
  return { rows: parseCsv(buf.toString("utf8")), format: "csv" };
}
