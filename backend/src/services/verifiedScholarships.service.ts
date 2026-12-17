/**
 * Replaces the sample scholarships with ones checked on their official pages
 * (src/data/verified/scholarships.ts). Runs once per dataset version at start-up.
 *
 * - An entry whose name (or one of its `replaces` names) already exists updates
 *   that row in place, so saved bookmarks and history keep pointing at it.
 * - Other entries are inserted.
 * - Sample scholarships that no official page confirmed are hidden
 *   (is_active = FALSE), not deleted, so an admin can bring one back.
 */
import { pool, queryOne } from '../routes/db.js';
import { ensureSampleSchema } from './sampleData.service.js';
import { VERIFIED_ON, VERIFIED_SCHOLARSHIPS, VERIFIED_YEAR } from '../data/verified/scholarships.js';

const SEED_KEY = `verified_scholarships_${VERIFIED_ON}`;

// Any fixed number: lets one server instance at a time apply the dataset.
const ADVISORY_LOCK_ID = 726_480_116;

type ApplyResult = { updated: number; inserted: number; hidden: number } | { skipped: true };

/**
 * Applies the dataset in one transaction. On serverless hosting many instances
 * start together, so only the one that gets the advisory lock does the work and
 * the rest skip. Short lock and statement timeouts make a contended run fail
 * fast (and retry on a later start) instead of making other requests queue.
 */
export async function applyVerifiedScholarships(opts: { onlyIfNotSeeded?: boolean } = {}): Promise<ApplyResult> {
  await ensureSampleSchema();
  const client = await pool.connect();
  let updated = 0;
  let inserted = 0;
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
    const touched: string[] = [];
    for (const s of VERIFIED_SCHOLARSHIPS) {
      const names = [s.name, ...(s.replaces || [])].map((n) => n.toLowerCase());
      const existing = (await client.query(
        `SELECT id FROM scholarships WHERE LOWER(name) = ANY($1::text[]) AND NOT (id = ANY($2::uuid[]))
         ORDER BY (LOWER(name) = $3) DESC, created_at LIMIT 1`,
        [names, touched, s.name.toLowerCase()])).rows[0];
      const values = [
        s.name.slice(0, 255), s.provider.slice(0, 255), s.description, s.province.slice(0, 100), s.category.slice(0, 100),
        // Closing dates are Pakistan calendar dates: end of that day in PKT.
        s.coverage, s.amountPkr, s.maxFamilyIncome, s.minAcademicPct, s.deadline ? `${s.deadline}T23:59:00+05:00` : null, s.deadlineNote.slice(0, 100),
        s.url, s.levels, s.eligibility, VERIFIED_ON, VERIFIED_YEAR,
      ];
      if (existing) {
        await client.query(
          `UPDATE scholarships SET name=$1, provider=$2, description=$3, province=$4, category=$5, coverage=$6, amount_pkr=$7,
             max_family_income=$8, min_academic_pct=$9, deadline=$10, deadline_note=$11, application_url=$12, official_url=$12,
             source_url=$12, education_levels=$13, eligibility=$14, last_verified_at=$15, verified_year=$16,
             verification_status='VERIFIED', freshness_status='FRESH', is_sample=FALSE, is_active=TRUE, updated_at=NOW()
           WHERE id=$17`, [...values, existing.id]);
        touched.push(existing.id);
        updated++;
      } else {
        const row = (await client.query(
          `INSERT INTO scholarships (name, provider, description, province, category, coverage, amount_pkr, max_family_income,
             min_academic_pct, deadline, deadline_note, application_url, official_url, source_url, education_levels, eligibility,
             last_verified_at, verified_year, verification_status, freshness_status, is_sample, is_active)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$12,$12,$13,$14,$15,$16,'VERIFIED','FRESH',FALSE,TRUE)
           RETURNING id`, values)).rows[0];
        touched.push(row.id);
        inserted++;
      }
    }
    const hidden = (await client.query(
      `UPDATE scholarships SET is_active = FALSE, updated_at = NOW()
       WHERE is_sample AND verification_status = 'SAMPLE' AND is_active AND NOT (id = ANY($1::uuid[]))`, [touched])).rowCount || 0;
    await client.query(`INSERT INTO content_seeds (key) VALUES ($1) ON CONFLICT DO NOTHING`, [SEED_KEY]);
    await client.query('COMMIT');
    return { updated, inserted, hidden };
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

/** Called at start-up, after the sample data: applies this dataset version once. */
export async function ensureVerifiedScholarships(): Promise<void> {
  await ensureSampleSchema();
  if (await queryOne<any>(`SELECT 1 FROM content_seeds WHERE key = $1`, [SEED_KEY])) return;
  const r = await applyVerifiedScholarships({ onlyIfNotSeeded: true });
  if ('skipped' in r) return;
  console.log(`[verified-scholarships] ${VERIFIED_ON}: updated ${r.updated}, added ${r.inserted}, hid ${r.hidden} unconfirmed sample entries`);
}
