/**
 * Replaces the sample courses with ones checked on their providers' own pages
 * (src/data/verified/courses.ts). Runs once per dataset version at start-up, one server instance
 * at a time (same guard as the verified scholarships and universities).
 *
 * - An entry whose title (or a `replaces` title) already exists updates that row in place, so
 *   bookmarks keep pointing at it; other entries are inserted.
 * - Sample rows the NAVTTC listing had merged into are relabelled as NAVTTC courses.
 * - Sample courses no provider page confirmed are hidden (is_active = FALSE), not deleted.
 */
import { pool } from '../routes/db.js';
import { ensureSampleSchema } from './sampleData.service.js';
import { ensureEducationSchema } from '../routes/education.routes.js';
import { COURSES_VERIFIED_ON as VERIFIED_ON, RELABEL_AS_NAVTTC, VERIFIED_COURSES } from '../data/verified/courses.js';

const SEED_KEY = `verified_courses_${VERIFIED_ON}`;
const ADVISORY_LOCK_ID = 726_480_119;

type ApplyResult = { updated: number; inserted: number; relabelled: number; hidden: number } | { skipped: true };

export async function applyVerifiedCourses(opts: { onlyIfNotSeeded?: boolean } = {}): Promise<ApplyResult> {
  await ensureSampleSchema();
  await ensureEducationSchema();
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

    const relabelled = (await client.query(
      `UPDATE courses SET provider = 'NAVTTC (Government of Pakistan)', format = 'On campus', price_pkr = NULL,
         description = 'NAVTTC short course. See the NAVTTC page for training centres, dates and eligibility.',
         is_sample = FALSE, verification_status = 'VERIFIED', updated_at = NOW()
       WHERE is_sample AND LOWER(title) = ANY($1::text[])`,
      [RELABEL_AS_NAVTTC.map((t) => t.toLowerCase())])).rowCount || 0;

    const touched: string[] = [];
    for (const c of VERIFIED_COURSES) {
      const names = [c.title, ...(c.replaces || [])].map((n) => n.toLowerCase());
      // A course another source already publishes under this title (e.g. the DigiSkills listing) is left to that source.
      const owned = (await client.query(
        `SELECT 1 FROM courses WHERE LOWER(title) = $1 AND NOT is_sample AND source_slug IS NOT NULL AND COALESCE(is_active, TRUE)`,
        [c.title.toLowerCase()])).rowCount;
      if (owned) continue;
      const existing = (await client.query(
        `SELECT id FROM courses WHERE LOWER(title) = ANY($1::text[]) AND NOT (id = ANY($2::uuid[])) AND source_slug IS NULL
         ORDER BY (LOWER(title) = $3) DESC, created_at LIMIT 1`,
        [names, touched, c.title.toLowerCase()])).rows[0];
      const values = [c.title.slice(0, 255), c.provider.slice(0, 255), c.description, JSON.stringify(c.skills),
        c.duration?.slice(0, 100) ?? null, c.format.slice(0, 50), c.pricePkr, c.url, VERIFIED_ON];
      if (existing) {
        await client.query(
          `UPDATE courses SET title=$1, provider=$2, description=$3, skills_covered=$4::jsonb, duration=$5, format=$6, price_pkr=$7,
             enrollment_url=$8, source_url=$8, last_verified_at=$9, verification_status='VERIFIED', is_sample=FALSE, is_active=TRUE,
             updated_at=NOW()
           WHERE id=$10`, [...values, existing.id]);
        touched.push(existing.id);
        updated++;
      } else {
        const row = (await client.query(
          `INSERT INTO courses (title, provider, description, skills_covered, duration, format, price_pkr, enrollment_url, source_url,
             last_verified_at, verification_status, is_sample, is_active)
           VALUES ($1,$2,$3,$4::jsonb,$5,$6,$7,$8,$8,$9,'VERIFIED',FALSE,TRUE) RETURNING id`, values)).rows[0];
        touched.push(row.id);
        inserted++;
      }
    }

    const hidden = (await client.query(
      `UPDATE courses SET is_active = FALSE, updated_at = NOW()
       WHERE is_sample AND COALESCE(is_active, TRUE) AND NOT (id = ANY($1::uuid[]))`, [touched])).rowCount || 0;
    await client.query(`INSERT INTO content_seeds (key) VALUES ($1) ON CONFLICT DO NOTHING`, [SEED_KEY]);
    await client.query('COMMIT');
    return { updated, inserted, relabelled, hidden };
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

/** Start-up hook: applies the dataset once, then is a single cheap lookup. */
export async function ensureVerifiedCourses(): Promise<void> {
  const seeded = await pool.query(`SELECT 1 FROM content_seeds WHERE key = $1`, [SEED_KEY]).catch(() => null);
  if (seeded?.rowCount) return;
  const result = await applyVerifiedCourses({ onlyIfNotSeeded: true });
  if (!('skipped' in result)) console.log('[BOOTSTRAP] Verified courses applied:', result);
}
