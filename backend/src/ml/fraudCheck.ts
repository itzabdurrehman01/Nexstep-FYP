/**
 * NexStep's fake-data check, used before anything is published (admin forms, web import, scrapers).
 *
 *   jobs          scam rules + the trained fake-job model (src/ml/fakeJobModel.ts)
 *   scholarships  scam rules (fees, CNIC/bank requests, off-site links claiming to be official)
 *   courses       scam rules
 *   universities  must be on HEC's recognised list (kept current by the HEC scraper), + scam rules
 *
 * Verdicts: clean · suspicious (published only after a person looks) · fake (blocked; an admin can
 * clear it after checking with the organisation).
 *
 * The model follows the ML guardrails (ml/README.md): it is registered PENDING and only advises until
 * an admin approves it; until then a high score makes a record "suspicious", never "fake".
 * Jobs from official government portals (NJP) are blocked only by hard rules; the model, trained mostly
 * on foreign ads, marks them suspicious at most.
 */
import { query, queryOne } from '../routes/db.js';
import { fakeJobModelInfo, fakeJobProbability } from './fakeJobModel.js';
import { ruleHits } from './fraudRules.js';
import { nameKey, universityKey } from '../scrapers/parsers.js';
import { isAllowedHost } from '../routes/webImport.routes.js';

export type Verdict = 'clean' | 'suspicious' | 'fake';
export interface Assessment {
  verdict: Verdict;
  score: number;
  reasons: string[];
  modelScore?: number;
  modelStatus?: 'approved' | 'pending';
  modelVersion?: string;
}
export interface AssessContext { officialSource?: boolean; modelApproved?: boolean; hecKnown?: boolean | null }

const pct = (x: number) => `${Math.round(x * 100)}%`;
const textOf = (data: Record<string, any>, keys: string[]) => keys.map((k) => data?.[k]).filter((v) => v !== undefined && v !== null && v !== '')
  .map((v) => (Array.isArray(v) ? v.join(', ') : String(v))).join(' \n ');

const FIELDS: Record<string, string[]> = {
  jobs: ['title', 'company', 'description', 'location', 'city', 'employmentType', 'requiredSkills', 'applicationUrl'],
  scholarships: ['name', 'provider', 'description', 'eligibility', 'coverage', 'applicationUrl', 'officialUrl'],
  courses: ['title', 'provider', 'description', 'enrollmentUrl'],
  universities: ['name', 'description', 'officialWebsite', 'admissionsUrl'],
};
const LINKS: Record<string, string[]> = {
  jobs: ['applicationUrl'], scholarships: ['applicationUrl', 'officialUrl'], courses: ['enrollmentUrl'], universities: ['officialWebsite', 'admissionsUrl'],
};

/** Pure check (no database): used by the API through assessRecord, and by the tests directly. */
export function assessSync(type: string, data: Record<string, any>, ctx: AssessContext = {}): Assessment {
  const fields = FIELDS[type];
  if (!fields) return { verdict: 'clean', score: 0, reasons: [] };
  const text = textOf(data, fields);
  const links = (LINKS[type] ?? []).map((k) => data?.[k]).filter(Boolean).map(String);
  // Links to any site on NexStep's official allow-list (.gov.pk, .edu.pk, HEC, PEEF, DigiSkills, NTS…) are fine.
  const hits = ruleHits(text, { links, isOfficialHost: isAllowedHost });
  const reasons = hits.map((h) => h.reason);
  const hard = hits.some((h) => h.level === 'hard');
  const soft = hits.filter((h) => h.level === 'soft').length;
  let score = hard ? 0.97 : 1 - Math.pow(0.65, soft);
  let verdict: Verdict = hard || soft >= 2 ? 'fake' : soft === 1 ? 'suspicious' : 'clean';
  const out: Assessment = { verdict, score, reasons };

  if (type === 'jobs') {
    const { prob, topTerms } = fakeJobProbability(text);
    const thr = fakeJobModelInfo.threshold;
    out.modelScore = Math.round(prob * 1000) / 1000;
    out.modelStatus = ctx.modelApproved ? 'approved' : 'pending';
    out.modelVersion = fakeJobModelInfo.version;
    const words = topTerms.length ? ` (words like "${topTerms.slice(0, 3).join('", "')}")` : '';
    if (prob >= thr) {
      if (ctx.modelApproved && !ctx.officialSource) {
        verdict = 'fake';
        reasons.push(`AI fake-job detector: ${pct(prob)} likely fraudulent${words}.`);
      } else {
        if (verdict === 'clean') verdict = 'suspicious';
        reasons.push(`AI fake-job detector: ${pct(prob)} likely fraudulent${words}${ctx.officialSource ? ' — official government portal, so not blocked' : ' — model awaiting admin approval, so advisory only'}.`);
      }
      score = Math.max(score, prob);
    } else if (prob >= thr * 0.6 && !ctx.officialSource) {
      if (verdict === 'clean') verdict = 'suspicious';
      reasons.push(`AI fake-job detector: ${pct(prob)} — worth a second look${words}.`);
      score = Math.max(score, prob);
    }
  }

  if (type === 'universities' && ctx.hecKnown === false) {
    if (verdict === 'clean') verdict = 'suspicious';
    reasons.push("Not on HEC's list of recognised universities — check it is a real, chartered institution before publishing.");
    score = Math.max(score, 0.6);
  }
  out.verdict = verdict;
  out.score = Math.round(score * 1000) / 1000;
  return out;
}

// ── Model approval (ML guardrail: PENDING until an admin approves) ─────────────────────────────
let approvalCache: { at: number; approved: boolean } | null = null;
let tableReady: Promise<void> | null = null;
const ensureModelTable = () => (tableReady ??= query(`CREATE TABLE IF NOT EXISTS ml_model_approvals (
    model_version TEXT PRIMARY KEY, status TEXT NOT NULL, decided_by TEXT, decided_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`).then(() => undefined).catch((e) => { tableReady = null; throw e; }));

export async function fakeJobModelApproved(): Promise<boolean> {
  if (approvalCache && Date.now() - approvalCache.at < 60_000) return approvalCache.approved;
  try {
    await ensureModelTable();
    const row = await queryOne<any>(`SELECT status FROM ml_model_approvals WHERE model_version = $1`, [fakeJobModelInfo.version]);
    approvalCache = { at: Date.now(), approved: row?.status === 'APPROVED' };
  } catch { approvalCache = { at: Date.now(), approved: false }; }
  return approvalCache.approved;
}

export async function setFakeJobModelApproval(status: 'APPROVED' | 'PENDING', who: string) {
  await ensureModelTable();
  await query(
    `INSERT INTO ml_model_approvals (model_version, status, decided_by) VALUES ($1,$2,$3)
     ON CONFLICT (model_version) DO UPDATE SET status = EXCLUDED.status, decided_by = EXCLUDED.decided_by, decided_at = NOW()`,
    [fakeJobModelInfo.version, status, who]);
  approvalCache = null;
}

export async function fakeJobModelStatus() {
  await ensureModelTable().catch(() => {});
  const row = await queryOne<any>(`SELECT status, decided_by, decided_at FROM ml_model_approvals WHERE model_version = $1`, [fakeJobModelInfo.version]).catch(() => null);
  return { ...fakeJobModelInfo, approvalStatus: row?.status === 'APPROVED' ? 'APPROVED' : 'PENDING', decidedBy: row?.decided_by ?? null, decidedAt: row?.decided_at ?? null };
}

// ── HEC recognised list (filled by the HEC universities scraper) ───────────────────────────────
let registryReady: Promise<void> | null = null;
export const ensureOfficialRegistry = () => (registryReady ??= query(`CREATE TABLE IF NOT EXISTS official_registry (
    kind TEXT NOT NULL, key TEXT NOT NULL, name_key TEXT NOT NULL, name TEXT NOT NULL, city TEXT, province TEXT, sector TEXT,
    source_url TEXT, last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), PRIMARY KEY (kind, key)
  );
  CREATE INDEX IF NOT EXISTS idx_official_registry_name ON official_registry (kind, name_key)`).then(() => undefined).catch((e) => { registryReady = null; throw e; }));

/** True/false when HEC's list is loaded (seen in the last 45 days), null when it is not available. */
export async function onHecList(name: string, city?: string | null): Promise<boolean | null> {
  try {
    await ensureOfficialRegistry();
    const n = await queryOne<any>(`SELECT COUNT(*)::int AS n FROM official_registry WHERE kind = 'hec_university' AND last_seen_at > NOW() - INTERVAL '45 days'`);
    if (!n || n.n < 100) return null;
    const hit = await queryOne<any>(
      `SELECT 1 FROM official_registry WHERE kind = 'hec_university' AND last_seen_at > NOW() - INTERVAL '45 days' AND (key = $1 OR name_key = $2) LIMIT 1`,
      [universityKey({ name, city: city ?? '' }), nameKey(String(name ?? ''))]);
    return !!hit;
  } catch { return null; }
}

/** The check with database context (model approval, HEC list). */
export async function assessRecord(type: string, data: Record<string, any>, opts: { officialSource?: boolean } = {}): Promise<Assessment> {
  const modelApproved = type === 'jobs' ? await fakeJobModelApproved() : false;
  const hecKnown = type === 'universities' ? await onHecList(data?.name, data?.city) : null;
  return assessSync(type, data, { officialSource: opts.officialSource, modelApproved, hecKnown });
}

export class FraudBlockedError extends Error {
  status = 400;
  code = 'FRAUD_BLOCKED';
  constructor(public assessment: Assessment) {
    super(`Blocked as likely fake: ${assessment.reasons.join(' ')} If you have confirmed it with the organisation, tick "I checked this is genuine" and save again.`);
  }
}
