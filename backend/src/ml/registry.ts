/**
 * Trained-model registry. Each model version is stored with its parameters, its measured accuracy
 * (always against a simple baseline) and a summary of the data it learnt from. A new version starts
 * PENDING and serves students only after an admin approves it; an approved version keeps serving until
 * a newer one is approved or it is put back on hold.
 */
import { pool, query, queryOne } from '../routes/db.js';

export type ModelStatus = 'PENDING' | 'APPROVED' | 'HELD';
export interface ModelRecord<P = any> {
  name: string; version: string; status: ModelStatus; params: P; metrics: Record<string, any>; data: Record<string, any>;
  trainedAt: string; decidedBy: string | null; decidedAt: string | null;
}

let ready: Promise<void> | null = null;
export const ensureRegistry = () => (ready ??= pool.query(`
  CREATE TABLE IF NOT EXISTS ml_models (
    name VARCHAR(60) NOT NULL, version VARCHAR(40) NOT NULL, status VARCHAR(12) NOT NULL DEFAULT 'PENDING',
    params JSONB NOT NULL, metrics JSONB NOT NULL DEFAULT '{}', data JSONB NOT NULL DEFAULT '{}',
    trained_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), decided_by TEXT, decided_at TIMESTAMPTZ,
    PRIMARY KEY (name, version));
  CREATE INDEX IF NOT EXISTS idx_ml_models_status ON ml_models (name, status);
`).then(() => undefined).catch((e) => { ready = null; throw e; }));

const toRecord = (r: any): ModelRecord => ({ name: r.name, version: r.version, status: r.status, params: r.params, metrics: r.metrics, data: r.data,
  trainedAt: r.trained_at, decidedBy: r.decided_by, decidedAt: r.decided_at });

/** Stores a newly trained version as PENDING. The version is the training time, so each run is kept. */
export async function saveCandidate(name: string, params: unknown, metrics: Record<string, any>, data: Record<string, any>) {
  await ensureRegistry();
  const version = new Date().toISOString().replace(/[-:T.]/g, '').slice(0, 17); // to the millisecond
  await pool.query(`INSERT INTO ml_models (name, version, params, metrics, data) VALUES ($1,$2,$3,$4,$5)`,
    [name, version, JSON.stringify(params), JSON.stringify(metrics), JSON.stringify(data)]);
  // Keep the last 5 versions of each model.
  await pool.query(`DELETE FROM ml_models WHERE name = $1 AND status <> 'APPROVED' AND version NOT IN
    (SELECT version FROM ml_models WHERE name = $1 ORDER BY trained_at DESC LIMIT 5)`, [name]);
  cache.delete(name);
  return version;
}

/** Approves one version (the previously approved one is held) or holds it. */
export async function decide(name: string, version: string, approve: boolean, who: string) {
  await ensureRegistry();
  const exists = await pool.query(`SELECT 1 FROM ml_models WHERE name = $1 AND version = $2`, [name, version]);
  if (!exists.rowCount) return false;
  if (approve) await pool.query(`UPDATE ml_models SET status = 'HELD', decided_by = $2, decided_at = NOW() WHERE name = $1 AND status = 'APPROVED'`, [name, `replaced by ${version}`]);
  const r = await pool.query(`UPDATE ml_models SET status = $3, decided_by = $4, decided_at = NOW() WHERE name = $1 AND version = $2`,
    [name, version, approve ? 'APPROVED' : 'HELD', who]);
  cache.delete(name);
  return (r.rowCount ?? 0) > 0;
}

const cache = new Map<string, { at: number; rec: ModelRecord | null }>();
/** The approved version of a model (cached for a minute), or null: callers then fall back to their non-AI logic. */
export async function approvedModel<P = any>(name: string): Promise<ModelRecord<P> | null> {
  const hit = cache.get(name);
  if (hit && Date.now() - hit.at < 60_000) return hit.rec as ModelRecord<P> | null;
  let rec: ModelRecord | null = null;
  try {
    await ensureRegistry();
    const r = await queryOne<any>(`SELECT * FROM ml_models WHERE name = $1 AND status = 'APPROVED' ORDER BY decided_at DESC LIMIT 1`, [name]);
    rec = r ? toRecord(r) : null;
  } catch { rec = null; }
  cache.set(name, { at: Date.now(), rec });
  return rec as ModelRecord<P> | null;
}

/** Every stored version, newest first (parameters left out: they can be large). */
export async function listModels() {
  await ensureRegistry();
  const rows = await query<any>(`SELECT name, version, status, metrics, data, trained_at, decided_by, decided_at FROM ml_models ORDER BY name, trained_at DESC`);
  return rows.map((r) => ({ ...toRecord({ ...r, params: null }) }));
}
