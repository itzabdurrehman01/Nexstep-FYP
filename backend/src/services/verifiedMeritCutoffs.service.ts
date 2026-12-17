/**
 * Adds closing merits read from official documents (src/data/verified/meritCutoffs.ts) and
 * removes the made-up sample cutoffs. Runs once per dataset version at start-up, one server
 * instance at a time (same guard as the verified scholarships and universities).
 *
 * The sample cutoffs are deleted rather than hidden: the merit table has no "hidden" flag and
 * many readers. They can be loaded again from sampleData.json through the admin sample-data tool.
 */
import { pool } from '../routes/db.js';
import { ensureSampleSchema } from './sampleData.service.js';
import { ensureMeritSchema } from './merit.service.js';
import { MERIT_VERIFIED_ON as VERIFIED_ON, VERIFIED_CUTOFF_SOURCES } from '../data/verified/meritCutoffs.js';

const SEED_KEY = `verified_merit_cutoffs_${VERIFIED_ON}`;
const ADVISORY_LOCK_ID = 726_480_118;
const VERIFIED_YEAR = Number(VERIFIED_ON.slice(0, 4));

type ApplyResult = { saved: number; removedSamples: number } | { skipped: true };

export async function applyVerifiedMeritCutoffs(opts: { onlyIfNotSeeded?: boolean } = {}): Promise<ApplyResult> {
  await ensureSampleSchema();
  await ensureMeritSchema();
  const client = await pool.connect();
  let saved = 0;
  try {
    await client.query('BEGIN');
    await client.query(`SET LOCAL lock_timeout = '3s'`);
    await client.query(`SET LOCAL statement_timeout = '15s'`);
    const locked = (await client.query(`SELECT pg_try_advisory_xact_lock($1) AS ok`, [ADVISORY_LOCK_ID])).rows[0]?.ok;
    const seeded = opts.onlyIfNotSeeded
      && (await client.query(`SELECT 1 FROM content_seeds WHERE key = $1`, [SEED_KEY])).rowCount;
    if (!locked || seeded) {
      await client.query('ROLLBACK');
      return { skipped: true };
    }

    for (const src of VERIFIED_CUTOFF_SOURCES) {
      const uni = (await client.query(
        `SELECT id, name FROM universities WHERE LOWER(name) = LOWER($1) AND COALESCE(is_active, TRUE)
         ORDER BY is_sample ASC, created_at LIMIT 1`, [src.university])).rows[0];
      for (const p of src.programs) {
        const w = p.weights === null ? null : src.weights;
        await client.query(
          `INSERT INTO merit_cutoffs (institution_type, university_id, university_name, program_name, degree_type, entry_test,
             academic_year, merit_pct, matric_weight, fsc_weight, test_weight, city, source_url, verification_status,
             is_sample, verified_year, last_verified_at, updated_at)
           VALUES ('university',$1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,'VERIFIED',FALSE,$13,$14,NOW())
           ON CONFLICT (institution_type, LOWER(university_name), LOWER(program_name), academic_year) DO UPDATE SET
             university_id = EXCLUDED.university_id, degree_type = EXCLUDED.degree_type, entry_test = EXCLUDED.entry_test,
             merit_pct = EXCLUDED.merit_pct, matric_weight = EXCLUDED.matric_weight, fsc_weight = EXCLUDED.fsc_weight,
             test_weight = EXCLUDED.test_weight, city = EXCLUDED.city, source_url = EXCLUDED.source_url,
             verification_status = 'VERIFIED', is_sample = FALSE, verified_year = EXCLUDED.verified_year,
             last_verified_at = EXCLUDED.last_verified_at, updated_at = NOW()`,
          [uni?.id ?? null, uni?.name ?? src.university, p.program, p.degreeType, p.entryTest ?? null, src.academicYear, p.meritPct,
            w?.matric ?? null, w?.inter ?? null, w?.test ?? null, src.city, src.sourceUrl, VERIFIED_YEAR, VERIFIED_ON]);
        saved++;
      }
    }

    const removedSamples = (await client.query(
      `DELETE FROM merit_cutoffs WHERE is_sample AND verification_status = 'SAMPLE'`)).rowCount || 0;
    await client.query(`INSERT INTO content_seeds (key) VALUES ($1) ON CONFLICT DO NOTHING`, [SEED_KEY]);
    await client.query('COMMIT');
    return { saved, removedSamples };
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

/** Start-up hook: applies the dataset once, then is a single cheap lookup. */
export async function ensureVerifiedMeritCutoffs(): Promise<void> {
  const seeded = await pool.query(`SELECT 1 FROM content_seeds WHERE key = $1`, [SEED_KEY]).catch(() => null);
  if (seeded?.rowCount) return;
  const result = await applyVerifiedMeritCutoffs({ onlyIfNotSeeded: true });
  if (!('skipped' in result)) console.log('[BOOTSTRAP] Verified merit cutoffs applied:', result);
}
