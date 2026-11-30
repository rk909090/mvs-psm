import "server-only";
import type { CompanyCard } from "./data";
import type { BoardCompany } from "@/components/company-board";

/** Narrows company cards to the fields the client board needs. */
export function toBoard(companies: CompanyCard[]): BoardCompany[] {
  const phase = (p: CompanyCard["pre"]) => (p ? { id: p.id, title: p.title, status: p.status, total: p.total, byLevel: p.byLevel } : null);
  return companies.map((c) => ({ key: c.key, company: c.company, pre: phase(c.pre), post: phase(c.post), updatedAt: c.updatedAt, employees: c.employees }));
}
