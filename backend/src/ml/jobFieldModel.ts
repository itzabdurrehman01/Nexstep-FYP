/**
 * Runtime for the job-field classifier trained by ml/src/jobs/train_job_field.py:
 * TF-IDF (word 1–2 grams, sublinear tf, l2) on "title employer" → multinomial logistic regression.
 * jobFieldTokens mirrors the Python tokenizer exactly; the test checks parity with jobFieldModel.json.
 */
import model from './jobFieldModel.json';

interface Exported {
  modelVersion: string; trainedAt: string; labels: string[]; terms: string[]; idf: number[]; coef: number[][]; intercept: number[];
  metrics: Record<string, number>; dataset: Record<string, unknown>; parity: { text: string; label: string; prob: number }[];
}
const M = model as unknown as Exported;
const vocab = new Map<string, number>(M.terms.map((t, i) => [t, i]));

export function jobFieldTokens(text: string): string[] {
  const toks = (String(text ?? '').toLowerCase().match(/[a-z0-9]+/g) ?? ([] as string[])).filter((t) => t.length >= 2 && t.length <= 30);
  const out = [...toks];
  for (let i = 0; i + 1 < toks.length; i += 1) out.push(`${toks[i]} ${toks[i + 1]}`);
  return out;
}

/** Field probabilities for a job (title and employer), most likely first. */
export function classifyJobField(title: string, employer = ''): { field: string; prob: number; ranked: { field: string; prob: number }[] } {
  const counts = new Map<number, number>();
  for (const t of jobFieldTokens(`${title} ${employer}`)) { const j = vocab.get(t); if (j !== undefined) counts.set(j, (counts.get(j) ?? 0) + 1); }
  const w = new Map<number, number>(); let norm = 0;
  for (const [j, n] of counts) { const v = (1 + Math.log(n)) * M.idf[j]; w.set(j, v); norm += v * v; }
  norm = Math.sqrt(norm) || 1;
  const z = M.labels.map((_, k) => { let s = M.intercept[k]; for (const [j, v] of w) s += (v / norm) * M.coef[k][j]; return s; });
  const mx = Math.max(...z); const e = z.map((v) => Math.exp(v - mx)); const sum = e.reduce((a, b) => a + b, 0);
  const ranked = M.labels.map((field, k) => ({ field, prob: e[k] / sum })).sort((a, b) => b.prob - a.prob);
  return { field: ranked[0].field, prob: ranked[0].prob, ranked };
}

export const jobFieldModelInfo = { version: M.modelVersion, trainedAt: M.trainedAt, labels: M.labels, metrics: M.metrics, dataset: M.dataset, parity: M.parity };
