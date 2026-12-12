/**
 * The job-field model learns from its mistakes: students can say a job's field is wrong and pick the right one.
 * When at least MIN_AGREE different people agree on the same field for a job title (and they outnumber anyone
 * who chose differently), that title's field is corrected for everyone at once. The corrections are also
 * exported as labelled data for the next full retrain (scripts/export_job_field_feedback.ts →
 * ml/src/jobs/train_job_field.py), so the model itself improves, not only the overrides.
 */
import { query } from '../routes/db.js';
import { classifyJobField, jobFieldModelInfo } from './jobFieldModel.js';

export const MIN_AGREE = 2;
export const FIELDS = jobFieldModelInfo.labels;
const titleKey = (t: string) => String(t ?? '').toLowerCase().replace(/\([^)]*\)/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();

let ready: Promise<void> | null = null;
export function ensureFeedbackTable() {
  ready ??= query(`CREATE TABLE IF NOT EXISTS job_field_feedback (
      job_id TEXT NOT NULL, user_id TEXT NOT NULL, title_key TEXT NOT NULL, title TEXT NOT NULL,
      predicted VARCHAR(60) NOT NULL, suggested VARCHAR(60) NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY (job_id, user_id))`).then(() => undefined).catch((e) => { ready = null; throw e; });
  return ready;
}

export async function recordFeedback(job: { id: string; title: string; company?: string }, userId: string, suggested: string) {
  if (!FIELDS.includes(suggested)) throw Object.assign(new Error('Unknown field.'), { status: 400 });
  await ensureFeedbackTable();
  const predicted = classifyJobField(job.title, job.company ?? '').field;
  await query(`INSERT INTO job_field_feedback (job_id, user_id, title_key, title, predicted, suggested) VALUES ($1,$2,$3,$4,$5,$6)
    ON CONFLICT (job_id, user_id) DO UPDATE SET suggested = EXCLUDED.suggested, predicted = EXCLUDED.predicted, created_at = NOW()`,
    [job.id, userId, titleKey(job.title), job.title, predicted, suggested]);
  cache = null;
  return { predicted, suggested };
}

/** Learned corrections by title: the field enough people agreed on. Cached for five minutes. */
let cache: { at: number; map: Map<string, { field: string; votes: number }> } | null = null;
export async function learnedCorrections() {
  if (cache && Date.now() - cache.at < 5 * 60_000) return cache.map;
  const map = new Map<string, { field: string; votes: number }>();
  try {
    await ensureFeedbackTable();
    const rows = await query<any>(`SELECT title_key, suggested, COUNT(DISTINCT user_id)::int AS n FROM job_field_feedback GROUP BY title_key, suggested`);
    const byTitle = new Map<string, { field: string; n: number }[]>();
    for (const r of rows) byTitle.set(r.title_key, [...(byTitle.get(r.title_key) ?? []), { field: r.suggested, n: r.n }]);
    for (const [key, votes] of byTitle) {
      votes.sort((a, b) => b.n - a.n);
      const top = votes[0]; const rest = votes.slice(1).reduce((s, v) => s + v.n, 0);
      if (top.n >= MIN_AGREE && top.n > rest) map.set(key, { field: top.field, votes: top.n });
    }
  } catch (e: any) { console.error('[ml] job-field corrections', e?.message); }
  cache = { at: Date.now(), map };
  return map;
}

/** The field for a job: a learned correction when there is one, otherwise the model's prediction. */
export function fieldFor(job: { title: string; company?: string }, corrections: Map<string, { field: string; votes: number }>) {
  const fix = corrections.get(titleKey(job.title));
  if (fix) return { field: fix.field, confidence: 1, source: 'learned' as const };
  const c = classifyJobField(job.title, job.company ?? '');
  return { field: c.field, confidence: Math.round(c.prob * 100) / 100, source: 'model' as const };
}

/** How often students say the model is wrong (for the admin status). */
export async function feedbackStats() {
  await ensureFeedbackTable();
  const r = await query<any>(`SELECT COUNT(*)::int AS reports, COUNT(*) FILTER (WHERE predicted <> suggested)::int AS disagreed FROM job_field_feedback`);
  return { reports: r[0]?.reports ?? 0, disagreed: r[0]?.disagreed ?? 0, learnedTitles: (await learnedCorrections()).size };
}
