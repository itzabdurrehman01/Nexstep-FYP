/**
 * Degree matching logic for the Degree to Career screen. The degrees (names, fields, fees, eligibility
 * and each one's fit) come from the API — see utils/catalog.ts — so every function takes the list.
 */
export type SalaryBands = { entryPkrMonth: number; midPkrMonth: number; seniorPkrMonth: number };
/** A career profile as /api/catalog/careers returns it. */
export type Career = {
  id: string; title: string; titleUr?: string; description?: string; category?: string; streamRequired?: string;
  jobTitles?: string[]; demandLevel?: string; avgSalaryPkr?: string | number; topUniversities?: string[]; hiringSectors?: string[];
  postgraduatePaths?: { degree: string; test: string; note?: string; who?: string }[]; salaryBands?: SalaryBands;
  shortName?: string; avgSalaryPkrMonth?: number; avgMidSalaryPkr?: number; avgSalaryPkrSenior?: number; avgLeadSalaryPkr?: number;
  remoteWorkPct?: number; fiveYrGrowthPct?: number; automationResistance?: number; globalMobilityScore?: number;
  tuitionCostPkr?: string; avgTimeRoIYrs?: number; workLifeBalanceScore?: number; growthDemand?: string | null;
  skillsRadar?: { subject: string; score: number }[]; technicalSkills?: string[]; pros?: string[];
};
type Fit = { riasec: string; streams: string[]; meritPct: number; keywords: string[] };

export type Degree = {
  id: string; name: string; nameUr: string; field: string; careerId: string | null;
  duration: string; creditHours: string; eligibility: string; entryTests: string[]; feePerYearPkr: string;
  accreditation: string; difficulty: number; coreSubjects: string[]; topUniversities: string[];
  jobs?: string[]; demandLevel?: string; salaryPkr?: string; hiringSectors?: string[];
  fit?: Partial<Fit>;
};
export type DegreeOutcomes = {
  field: string; jobs: string[]; demandLevel: string; salary: string; hiringSectors: string[];
  postgraduate: { degree: string; test: string; note?: string }[]; growth: string | null;
};

/** Field-level job information for each degree: from the linked career when there is one. */
export function degreeOutcomes(degree: Degree, careers: Career[]): DegreeOutcomes {
  const career = degree.careerId ? careers.find((c) => c.id === degree.careerId) : null;
  const bands = career?.salaryBands;
  const fmt = (n: number) => `PKR ${Number(n).toLocaleString('en-PK')}`;
  return {
    field: degree.field,
    jobs: degree.jobs || career?.jobTitles || [],
    demandLevel: degree.demandLevel || career?.demandLevel || 'Medium',
    salary: bands?.entryPkrMonth
      ? `${fmt(bands.entryPkrMonth)} → ${fmt(bands.midPkrMonth)} → ${fmt(bands.seniorPkrMonth)} / month`
      : String(degree.salaryPkr || career?.avgSalaryPkr || 'Varies'),
    hiringSectors: degree.hiringSectors || career?.hiringSectors || [],
    postgraduate: career?.postgraduatePaths || [],
    growth: (career as { growthDemand?: string } | null)?.growthDemand || null,
  };
}

/** The degree that best matches the student's stream / programme text, or null. */
export function matchDegree(text: unknown, degrees: Degree[]): string | null {
  const t = String(text || '').toLowerCase();
  if (!t) return null;
  const rules: [string, RegExp][] = [
    ['bs-cs', /computer science|\bbscs\b|\bcs\b/], ['bs-se', /software/], ['bs-ai', /artificial|\bai\b/],
    ['bs-ds', /data science/], ['bs-cyber', /cyber/], ['be-ee', /electrical/], ['be-ce', /computer eng/],
    ['be-me', /mechanical/], ['be-civil', /civil/], ['mbbs', /mbbs|medicine/], ['bds', /\bbds\b|dent/],
    ['pharmd', /pharm/], ['bs-biotech', /biotech/], ['bba', /\bbba\b|business/], ['bs-af', /account|finance|\bbcom\b|commerce/],
    ['bs-design', /design|fine art|\bbfa\b/], ['bs-masscom', /mass com|media|journal/], ['llb', /\bllb\b|\blaw\b/],
    ['bs-psych', /psych/], ['dae', /\bdae\b|diploma/],
  ];
  const hit = rules.find(([, re]) => re.test(t));
  if (hit) return hit[0];
  const strip = (n: string) => n.toLowerCase().replace(/\(.*?\)/g, '').split(/[^a-z]+/).filter((w) => w.length > 2 && !['bs', 'be', 'bsc', 'hons'].includes(w));
  const found = degrees.find((d) => { const w = strip(d.name); return w.length > 0 && w.every((x) => t.includes(x)); });
  return found ? found.id : null;
}

/** Fields in the order the page lists them. */
const FIELD_ORDER = [
  'Computing & IT', 'Data & Cyber Security', 'Electrical & Computer Engineering', 'Mechanical & Industrial Engineering',
  'Civil, Architecture & Planning', 'Chemical, Materials & Energy Engineering', 'Medicine & Health', 'Nursing & Allied Health',
  'Pharmacy & Life Sciences', 'Agriculture, Food & Veterinary', 'Natural Sciences & Mathematics', 'Business, Accounting & Finance',
  'Law', 'Social Sciences & Humanities', 'Media & Communication', 'Design & Digital Media', 'Technical & Vocational',
];
const fieldRank = (f: string) => { const i = FIELD_ORDER.indexOf(f); return i < 0 ? 99 : i; };
/** Degrees in the order the page lists them (by field, then name). */
export const sortDegrees = (degrees: Degree[]) => [...degrees].sort((a, b) => fieldRank(a.field) - fieldRank(b.field) || a.name.localeCompare(b.name));
/** The fields present in a degree list, in page order. */
export const degreeFields = (degrees: Degree[]) => [...new Set(sortDegrees(degrees).map((d) => d.field))];

// ─── Matching a student to degrees ────────────────────────────────────────────
// riasec: the degree's Holland code (strongest first). streams: intermediate groups that can apply
// ('any' = any intermediate). meritPct: a typical closing aggregate (approximate, sample).
// keywords: extra words a target career might use for this degree.
const fitOf = (d: Degree): Fit => ({ riasec: '', streams: ['any'], meritPct: 50, keywords: [], ...(d?.fit || {}) });

const RIASEC_NAMES: Record<string, string> = { R: 'Realistic', I: 'Investigative', A: 'Artistic', S: 'Social', E: 'Enterprising', C: 'Conventional' };

/** Intermediate group from a stream label: pre-med, pre-eng, ics, commerce, arts, or null when unknown. */
export function streamGroup(text: unknown): string | null {
  const t = String(text || '').toLowerCase();
  if (/med|biology/.test(t)) return 'pre-med';
  if (/eng/.test(t)) return 'pre-eng';
  if (/ics|computer/.test(t)) return 'ics';
  if (/icom|commerce|i\.com/.test(t)) return 'commerce';
  if (/\bfa\b|arts|humanities/.test(t)) return 'arts';
  return null;
}

/** RIASEC letters from the saved quiz result ("IRC - Investigative, ..."), strongest first. */
export function riasecLetters(text: unknown): string[] {
  const code = String(text || '').toUpperCase().split(/[^A-Z]/).find((w) => /^[RIASEC]{1,6}$/.test(w)) || '';
  return [...new Set(code.split(''))].slice(0, 3);
}

const words = (s: unknown) => String(s || '').toLowerCase().split(/[^a-z0-9/+]+/).filter((w) => w.length > 1);
const STOP = new Set(['in', 'of', 'and', 'the', 'a', 'to', 'at', 'my', 'be', 'become', 'want', 'career', 'job']);

/** Degrees that lead to the student's target career (best matches first; empty when no clear match). */
export function degreesForTarget(target: unknown, careers: Career[], degrees: Degree[]): Degree[] {
  const want = words(target).filter((w) => !STOP.has(w));
  if (!want.length) return [];
  const phrase = String(target).toLowerCase().trim();
  const scored = degrees.map((d) => {
    const career = d.careerId ? careers.find((c) => c.id === d.careerId) : null;
    const fit = fitOf(d);
    const jobs = ((d.jobs || career?.jobTitles || []) as string[]).map((j) => j.toLowerCase());
    const hay = new Set(words(`${d.name} ${d.field} ${jobs.join(' ')} ${career?.title || ''}`));
    let score = 0;
    for (const w of want) {
      if (fit.keywords.includes(w)) score += 5;
      else if (hay.has(w)) score += 1;
    }
    if (fit.keywords.some((k) => k.includes(' ') && phrase.includes(k))) score += 3;
    if (jobs.some((j) => j === phrase || phrase.includes(j))) score += 4;
    else if (phrase.length > 4 && jobs.some((j) => j.includes(phrase))) score += 1;
    return { d, score };
  }).filter((x) => x.score >= 2).sort((a, b) => b.score - a.score);
  if (!scored.length) return [];
  const best = scored[0].score;
  return scored.filter((x) => x.score >= Math.max(2, best - 1)).slice(0, 4).map((x) => x.d);
}

export type DegreeMatch = { degree: Degree; score: number; eligible: boolean; ownStream: boolean; reasons: string[] };
export type MatchProfile = { topRiasecCluster?: string | null; preferredStream?: string | null; education?: { stream?: string | null } | null; marks?: { matricPct?: number; fscPct?: number } | null };
/** Fields close to each other, so a target in one can suggest degrees in the others. */
const FIELD_NEIGHBOURS: Record<string, string[]> = {
  'Computing & IT': ['Data & Cyber Security', 'Electrical & Computer Engineering'],
  'Data & Cyber Security': ['Computing & IT', 'Natural Sciences & Mathematics'],
  'Electrical & Computer Engineering': ['Computing & IT', 'Mechanical & Industrial Engineering'],
  'Mechanical & Industrial Engineering': ['Electrical & Computer Engineering', 'Chemical, Materials & Energy Engineering', 'Civil, Architecture & Planning'],
  'Civil, Architecture & Planning': ['Mechanical & Industrial Engineering', 'Design & Digital Media'],
  'Chemical, Materials & Energy Engineering': ['Mechanical & Industrial Engineering', 'Natural Sciences & Mathematics'],
  'Medicine & Health': ['Nursing & Allied Health', 'Pharmacy & Life Sciences'],
  'Nursing & Allied Health': ['Medicine & Health', 'Pharmacy & Life Sciences'],
  'Pharmacy & Life Sciences': ['Medicine & Health', 'Nursing & Allied Health', 'Agriculture, Food & Veterinary'],
  'Agriculture, Food & Veterinary': ['Pharmacy & Life Sciences', 'Natural Sciences & Mathematics'],
  'Natural Sciences & Mathematics': ['Data & Cyber Security', 'Pharmacy & Life Sciences'],
  'Business, Accounting & Finance': ['Social Sciences & Humanities', 'Law'],
  'Law': ['Social Sciences & Humanities', 'Business, Accounting & Finance'],
  'Social Sciences & Humanities': ['Law', 'Media & Communication'],
  'Media & Communication': ['Design & Digital Media', 'Social Sciences & Humanities'],
  'Design & Digital Media': ['Media & Communication', 'Civil, Architecture & Planning'],
  'Technical & Vocational': ['Electrical & Computer Engineering', 'Mechanical & Industrial Engineering'],
};

/**
 * Other degrees that suit the student — the "side support" next to their target.
 * Points: interest (RIASEC) 40, marks against a typical merit 25, stream 15 and, when a target is
 * set, closeness to the target's degrees 20 (same field, same stream route, same main interest).
 * The total is shown as a % fit. Degrees the student's stream cannot apply for are left out.
 */
export function recommendDegrees(profile: MatchProfile | null | undefined, degrees: Degree[], { exclude = [] as string[], limit = 4, related = [] as Degree[] } = {}): DegreeMatch[] {
  const letters = riasecLetters(profile?.topRiasecCluster);
  const group = streamGroup(profile?.preferredStream || profile?.education?.stream);
  const m = profile?.marks || {};
  const mark = Number(m.fscPct) || Number(m.matricPct) || 0;
  const markLabel = Number(m.fscPct) ? 'Inter' : 'Matric';
  const targetFields = new Set(related.map((d) => d.field));
  const targetStreams = new Set(related.flatMap((d) => fitOf(d).streams).filter((s) => s !== 'any'));
  const targetLead = new Set(related.map((d) => fitOf(d).riasec[0]));
  const nearFields = new Set(related.flatMap((d) => FIELD_NEIGHBOURS[d.field] || []));
  const max = related.length ? 100 : 80;
  return degrees.filter((d) => !exclude.includes(d.id)).map((d) => {
    const fit = fitOf(d);
    const reasons: string[] = [];
    // Interest: the student's strongest letters count most (3, 2, 1); the degree's own main letter adds a little.
    let interest = 0;
    letters.forEach((l, i) => { if (fit.riasec.includes(l)) interest += 3 - i; });
    if (letters[0] && fit.riasec[0] === letters[0]) interest += 1;
    const interestPts = letters.length ? Math.round((interest / 7) * 40) : 20;
    const shared = letters.filter((l) => fit.riasec.includes(l));
    if (shared.length) reasons.push(`Interest: ${shared.map((l) => RIASEC_NAMES[l]).join(', ')}`);
    // Marks against a typical closing merit.
    let marksPts = 12;
    if (mark > 0) {
      const gap = mark - fit.meritPct;
      marksPts = gap >= 10 ? 25 : gap >= 0 ? 20 : gap >= -10 ? 10 : 0;
      reasons.push(gap >= 0 ? `${markLabel} ${mark}% meets the usual ~${fit.meritPct}% merit` : `${markLabel} ${mark}% is below the usual ~${fit.meritPct}% merit`);
    }
    // Stream: a degree built for the student's stream beats one open to everyone.
    const ownStream = Boolean(group) && fit.streams.includes(group as string);
    const eligible = !group || ownStream || fit.streams.includes('any');
    const streamPts = !group ? 8 : ownStream ? 15 : eligible ? 10 : 0;
    if (ownStream) reasons.push('Made for your stream');
    else if (group && eligible) reasons.push('Your stream can apply');
    // Closeness to the target.
    let relatedPts = 0;
    if (related.length) {
      if (targetFields.has(d.field)) { relatedPts = 20; reasons.unshift('Same field as your target'); }
      else if (nearFields.has(d.field)) { relatedPts = 15; reasons.unshift('Close to your target field'); }
      else if (fit.streams.some((s) => targetStreams.has(s))) relatedPts = 6;
      else if (targetLead.has(fit.riasec[0])) relatedPts = 4;
    }
    const score = Math.min(100, Math.round(((interestPts + marksPts + streamPts + relatedPts) / max) * 100));
    return { degree: d, score, eligible, ownStream, reasons };
  }).filter((x) => x.eligible)
    .sort((a, b) => b.score - a.score || Number(b.ownStream) - Number(a.ownStream) || a.degree.name.localeCompare(b.degree.name))
    .slice(0, limit);
}
