/**
 * Second pass over verified data (17 Dec 2026), run once at start-up:
 *
 * - University fees from src/data/verified/universities.ts go onto each university's row
 *   (the first pass has already run in production, so new fees need their own pass).
 * - Each university's "last merit" is filled from its own verified merit cutoffs: BS Computer
 *   Science where published, otherwise MBBS, otherwise its highest programme; latest year first.
 * - Entry tests get the facts checked on the conducting bodies' pages (src/data/verified/entryTests.ts).
 *
 * Matching is done from one read, and the writes are a few set-based statements, so the
 * transaction holds its locks for well under a second (see verifiedCourses.service.ts).
 */
import { pool } from '../routes/db.js';
import { ensureSampleSchema } from './sampleData.service.js';
import { ensureLiveDataSchema } from './liveData.service.js';
import { describe } from './verifiedUniversities.service.js';
import { UNIVERSITIES_VERIFIED_ON as VERIFIED_ON, VERIFIED_UNIVERSITIES } from '../data/verified/universities.js';
import { ENTRY_TESTS_VERIFIED_ON, VERIFIED_ENTRY_TESTS } from '../data/verified/entryTests.js';

const SEED_KEY = `verified_fees_tests_${VERIFIED_ON}`;
const ADVISORY_LOCK_ID = 726_480_120;

type ApplyResult = { fees: number; merit: number; entryTests: number } | { skipped: true };

export async function applyVerifiedFeesAndTests(opts: { onlyIfNotSeeded?: boolean } = {}): Promise<ApplyResult> {
  await ensureSampleSchema();
  await ensureLiveDataSchema().catch(() => {});
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(`SET LOCAL lock_timeout = '3s'`);
    await client.query(`SET LOCAL statement_timeout = '15s'`);
    await client.query(`SET LOCAL idle_in_transaction_session_timeout = '5s'`);
    const locked = (await client.query(`SELECT pg_try_advisory_xact_lock($1) AS ok`, [ADVISORY_LOCK_ID])).rows[0]?.ok;
    const seeded = opts.onlyIfNotSeeded
      && (await client.query(`SELECT 1 FROM content_seeds WHERE key = $1`, [SEED_KEY])).rowCount;
    if (!locked || seeded) {
      await client.query('ROLLBACK');
      return { skipped: true };
    }

    // ── University fees ── (same row choice as the first pass: HEC's row for a merge, else the sample row)
    const withFees = VERIFIED_UNIVERSITIES.filter((u) => (u.action === 'verify' || u.action === 'merge') && (u.annualFeePkr || u.feeNote));
    const names = [...new Set(withFees.flatMap((u) => [u.sample, u.action === 'merge' ? u.into : u.sample].map((n) => n.toLowerCase())))];
    const rows: { id: string; n: string; is_sample: boolean; active: boolean }[] = (await client.query(
      `SELECT id, LOWER(name) AS n, is_sample, COALESCE(is_active, TRUE) AS active FROM universities
       WHERE LOWER(name) = ANY($1::text[]) ORDER BY created_at`, [names])).rows;
    const updates: { id: string; fee: number | null; descr: string }[] = [];
    for (const u of withFees) {
      if (u.action !== 'verify' && u.action !== 'merge') continue;
      const hec = u.action === 'merge' ? rows.find((r) => r.n === u.into.toLowerCase() && !r.is_sample) : undefined;
      const row = hec || rows.find((r) => r.n === u.sample.toLowerCase() && r.active);
      if (row) updates.push({ id: row.id, fee: u.annualFeePkr ?? null, descr: describe(u) });
    }
    if (updates.length) {
      await client.query(
        `UPDATE universities u SET annual_fee_pkr = v.fee, description = v.descr, updated_at = NOW()
         FROM jsonb_to_recordset($1::jsonb) AS v(id uuid, fee int, descr text) WHERE u.id = v.id`, [JSON.stringify(updates)]);
    }

    // ── Last merit, from the university's own verified cutoffs ──
    const merit = (await client.query(
      `WITH best AS (
         SELECT DISTINCT ON (university_id) university_id, merit_pct, program_name, academic_year
         FROM merit_cutoffs
         WHERE university_id IS NOT NULL AND merit_pct IS NOT NULL AND NOT is_sample AND verification_status = 'VERIFIED'
         ORDER BY university_id, (program_name ILIKE 'BS Computer Science') DESC, (program_name = 'MBBS') DESC,
                  academic_year DESC, merit_pct DESC)
       UPDATE universities u SET merit_cutoff_pct = b.merit_pct,
         description = CONCAT_WS(' ', NULLIF(u.description, ''),
           'Last closing merit: ' || TRIM(TRAILING '.' FROM TRIM(TRAILING '0' FROM b.merit_pct::text)) || '% for ' || b.program_name || ' (' || b.academic_year || ').'),
         updated_at = NOW()
       FROM best b WHERE u.id = b.university_id AND COALESCE(u.is_active, TRUE)`)).rowCount || 0;

    // ── Entry tests ── (the table exists wherever the live-data schema has run)
    let entryTests = 0;
    await client.query('SAVEPOINT entry_tests');
    try {
      entryTests = (await client.query(
        `UPDATE entry_tests t SET
           conducted_by = COALESCE(v."conductedBy", t.conducted_by), cutoff_range = v."cutoffRange",
           test_pattern = COALESCE(v."testPattern", t.test_pattern), official_url = COALESCE(v."officialUrl", t.official_url),
           source_url = COALESCE(v."sourceUrl", t.source_url),
           latest_notice = COALESCE(v."latestNotice", t.latest_notice), notice_url = COALESCE(v."noticeUrl", t.notice_url),
           registration_deadline = COALESCE(v."registrationDeadline"::date, t.registration_deadline),
           test_date = COALESCE(v."testDate"::date, t.test_date),
           verification_status = CASE WHEN v.verified THEN 'VERIFIED' ELSE t.verification_status END,
           freshness_status = CASE WHEN v.verified THEN 'FRESH' ELSE t.freshness_status END,
           last_verified_at = CASE WHEN v.verified THEN $2::date ELSE t.last_verified_at END,
           updated_at = NOW()
         FROM jsonb_to_recordset($1::jsonb) AS v(id text, verified boolean, "conductedBy" text, "cutoffRange" text, "testPattern" text,
           "officialUrl" text, "sourceUrl" text, "latestNotice" text, "noticeUrl" text, "registrationDeadline" text, "testDate" text)
         WHERE t.id = v.id`, [JSON.stringify(VERIFIED_ENTRY_TESTS), ENTRY_TESTS_VERIFIED_ON])).rowCount || 0;
      await client.query('RELEASE SAVEPOINT entry_tests');
    } catch {
      await client.query('ROLLBACK TO SAVEPOINT entry_tests');
    }

    await client.query(`INSERT INTO content_seeds (key) VALUES ($1) ON CONFLICT DO NOTHING`, [SEED_KEY]);
    await client.query('COMMIT');
    return { fees: updates.length, merit, entryTests };
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

/** Start-up hook: applies once, then is a single cheap lookup. */
export async function ensureVerifiedFeesAndTests(): Promise<void> {
  const seeded = await pool.query(`SELECT 1 FROM content_seeds WHERE key = $1`, [SEED_KEY]).catch(() => null);
  if (seeded?.rowCount) return;
  const result = await applyVerifiedFeesAndTests({ onlyIfNotSeeded: true });
  if (!('skipped' in result)) console.log('[BOOTSTRAP] Verified fees, merit and entry tests applied:', result);
}
