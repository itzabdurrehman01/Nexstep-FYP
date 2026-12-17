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

// Bumped when entries are added: re-running updates the same rows in place.
const SEED_KEY = `verified_courses_${VERIFIED_ON}_v2`;
const ADVISORY_LOCK_ID = 726_480_119;

type ApplyResult = { updated: number; inserted: number; relabelled: number; hidden: number } | { skipped: true };

export async function applyVerifiedCourses(opts: { onlyIfNotSeeded?: boolean } = {}): Promise<ApplyResult> {
  await ensureSampleSchema();
  await ensureEducationSchema();
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(`SET LOCAL lock_timeout = '3s'`);
    await client.query(`SET LOCAL statement_timeout = '15s'`);
    // If the serverless function is frozen mid-transaction, Postgres ends it instead of keeping the locks.
    await client.query(`SET LOCAL idle_in_transaction_session_timeout = '5s'`);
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

    // Matching is worked out here from one read, so the writes below are a few set-based statements:
    // the transaction holds its locks on courses for well under a second.
    const allNames = [...new Set(VERIFIED_COURSES.flatMap((c) => [c.title, ...(c.replaces || [])].map((n) => n.toLowerCase())))];
    const rows: { id: string; t: string; is_sample: boolean; source_slug: string | null; active: boolean; created_at: Date }[] = (await client.query(
      `SELECT id, LOWER(title) AS t, is_sample, source_slug, COALESCE(is_active, TRUE) AS active, created_at
       FROM courses WHERE LOWER(title) = ANY($1::text[]) ORDER BY created_at`, [allNames])).rows;
    const touched = new Set<string>();
    const updates: Record<string, unknown>[] = [];
    const inserts: Record<string, unknown>[] = [];
    for (const c of VERIFIED_COURSES) {
      const own = c.title.toLowerCase();
      // A course another source already publishes under this title (e.g. the DigiSkills listing) is left to that source.
      if (rows.some((r) => r.t === own && !r.is_sample && r.source_slug && r.active)) continue;
      const names = [own, ...(c.replaces || []).map((n) => n.toLowerCase())];
      const candidates = rows.filter((r) => names.includes(r.t) && !r.source_slug && !touched.has(r.id));
      const existing = candidates.find((r) => r.t === own) || candidates[0];
      const v = { title: c.title.slice(0, 255), provider: c.provider.slice(0, 255), description: c.description,
        skills: c.skills, duration: c.duration?.slice(0, 100) ?? null, format: c.format.slice(0, 50), price: c.pricePkr, url: c.url };
      if (existing) { touched.add(existing.id); updates.push({ ...v, id: existing.id }); } else inserts.push(v);
    }
    const cols = `title text, provider text, description text, skills jsonb, duration text, format text, price int, url text`;
    if (updates.length) {
      await client.query(
        `UPDATE courses c SET title=v.title, provider=v.provider, description=v.description, skills_covered=v.skills, duration=v.duration,
           format=v.format, price_pkr=v.price, enrollment_url=v.url, source_url=v.url, last_verified_at=$2, verification_status='VERIFIED',
           is_sample=FALSE, is_active=TRUE, updated_at=NOW()
         FROM jsonb_to_recordset($1::jsonb) AS v(id uuid, ${cols}) WHERE c.id = v.id`, [JSON.stringify(updates), VERIFIED_ON]);
    }
    if (inserts.length) {
      const ids = (await client.query(
        `INSERT INTO courses (title, provider, description, skills_covered, duration, format, price_pkr, enrollment_url, source_url,
           last_verified_at, verification_status, is_sample, is_active)
         SELECT v.title, v.provider, v.description, v.skills, v.duration, v.format, v.price, v.url, v.url, $2, 'VERIFIED', FALSE, TRUE
         FROM jsonb_to_recordset($1::jsonb) AS v(${cols}) RETURNING id`, [JSON.stringify(inserts), VERIFIED_ON])).rows;
      ids.forEach((r) => touched.add(r.id));
    }
    const updated = updates.length;
    const inserted = inserts.length;

    const hidden = (await client.query(
      `UPDATE courses SET is_active = FALSE, updated_at = NOW()
       WHERE is_sample AND COALESCE(is_active, TRUE) AND NOT (id = ANY($1::uuid[]))`, [[...touched]])).rowCount || 0;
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
