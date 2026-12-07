/**
 * Merit per degree at each university, built from GET /api/merit-lists?type=university.
 * Each university has its own merit for every degree it offers (e.g. BS Computer Science 98%,
 * BS Botany 97% at the same university). Admins set these in Admin → Merit.
 */

/** Map of university id and lower-case name → its degrees, highest merit first. */
export type DegreeMerit = {
  programName: string; meritPct: number; academicYear: string; previousPct: number | null;
  previousYear: string | null; entryTest: string | null; estimate: boolean;
};
export type MeritIndex = Map<string, DegreeMerit[]>;

export function buildMeritIndex(institutions: any[] = []): MeritIndex {
  const index: MeritIndex = new Map();
  for (const inst of institutions) {
    const degrees = (inst.programs || [])
      .filter((p: any) => p?.latest && Number.isFinite(Number(p.latest.meritPct)))
      .map((p: any): DegreeMerit => ({
        programName: p.programName,
        meritPct: Number(p.latest.meritPct),
        academicYear: p.latest.academicYear,
        previousPct: p.previous ? Number(p.previous.meritPct) : null,
        previousYear: p.previous?.academicYear || null,
        entryTest: p.entryTest || null,
        estimate: Boolean(p.estimate),
      }))
      .sort((a: DegreeMerit, b: DegreeMerit) => b.meritPct - a.meritPct || a.programName.localeCompare(b.programName));
    if (!degrees.length) continue;
    if (inst.universityId) index.set(String(inst.universityId), degrees);
    if (inst.name) index.set(String(inst.name).toLowerCase(), degrees);
  }
  return index;
}

export const degreesFor = (index: MeritIndex, uni: { id?: string | number; name?: string } | null | undefined): DegreeMerit[] =>
  (uni && (index.get(String(uni.id)) || index.get(String(uni.name || '').toLowerCase()))) || [];

/** Lowest and highest latest merit across the university's degrees. */
export function meritRange(degrees: DegreeMerit[]): { low: number; high: number; count: number } | null {
  if (!degrees.length) return null;
  const values = degrees.map((d) => d.meritPct);
  return { low: Math.min(...values), high: Math.max(...values), count: degrees.length };
}

/** The merit of one degree at this university, matched by exact name (case ignored). */
export const meritForDegree = (degrees: DegreeMerit[], degree: string | null | undefined): DegreeMerit | null =>
  (degree ? degrees.find((d) => d.programName.toLowerCase() === String(degree).toLowerCase()) : null) || null;

/** Every degree that has a merit somewhere, with how many universities publish it. */
export function degreeOptions(index: MeritIndex): { name: string; n: number }[] {
  const counts = new Map<string, { name: string; n: number }>();
  const seen = new Set<DegreeMerit[]>();
  for (const degrees of index.values()) {
    if (seen.has(degrees)) continue; // each university is stored under its id and its name
    seen.add(degrees);
    for (const d of degrees) {
      const k = d.programName.toLowerCase();
      const cur = counts.get(k) || { name: d.programName, n: 0 };
      cur.n += 1;
      counts.set(k, cur);
    }
  }
  return [...counts.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/** "98%" or "71.5–85.8%". */
export const formatPct = (v: number) => `${Math.round(v * 10) / 10}%`;
export const formatRange = (r: { low: number; high: number }) => (r.low === r.high ? formatPct(r.high) : `${Math.round(r.low * 10) / 10}–${formatPct(r.high)}`);
