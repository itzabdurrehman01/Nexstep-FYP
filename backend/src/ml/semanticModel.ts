/**
 * Runtime for semantic matching (ml/src/semantic/build_vectors.py): GloVe 2024 word vectors, SIF-weighted
 * average per text, cosine similarity. semanticWords mirrors the Python tokenizer exactly.
 *
 * The vectors (semanticVectors.json, ~3 MB) are read from disk on first use — src/ml in development, dist/ in
 * the deployed bundle (the build copies them). Without the file, embed() returns null and every caller falls
 * back to keyword matching alone.
 */
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

interface Exported {
  modelVersion: string; builtAt: string; dim: number; scale: number; words: string[]; weights: number[]; vectors: string;
  metrics: Record<string, number>; dataset: Record<string, unknown>; parity: { a: string; b: string; sim: number }[];
}
interface Loaded { M: Exported; index: Map<string, number>; Q: Int8Array }

let loaded: Loaded | null | undefined;
function model(): Loaded | null {
  if (loaded !== undefined) return loaded;
  loaded = null;
  const file = [path.join(process.cwd(), 'dist', 'semanticVectors.json'), path.join(process.cwd(), 'src', 'ml', 'semanticVectors.json'),
    path.join(process.cwd(), 'backend', 'src', 'ml', 'semanticVectors.json')].find((f) => existsSync(f));
  if (!file) { console.warn('[ml] semanticVectors.json not found — semantic matching is off'); return loaded; }
  try {
    const M = JSON.parse(readFileSync(file, 'utf8')) as Exported;
    const raw = Buffer.from(M.vectors, 'base64');
    loaded = { M, index: new Map(M.words.map((w, i) => [w, i])), Q: new Int8Array(raw.buffer, raw.byteOffset, raw.length) };
  } catch (e: any) { console.error('[ml] semantic vectors', e?.message); }
  return loaded;
}

export function semanticWords(text: string): string[] {
  return (String(text ?? '').toLowerCase().match(/[a-z0-9]+/g) ?? ([] as string[])).filter((t) => t.length >= 2 && t.length <= 30);
}

/** Unit-length meaning vector of a text, or null when none of its words are known (or the vectors are absent). */
export function embed(text: string): Float64Array | null {
  const m = model(); if (!m) return null;
  const { M, index, Q } = m;
  const v = new Float64Array(M.dim); let any = false;
  for (const t of semanticWords(text)) {
    const i = index.get(t); if (i === undefined) continue;
    any = true; const w = M.weights[i] * M.scale; const o = i * M.dim;
    for (let k = 0; k < M.dim; k += 1) v[k] += Q[o + k] * w;
  }
  if (!any) return null;
  let n = 0; for (let k = 0; k < M.dim; k += 1) n += v[k] * v[k];
  n = Math.sqrt(n); if (!n) return null;
  for (let k = 0; k < M.dim; k += 1) v[k] /= n;
  return v;
}

export function cosine(a: Float64Array | null, b: Float64Array | null): number {
  if (!a || !b) return 0;
  let s = 0; for (let k = 0; k < a.length; k += 1) s += a[k] * b[k];
  return s;
}

export function similarity(a: string, b: string): number { return cosine(embed(a), embed(b)); }

/** Version, metrics and parity cases of the loaded vectors, or null when they are absent. */
export function semanticModelInfo() {
  const m = model(); if (!m) return null;
  return { version: m.M.modelVersion, trainedAt: m.M.builtAt, metrics: m.M.metrics, dataset: m.M.dataset, parity: m.M.parity };
}
