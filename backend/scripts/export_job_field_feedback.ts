/**
 * Exports what students taught the job-field model (corrections at least MIN_AGREE people agreed on) as
 * labelled data for the next full retrain: ml/data/job_field_corrections.json, read by
 * ml/src/jobs/train_job_field.py. Run with the production DATABASE_URL: npx tsx scripts/export_job_field_feedback.ts
 */
import { writeFileSync } from 'node:fs';
import { query, pool } from '../src/routes/db.js';
import { MIN_AGREE, ensureFeedbackTable } from '../src/ml/jobFieldLearning.js';

await ensureFeedbackTable();
const rows = await query<any>(`SELECT title_key, MIN(title) AS title, suggested, COUNT(DISTINCT user_id)::int AS n
  FROM job_field_feedback GROUP BY title_key, suggested HAVING COUNT(DISTINCT user_id) >= $1 ORDER BY n DESC`, [MIN_AGREE]);
const best = new Map<string, any>();
for (const r of rows) if (!best.has(r.title_key)) best.set(r.title_key, r);
const out = { exportedAt: new Date().toISOString(), minAgree: MIN_AGREE,
  rows: [...best.values()].map((r) => ({ title: r.title, company: '', label: r.suggested, votes: r.n })) };
writeFileSync(new URL('../ml/data/job_field_corrections.json', import.meta.url), JSON.stringify(out, null, 1));
console.log(`${out.rows.length} learned corrections exported`);
await pool.end();
