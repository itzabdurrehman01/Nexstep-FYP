/**
 * Replaces the sample universities' made-up details with what each university's own website
 * states (src/data/verified/universities.ts). Runs once per dataset version at start-up, with
 * the same one-instance-at-a-time guard as the verified scholarships.
 *
 * - verify:     the sample row keeps its id and gets the confirmed facts.
 * - merge:      the confirmed facts go onto the row from HEC's recognised list; merit cutoffs,
 *               degree links, bookmarks and usage move there; the sample copy is hidden.
 *               If HEC's row is not in this database, the sample row is verified in place.
 * - unverified: made-up fee, merit and tier are removed; the row stays labelled unverified.
 * - hide:       is_active = FALSE (never deleted, so an admin can bring it back).
 */
import type { PoolClient } from 'pg';
import { pool } from '../routes/db.js';
import { ensureSampleSchema } from './sampleData.service.js';
import {
  UNIVERSITIES_VERIFIED_ON as VERIFIED_ON,
  UNIVERSITIES_VERIFIED_YEAR as VERIFIED_YEAR,
  VERIFIED_UNIVERSITIES,
  type UniversityFacts as Facts,
} from '../data/verified/universities.js';

const SEED_KEY = `verified_universities_${VERIFIED_ON}`;
const ADVISORY_LOCK_ID = 726_480_117;

type ApplyResult = { verified: number; merged: number; unverified: number; hidden: number } | { skipped: true };

const checkedOn = new Date(`${VERIFIED_ON}T12:00:00+05:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

export function describe(f: Partial<Facts>): string {
  return [
    f.note,
    f.feeNote ? `Fee: ${f.feeNote}` : 'Fees are not published on the pages checked.',
    `Checked on the university's official website, ${checkedOn}.`,
  ].filter(Boolean).join(' ');
}

/** Runs one statement in a savepoint, so a table missing on this database does not abort the transaction. */
async function tryQuery(client: PoolClient, sql: string, params: unknown[]) {
  await client.query('SAVEPOINT uni_step');
  try {
    await client.query(sql, params);
    await client.query('RELEASE SAVEPOINT uni_step');
  } catch {
    await client.query('ROLLBACK TO SAVEPOINT uni_step');
  }
}

/** Writes confirmed facts onto a row. On HEC's own rows, name, city and provenance stay HEC's. */
async function writeFacts(client: PoolClient, id: string, f: Partial<Facts>, isHecRow: boolean) {
  const programs = f.programs?.length ? JSON.stringify(f.programs) : null;
  await client.query(
    `UPDATE universities SET
       official_website = COALESCE($2, official_website),
       city = CASE WHEN $3::text IS NOT NULL AND NOT $9 THEN $3 ELSE city END,
       has_hostel = $4,
       programs = COALESCE($5::jsonb, CASE WHEN $9 THEN programs ELSE '[]'::jsonb END),
       annual_fee_pkr = $6, merit_cutoff_pct = NULL, hec_rank_tier = NULL,
       description = $7,
       source_url = CASE WHEN $9 THEN source_url ELSE COALESCE($8, source_url) END,
       last_verified_at = $10, verified_year = $11, verification_status = 'VERIFIED', freshness_status = 'FRESH',
       is_sample = FALSE, is_active = TRUE, updated_at = NOW()
     WHERE id = $1`,
    [id, f.website ?? null, f.city ?? null, f.hasHostel ?? null, programs, f.annualFeePkr ?? null,
      describe(f), f.sourceUrl ?? null, isHecRow, VERIFIED_ON, VERIFIED_YEAR]);
}

/** Points everything that refers to the sample row at the HEC row instead. */
async function moveReferences(client: PoolClient, fromId: string, toId: string, toName: string) {
  await tryQuery(client, `UPDATE merit_cutoffs SET university_id = $2, university_name = $3 WHERE university_id = $1`, [fromId, toId, toName]);
  await tryQuery(client, `UPDATE degree_programs SET university_id = $2 WHERE university_id = $1`, [fromId, toId]);
  await tryQuery(client,
    `UPDATE university_programs up SET university_id = $2 WHERE up.university_id = $1
       AND NOT EXISTS (SELECT 1 FROM university_programs o WHERE o.university_id = $2 AND o.program_id = up.program_id)`, [fromId, toId]);
  await tryQuery(client,
    `UPDATE bookmarks b SET item_id = $2, title = $3 WHERE b.item_id = $1
       AND NOT EXISTS (SELECT 1 FROM bookmarks o WHERE o.user_id = b.user_id AND o.item_id = $2)`, [fromId, toId, toName]);
  await tryQuery(client, `UPDATE usage_events SET entity_id = $2, entity_label = $3 WHERE entity_id = $1`, [fromId, toId, toName]);
}

export async function applyVerifiedUniversities(opts: { onlyIfNotSeeded?: boolean } = {}): Promise<ApplyResult> {
  await ensureSampleSchema();
  const client = await pool.connect();
  const counts = { verified: 0, merged: 0, unverified: 0, hidden: 0 };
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

    for (const u of VERIFIED_UNIVERSITIES) {
      const sample = (await client.query(
        `SELECT id FROM universities WHERE LOWER(name) = LOWER($1) AND is_sample ORDER BY created_at LIMIT 1`, [u.sample])).rows[0];
      if (!sample) continue; // already applied, or removed by an admin

      if (u.action === 'hide') {
        await client.query(`UPDATE universities SET is_active = FALSE, updated_at = NOW() WHERE id = $1`, [sample.id]);
        counts.hidden++;
      } else if (u.action === 'unverified') {
        await client.query(
          `UPDATE universities SET annual_fee_pkr = NULL, merit_cutoff_pct = NULL, hec_rank_tier = NULL,
             verification_status = 'UNVERIFIED', description = $2, updated_at = NOW() WHERE id = $1`,
          [sample.id, `Not yet confirmed: ${u.reason} Fee and merit are not shown until they are checked.`]);
        counts.unverified++;
      } else if (u.action === 'merge') {
        const hec = (await client.query(
          `SELECT id, name FROM universities WHERE LOWER(name) = LOWER($1) AND NOT is_sample ORDER BY created_at LIMIT 1`, [u.into])).rows[0];
        if (hec) {
          await writeFacts(client, hec.id, u, true);
          await moveReferences(client, sample.id, hec.id, hec.name);
          await client.query(`UPDATE universities SET is_active = FALSE, updated_at = NOW() WHERE id = $1`, [sample.id]);
          counts.merged++;
        } else if (u.website) {
          await writeFacts(client, sample.id, u, false);
          counts.verified++;
        } else {
          await client.query(
            `UPDATE universities SET annual_fee_pkr = NULL, merit_cutoff_pct = NULL, hec_rank_tier = NULL,
               verification_status = 'UNVERIFIED', updated_at = NOW() WHERE id = $1`, [sample.id]);
          counts.unverified++;
        }
      } else {
        await writeFacts(client, sample.id, u, false);
        counts.verified++;
      }
    }
    await client.query(`INSERT INTO content_seeds (key) VALUES ($1) ON CONFLICT DO NOTHING`, [SEED_KEY]);
    await client.query('COMMIT');
    return counts;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

/** Start-up hook: applies the dataset once, then is a single cheap lookup. */
export async function ensureVerifiedUniversities(): Promise<void> {
  const seeded = await pool.query(`SELECT 1 FROM content_seeds WHERE key = $1`, [SEED_KEY]).catch(() => null);
  if (seeded?.rowCount) return;
  const result = await applyVerifiedUniversities({ onlyIfNotSeeded: true });
  if (!('skipped' in result)) console.log('[BOOTSTRAP] Verified universities applied:', result);
}
