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

/** Spread of a part's 0–100 scores, in percentage points (standard deviation). */
const spread = (o: Record<string, number | undefined>) => {
  const v = Object.values(o).map(Number).filter(Number.isFinite);
  if (!v.length) return 0;
  const mu = v.reduce((a, b) => a + b, 0) / v.length;
  return Math.sqrt(v.reduce((a, b) => a + (b - mu) ** 2, 0) / v.length);
};
/** Below this spread a part has no clear strongest area (the model compares a student's own six scores). */
export const EVEN_SPREAD = 10;
/** Top two fields closer than this (probability) are a close call. */
export const CLOSE_GAP = 0.1;

export interface ResultConfidence { level: 'clear' | 'close'; gap: number; reasons: { en: string; ur: string }[]; tip: { en: string; ur: string } | null }

/**
 * Whether the result is clear or a close call, and why. The model looks at which of a student's six scores in each
 * part are strongest, so a part answered almost the same everywhere tells it little, and two fields within
 * CLOSE_GAP of each other are not a clear pick.
 */
export function resultConfidence(p: StudentProfile, fields: { probability: number }[]): ResultConfidence {
  const gap = Math.round(((fields[0]?.probability ?? 0) - (fields[1]?.probability ?? 0)) * 1000) / 1000;
  const reasons: { en: string; ur: string }[] = [];
  if (spread(p.riasecPct) < EVEN_SPREAD) reasons.push({ en: 'You rated all six interest types about the same.', ur: 'آپ نے چھے دلچسپیوں کو تقریباً ایک جیسا درجہ دیا۔' });
  if (spread(p.psychPct) < EVEN_SPREAD) reasons.push({ en: 'Your psychology answers were about the same for every trait.', ur: 'نفسیات کے سوالات میں آپ کے جواب ہر خوبی کے لیے تقریباً ایک جیسے تھے۔' });
  const tech = Object.values(p.techPct).map(Number);
  if (tech.length && tech.every((v) => v === tech[0])) {
    reasons.push(tech[0] >= 100
      ? { en: 'You got every technical question right, so that part cannot show which area is your strongest.', ur: 'آپ نے تمام تکنیکی سوال درست کیے، اس لیے یہ حصہ نہیں بتا سکتا کہ آپ کس شعبے میں سب سے مضبوط ہیں۔' }
      : { en: 'Your technical score was the same in every area, so that part cannot show which area is your strongest.', ur: 'ہر تکنیکی شعبے میں آپ کا اسکور ایک جیسا تھا، اس لیے یہ حصہ نہیں بتا سکتا کہ آپ کس میں سب سے مضبوط ہیں۔' });
  }
  if (gap < CLOSE_GAP && fields.length > 1) {
    reasons.unshift({ en: `Your top two fields are only ${Math.round(gap * 100)} points apart.`, ur: `آپ کے پہلے دو شعبوں میں صرف ${Math.round(gap * 100)} پوائنٹس کا فرق ہے۔` });
  }
  const close = gap < CLOSE_GAP;
  return {
    level: close ? 'close' : 'clear', gap, reasons: close ? reasons : [],
    tip: close ? { en: 'Both fields could suit you. For a sharper result, retake the quiz and use "Strongly agree" and "Strongly disagree" where you feel strongly.', ur: 'دونوں شعبے آپ کے لیے موزوں ہو سکتے ہیں۔ زیادہ واضح نتیجے کے لیے کوئز دوبارہ دیں اور جہاں آپ کی رائے پکی ہو وہاں "بالکل متفق" یا "بالکل متفق نہیں" چنیں۔' } : null,
  };
}
