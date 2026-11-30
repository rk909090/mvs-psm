/**
 * Company identity. Pure functions, safe on both server and client.
 *
 * companyKey()  — the uniqueness key stored in projects.company_key: case-, spacing- and
 *                 punctuation-insensitive ("PT. ACS", "pt acs", "PT ACS " → "pt acs").
 * looseKey()    — also ignores legal forms (PT, CV, Tbk, …); used only to warn about
 *                 *similar* names, never to block ("PT ACS" vs "ACS").
 */
export function companyKey(name: string): string {
  return name
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

const LEGAL_FORMS = /\b(pt|cv|tbk|persero|perseroan|terbatas|ud|pd|fa|koperasi|yayasan|inc|ltd|llc|corp|co)\b/g;

export function looseKey(name: string): string {
  return companyKey(name).replace(LEGAL_FORMS, " ").replace(/\s+/g, " ").trim();
}

export type CompanyRef = { key: string; company: string };

/** Exact (same key) and similar (same name apart from legal form, or one contained in the other) matches. */
export function matchCompany(name: string, companies: CompanyRef[]) {
  const key = companyKey(name);
  const loose = looseKey(name);
  if (!key) return { exact: null as CompanyRef | null, similar: [] as CompanyRef[] };
  const exact = companies.find((c) => c.key === key) ?? null;
  const similar = companies.filter((c) => {
    if (c.key === key) return false;
    const other = looseKey(c.company);
    if (!loose || !other) return false;
    if (other === loose) return true;
    const [short, long] = loose.length <= other.length ? [loose, other] : [other, loose];
    return short.length >= 4 && ` ${long} `.includes(` ${short} `);
  });
  return { exact, similar };
}
