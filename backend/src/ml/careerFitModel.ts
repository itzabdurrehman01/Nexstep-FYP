/**
 * Runtime for the career-fit model (ml/src/careers/build_career_fit.py): O*NET 31.0 knowledge profiles.
 * A career or degree is placed by matching its title to O*NET titles (TF-IDF); a DAE trade has its own profile;
 * fit = cosine similarity of the two (-1 … 1).
 */
import model from './careerFitModel.json';

interface Exported {
  modelVersion: string; areas: string[]; occupations: { code: string; title: string; v: number[] }[];
  titles: [string, number][]; tracks: Record<string, number[]>; metrics: Record<string, number>;
}
const M = model as unknown as Exported;

const STOP = new Set(['and', 'or', 'of', 'the', 'a', 'an', 'in', 'for', 'to', 'all', 'other', 'except', 'with', 'professional', 'specialist', 'specialists']);
const words = (t: string) => (String(t ?? '').toLowerCase().match(/[a-z]+/g) ?? []).filter((w) => w.length >= 2 && !STOP.has(w))
  .map((w) => (w.length > 4 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w));

// TF-IDF index over O*NET titles (built once on first use).
let index: { idf: Map<string, number>; post: Map<string, number[]>; norms: Float64Array; toks: string[][] } | null = null;
function titleIndex() {
  if (index) return index;
  const toks = M.titles.map(([t]) => [...new Set(words(t))]);
  const df = new Map<string, number>();
  for (const ts of toks) for (const w of ts) df.set(w, (df.get(w) ?? 0) + 1);
  const idf = new Map([...df].map(([w, n]) => [w, Math.log((1 + toks.length) / (1 + n)) + 1]));
  const post = new Map<string, number[]>();
  const norms = new Float64Array(toks.length);
  toks.forEach((ts, i) => { let n = 0; for (const w of ts) { n += idf.get(w)! ** 2; (post.get(w) ?? post.set(w, []).get(w)!).push(i); } norms[i] = Math.sqrt(n) || 1; });
  index = { idf, post, norms, toks };
  return index;
}

// Pakistani titles O*NET words differently (or that share a misleading word, like "civil" in CSS).
const ALIASES: [RegExp, string][] = [
  [/\b(css|pms)\b|civil service/i, 'Administrative Services Managers'],
  [/armed forces|army|navy|air force|military/i, 'Police and Sheriff\'s Patrol Officers'],
  [/\bmbbs\b|^doctor\b/i, 'Family Medicine Physicians'],
  [/^teacher|lecturer/i, 'Secondary School Teachers'],
  [/\bca\b|acca|chartered accountan/i, 'Accountants and Auditors'],
  [/finance|banking/i, 'Financial Risk Specialists Loan Officers'],
];
const titleQuery = (title: string) => ALIASES.find(([re]) => re.test(title))?.[1] ?? title;

// Degree names: the field they lead into ("BE Electrical Engineering" -> "Electrical Engineers").
const DEGREE_ALIASES: [RegExp, string][] = [
  [/\bbds\b|dental/i, 'Dentists, General'], [/\bllb\b|\blaw\b/i, 'Lawyers'], [/\bdvm\b|veterinar/i, 'Veterinarians'],
  [/\bdpt\b|physical therapy/i, 'Physical Therapists'], [/biotechnolog/i, 'Biochemists and Biophysicists'],
  [/artificial intelligence/i, 'Machine Learning Engineers Data Scientists'], [/\bcommerce\b/i, 'Accountants and Auditors'],
  [/international relations/i, 'Political Scientists'], [/fine arts/i, 'Fine Artists, Including Painters, Sculptors, and Illustrators'],
  [/computer science/i, 'Computer Programmers Software Developers'], [/b\.?arch|^architecture/i, 'Architects, Except Landscape and Naval'],
  [/\bmbbs\b/i, 'Family Medicine Physicians'], [/psycholog/i, 'Clinical and Counseling Psychologists'],
  [/\bbba\b|business administration/i, 'General and Operations Managers'], [/islamic studies/i, 'Clergy'],
];
function degreeQuery(name: string) {
  const alias = DEGREE_ALIASES.find(([re]) => re.test(name))?.[1];
  if (alias) return alias;
  return name.replace(/\([^)]*\)/g, ' ').replace(/\b(bs|be|bsc|ba|hons|generic|doctor of)\b/gi, ' ').replace(/\//g, ' ')
    .replace(/engineering/gi, 'Engineers').trim();
}

const cache = new Map<string, { v: number[] | null; matches: { title: string; occupation: string; score: number }[] }>();
/** The knowledge profile of a career or degree title: the O*NET occupations its title matches best. */
export function placeTitle(title: string, opts: { degree?: boolean } = {}) {
  const key = `${opts.degree ? 'deg:' : ''}${title.toLowerCase()}`;
  const hit = cache.get(key); if (hit) return hit;
  const { idf, post, norms } = titleIndex();
  const q = [...new Set(words(opts.degree ? degreeQuery(title) : titleQuery(title)))].filter((w) => idf.has(w));
  const qn = Math.sqrt(q.reduce((s, w) => s + idf.get(w)! ** 2, 0)) || 1;
  const score = new Map<number, number>();
  for (const w of q) for (const i of post.get(w)!) score.set(i, (score.get(i) ?? 0) + idf.get(w)! ** 2);
  const ranked = [...score].map(([i, s]) => ({ i, s: s / (qn * norms[i]) })).sort((a, b) => b.s - a.s);
  // Up to three different occupations among the best title matches, weighted by match strength.
  const picked = new Map<number, number>(); const matches: { title: string; occupation: string; score: number }[] = [];
  // An exact title match stands alone; otherwise blend the close matches.
  // Weaker matches only count when they are nearly as good as the best one.
  const floor = ranked[0]?.s >= 0.95 ? 0.95 : Math.max(0.35, (ranked[0]?.s ?? 0) * 0.75);
  for (const r of ranked) {
    if (r.s < floor || picked.size >= 3) break;
    const o = M.titles[r.i][1];
    if (picked.has(o)) continue;
    // A degree names a field, not a teaching or management post, unless it is about teaching or management.
    if (opts.degree && /teachers|managers/i.test(M.occupations[o].title) && !/educat|manag|business|administr/i.test(title)) continue;
    picked.set(o, r.s); matches.push({ title: M.titles[r.i][0], occupation: M.occupations[o].title, score: Math.round(r.s * 100) / 100 });
  }
  let v: number[] | null = null;
  if (picked.size) {
    v = new Array(M.areas.length).fill(0);
    for (const [o, w] of picked) M.occupations[o].v.forEach((x, k) => { v![k] += x * w; });
    const n = Math.sqrt(v.reduce((s, x) => s + x * x, 0)) || 1; v = v.map((x) => x / n);
  }
  const out = { v, matches };
  cache.set(key, out);
  return out;
}

/** A DAE trade from the student's stream text ("Electronics", "DAE Electrical", "Computer / IT"…), or null. */
export function tradeOf(stream: string | null | undefined): string | null {
  const s = String(stream ?? '').toLowerCase();
  if (/electronic/.test(s)) return 'Electronics';
  if (/telecom/.test(s)) return 'Telecommunication';
  if (/electric|power/.test(s)) return 'Electrical';
  if (/auto|diesel/.test(s)) return 'Auto & Diesel';
  if (/mechan/.test(s)) return 'Mechanical';
  if (/civil/.test(s)) return 'Civil';
  if (/architect/.test(s)) return 'Architecture';
  if (/chemic/.test(s)) return 'Chemical';
  if (/computer|\bit\b|software|information/.test(s)) return 'Computer / IT';
  return null;
}

/** How well a DAE trade fits a career or degree title: cosine of knowledge profiles, or null when unknown. */
export function tradeFit(trade: string, title: string, opts: { degree?: boolean } = {}): number | null {
  const t = M.tracks[trade]; const p = placeTitle(title, opts).v;
  if (!t || !p) return null;
  return Math.round(t.reduce((s, x, k) => s + x * p[k], 0) * 1000) / 1000;
}

/**
 * Degrees ranked for a DAE trade: the model's fit, plus a bonus when the degree's own eligibility names the
 * trade (e.g. "FSc Pre-Engineering / DAE Electrical") — that is a published admission route, not a guess.
 */
export function rankDegreesForTrade<D extends { id: string; name: string; field?: string; eligibility?: string }>(trade: string, degrees: D[], limit = 5) {
  const tradeWord = trade.split(/[\s/]/)[0].toLowerCase();
  return degrees
    .filter((d) => !/^dae\b|diploma of associate/i.test(d.name))
    .map((d) => {
      const fit = tradeFit(trade, d.name, { degree: true });
      const named = new RegExp(`dae[^/,;]*${tradeWord}`, 'i').test(d.eligibility ?? '');
      return { degree: d, fit, daeRoute: named, score: fit === null ? null : Math.min(1, fit + (named ? 0.1 : 0)) };
    })
    .filter((r): r is typeof r & { fit: number; score: number } => r.score !== null && r.fit >= 0.45)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

export const careerFitModelInfo = { version: M.modelVersion, metrics: M.metrics, tracks: Object.keys(M.tracks) };
