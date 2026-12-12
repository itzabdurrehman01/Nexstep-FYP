/**
 * Runtime for the career-field model (ml/src/careers/train_profile_forest.py): a random forest (or a single
 * decision tree, whichever cross-validated better) over 18 features — RIASEC interests, psychology (work styles)
 * and technical aptitude, six each — trained on O*NET 31.0 occupations.
 *
 * Each group of six is made ipsative (z-score across the student's own six), exactly as in training, so the
 * student's quiz percentages compare with O*NET's ratings. Prediction = average of the trees' leaf class
 * probabilities (scikit-learn's predict_proba). The explanation is rule based: the conditions the trees that voted
 * for a field checked on the way to their leaf, counted across the forest ("Investigative high AND …").
 */
import model from './profileForest.json';
import { PSYCH_TRAITS, TECH_AREAS, type PsychTrait, type TechArea } from '../data/profileQuestions.js';

type Node = { f: number; t: number; l: number; r: number } | { leaf: number[] };
interface Exported {
  modelVersion: string; builtAt: string; kind: 'forest' | 'tree'; params: Record<string, unknown>;
  features: string[]; classes: string[]; trees: Node[][];
  parity: { title: string; x: number[]; proba: Record<string, number> }[];
  metrics: Record<string, any>; dataset: Record<string, unknown>;
}
const M = model as unknown as Exported;

const RIASEC_NAMES: Record<string, { en: string; ur: string }> = {
  R: { en: 'Realistic (hands-on)', ur: 'عملی (ہاتھ سے کام)' }, I: { en: 'Investigative (science, problems)', ur: 'تحقیقی (سائنس، مسائل)' },
  A: { en: 'Artistic (creative)', ur: 'تخلیقی (فن)' }, S: { en: 'Social (helping people)', ur: 'سماجی (لوگوں کی مدد)' },
  E: { en: 'Enterprising (leading, business)', ur: 'کاروباری (قیادت)' }, C: { en: 'Conventional (organised work)', ur: 'منظم کام' },
};

/** Plain names of the 18 features, for the rules shown to students. */
export function featureLabel(feature: string): { en: string; ur: string; group: 'interest' | 'psychology' | 'technical' } {
  const [g, k] = feature.split('.');
  if (g === 'riasec') return { ...RIASEC_NAMES[k], group: 'interest' };
  if (g === 'psych') return { ...PSYCH_TRAITS[k as PsychTrait], group: 'psychology' };
  return { ...TECH_AREAS[k as TechArea], group: 'technical' };
}

function ipsative(values: number[]): number[] {
  const mu = values.reduce((a, b) => a + b, 0) / values.length;
  const sd = Math.sqrt(values.reduce((a, b) => a + (b - mu) ** 2, 0) / values.length);
  return sd > 1e-9 ? values.map((v) => (v - mu) / sd) : values.map(() => 0);
}

export interface StudentProfile {
  riasecPct: Partial<Record<'R' | 'I' | 'A' | 'S' | 'E' | 'C', number>>;
  psychPct: Partial<Record<PsychTrait, number>>;
  techPct: Partial<Record<TechArea, number>>;
}

/** The 18 model features, in training order, from the three parts of the test (0–100 each). */
export function profileFeatures(p: StudentProfile): number[] {
  const pick = (prefix: string, src: Record<string, number | undefined>) =>
    M.features.filter((f) => f.startsWith(`${prefix}.`)).map((f) => Number(src?.[f.split('.')[1]] ?? 50));
  return [...ipsative(pick('riasec', p.riasecPct)), ...ipsative(pick('psych', p.psychPct)), ...ipsative(pick('tech', p.techPct))];
}

function walk(tree: Node[], x: number[]) {
  const path: { f: number; high: boolean }[] = [];
  let i = 0;
  for (;;) {
    const n = tree[i];
    if ('leaf' in n) return { leaf: n.leaf, path };
    const goRight = x[n.f] > n.t; // scikit-learn: x <= threshold goes left
    path.push({ f: n.f, high: goRight });
    i = goRight ? n.r : n.l;
  }
}

/** Class probabilities for an 18-feature vector (scikit-learn predict_proba). */
export function predictProba(x: number[]): Record<string, number> {
  const sum = new Array(M.classes.length).fill(0);
  for (const t of M.trees) walk(t, x).leaf.forEach((v, j) => { sum[j] += v; });
  return Object.fromEntries(M.classes.map((c, j) => [c, sum[j] / M.trees.length]));
}

export interface FieldPrediction {
  field: string; probability: number; votes: number;
  rules: { feature: string; en: string; ur: string; group: string; high: boolean; share: number }[];
}

/**
 * The top fields with their rules: for each field, the trees whose leaf picks it, and the conditions those trees
 * checked most often (a condition counts once per tree; share = fraction of those trees that checked it).
 */
export function predictFields(p: StudentProfile, top = 3): { fields: FieldPrediction[]; features: Record<string, number>; model: string } {
  const x = profileFeatures(p);
  const proba = predictProba(x);
  const walks = M.trees.map((t) => walk(t, x));
  const fields = Object.entries(proba).sort((a, b) => b[1] - a[1]).slice(0, top).map(([field, probability]) => {
    const j = M.classes.indexOf(field);
    const voters = walks.filter((w) => w.leaf.indexOf(Math.max(...w.leaf)) === j);
    const counts = new Map<string, number>();
    for (const w of voters) for (const key of new Set(w.path.map((c) => `${c.f}:${c.high ? 1 : 0}`))) counts.set(key, (counts.get(key) ?? 0) + 1);
    // The five conditions checked most often; strengths ("high") listed before weaknesses.
    const rules = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([key, n]) => {
      const [f, h] = key.split(':'); const feature = M.features[Number(f)];
      return { feature, ...featureLabel(feature), high: h === '1', share: Math.round((n / Math.max(voters.length, 1)) * 100) / 100 };
    }).sort((a, b) => Number(b.high) - Number(a.high) || b.share - a.share);
    return { field, probability: Math.round(probability * 1000) / 1000, votes: voters.length, rules };
  });
  return { fields, features: Object.fromEntries(M.features.map((f, i) => [f, Math.round(x[i] * 100) / 100])), model: M.modelVersion };
}

export const profileForestInfo = () => ({
  version: M.modelVersion, builtAt: M.builtAt, kind: M.kind, params: M.params, classes: M.classes, metrics: M.metrics, dataset: M.dataset,
});
export const profileForestParity = () => M.parity;
