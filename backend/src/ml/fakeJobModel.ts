/**
 * Runtime for the fake-job classifier trained by ml/src/fraud/train_fake_jobs.py.
 * TF-IDF (word 1–2 grams, sublinear tf, l2 norm) → logistic regression, with the exported
 * vocabulary, idf and weights. normalizeJobText/tokens mirror the Python code exactly;
 * scripts/test_scrape_parsers.ts checks parity against fakeJobModel.parity.json.
 */
import model from './fakeJobModel.json';

interface ExportedModel {
  modelVersion: string; approvalStatus: string; threshold: number; trainedAt: string;
  metrics: Record<string, number>; baselineComparison: Record<string, unknown>; dataset: Record<string, unknown>;
  terms: string[]; idf: number[]; coef: number[]; intercept: number;
}
const M = model as unknown as ExportedModel;
const vocab = new Map<string, number>(M.terms.map((t, i) => [t, i]));

export function normalizeJobText(text: string): string {
  return String(text ?? '')
    .replace(/#(url|email|phone)_[0-9a-f]+#/gi, (_m, kind: string) => ` ${kind.toLowerCase()}token `)
    .replace(/<[^>]*>/g, ' ')
    .replace(/(?:https?:\/\/|www\.)\S+/gi, ' urltoken ')
    .replace(/[^\s@]+@[^\s@]+\.[a-z]{2,}/gi, ' emailtoken ')
    .replace(/\+?\d[\d\s().-]{8,}\d/g, ' phonetoken ')
    .toLowerCase();
}

export function jobTokens(text: string): string[] {
  const toks = (normalizeJobText(text).match(/[a-z0-9]+/g) ?? ([] as string[])).filter((w) => w.length >= 2 && w.length <= 30);
  const out = [...toks];
  for (let i = 0; i + 1 < toks.length; i += 1) out.push(`${toks[i]} ${toks[i + 1]}`);
  return out;
}

/** Probability (0–1) that a posting is fraudulent, and the terms that pushed it up most. */
export function fakeJobProbability(text: string): { prob: number; topTerms: string[] } {
  const counts = new Map<number, number>();
  for (const t of jobTokens(text)) {
    const j = vocab.get(t);
    if (j !== undefined) counts.set(j, (counts.get(j) ?? 0) + 1);
  }
  if (!counts.size) return { prob: 1 / (1 + Math.exp(-M.intercept)), topTerms: [] };
  const w = new Map<number, number>();
  let norm = 0;
  for (const [j, n] of counts) { const v = (1 + Math.log(n)) * M.idf[j]; w.set(j, v); norm += v * v; }
  norm = Math.sqrt(norm);
  let z = M.intercept;
  const contrib: [string, number][] = [];
  for (const [j, v] of w) { const c = (v / norm) * M.coef[j]; z += c; contrib.push([M.terms[j], c]); }
  const topTerms = contrib.filter(([, c]) => c > 0.05).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([t]) => t);
  return { prob: 1 / (1 + Math.exp(-z)), topTerms };
}

export const fakeJobModelInfo = {
  version: M.modelVersion,
  registeredStatus: M.approvalStatus,
  threshold: M.threshold,
  trainedAt: M.trainedAt,
  metrics: M.metrics,
  baselineComparison: M.baselineComparison,
  dataset: M.dataset,
  features: M.terms.length,
};
