/**
 * Merit cut-offs for every kind of institution (university, college, school, polytechnic).
 *
 * One entry = one institution + one programme + one academic year. A unique index on
 * (institution_type, lower(institution name), lower(programme), academic_year) keeps it that
 * way: saving the same programme again updates the entry instead of adding a duplicate.
 * Programme names are written in one spelling (PROGRAM_ALIASES), so "BS AI" and
 * "BS Artificial Intelligence" are the same programme.
 *
 * Aggregate = (matric% × matric weight + inter% × inter weight + test% × test weight) / total weight,
 * using each entry's own weights (college / polytechnic / school admissions are usually 100% on
 * the previous result). An input the formula needs but the student left blank is reported as
 * missing instead of guessed.
 */
import { pool } from '../routes/db.js';
import { ensureUsageSchema } from './usageAnalytics.js';
import { STAGE_LISTS, universityOptions } from '../data/institutions.js';

export const INSTITUTION_TYPES = ['university', 'college', 'school', 'polytechnic'] as const;
export type InstitutionType = typeof INSTITUTION_TYPES[number];
export const institutionType = (v: unknown): InstitutionType =>
  (INSTITUTION_TYPES as readonly string[]).includes(String(v || '').toLowerCase()) ? String(v).toLowerCase() as InstitutionType : 'university';

/** Other spellings → the one name used everywhere (keys are lower-case). */
const PROGRAM_ALIASES: Record<string, string> = {
  'bs ai': 'BS Artificial Intelligence',
  'bs cybersecurity': 'BS Cyber Security',
  'bs cs': 'BS Computer Science',
  'bscs': 'BS Computer Science',
  'bs se': 'BS Software Engineering',
  'be civil': 'BE Civil Engineering',
  'be electrical': 'BE Electrical Engineering',
  'be mechanical': 'BE Mechanical Engineering',
  'be chemical': 'BE Chemical Engineering',
  'bs electrical': 'BS Electrical Engineering',
  'bsc agriculture': 'BSc (Hons) Agriculture',
  'bs pharmacy (pharm-d)': 'Pharm-D',
  'pharmd': 'Pharm-D',
  'doctor of physical therapy': 'Doctor of Physical Therapy (DPT)',
  'dpt': 'Doctor of Physical Therapy (DPT)',
  'bs law (llb)': 'LLB (5 years)',
  'llb': 'LLB (5 years)',
  'fsc pre medical': 'FSc Pre-Medical',
  'fsc premedical': 'FSc Pre-Medical',
  'pre-medical': 'FSc Pre-Medical',
  'fsc pre engineering': 'FSc Pre-Engineering',
  'pre-engineering': 'FSc Pre-Engineering',
  'icom': 'I.Com',
  'i.com.': 'I.Com',
};

const tidy = (v: unknown, max = 255) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);

export function canonicalProgram(name: unknown): string {
  const n = tidy(name);
  return PROGRAM_ALIASES[n.toLowerCase()] || n;
}

/** Programmes offered at each kind of institution when the institution has no list of its own. */
export const STANDARD_PROGRAMS: Record<Exclude<InstitutionType, 'university'>, string[]> = {
  college: ['FSc Pre-Medical', 'FSc Pre-Engineering', 'ICS (Physics)', 'ICS (Statistics)', 'I.Com', 'FA (Humanities)', 'FA (IT)', 'General Science', 'A Levels'],
  school: ['Matric Science (Biology)', 'Matric Science (Computer Science)', 'Matric Arts (Humanities)', 'O Levels', 'Class 9 Admission', 'Class 6 Admission'],
  polytechnic: ['DAE Civil Technology', 'DAE Electrical Technology', 'DAE Mechanical Technology', 'DAE Electronics Technology',
    'DAE Computer Information Technology', 'DAE Chemical Technology', 'DAE Auto & Diesel Technology', 'DAE Architecture Technology',
    'DAE Biomedical Technology', 'DAE Telecommunication Technology'],
};

export type Weights = { matric: number; inter: number; test: number };

/** Usual formula when an entry has none saved. Admin can change it per programme. */
export function defaultWeights(type: InstitutionType, entryTest?: string | null): Weights {
  if (type !== 'university') return { matric: 100, inter: 0, test: 0 };
  const t = String(entryTest || '').toUpperCase();
  if (t.includes('MDCAT')) return { matric: 10, inter: 40, test: 50 };
  if (t.includes('ECAT')) return { matric: 17, inter: 50, test: 33 };
  return { matric: 0, inter: 50, test: 50 };
}

export function rowWeights(row: any): Weights {
  const type = institutionType(row.institution_type);
  const fw = row.fsc_weight == null ? null : Number(row.fsc_weight);
  const tw = row.test_weight == null ? null : Number(row.test_weight);
  const mw = row.matric_weight == null ? null : Number(row.matric_weight);
  if (fw == null && tw == null && mw == null) return defaultWeights(type, row.entry_test);
  const inter = fw ?? 0;
  const test = tw ?? 0;
  return { matric: mw ?? Math.max(0, 100 - inter - test), inter, test };
}

export type Marks = { matricPct?: number | null; fscPct?: number | null; testPct?: number | null };
const INPUT_LABEL = { matric: 'Matric / previous class %', inter: 'FSc / Inter %', test: 'Entry test %' } as const;

/** Aggregate for one entry, or the inputs still needed. */
export function aggregateFor(row: any, marks: Marks): { aggregate: number | null; weights: Weights; missing: string[] } {
  const weights = rowWeights(row);
  const value = { matric: marks.matricPct, inter: marks.fscPct, test: marks.testPct };
  const missing: string[] = [];
  let sum = 0; let total = 0;
  for (const k of ['matric', 'inter', 'test'] as const) {
    const w = weights[k];
    if (!w) continue;
    const v = value[k];
    if (v == null || !Number.isFinite(v)) { missing.push(INPUT_LABEL[k]); continue; }
    sum += v * w; total += w;
  }
  if (missing.length || !total) return { aggregate: null, weights, missing };
  return { aggregate: Math.round((sum / total) * 100) / 100, weights, missing };
}

export function chanceFor(gap: number) {
  return gap >= 2 ? 'LIKELY' : gap >= 0 ? 'BORDERLINE' : gap >= -5 ? 'UNLIKELY' : 'VERY_UNLIKELY';
}

/** Institution names an admin can pick for a type. */
export async function institutionChoices(type: InstitutionType) {
  if (type === 'university') {
    const { rows } = await pool.query(`SELECT name, city, type FROM universities ORDER BY name ASC`);
    return universityOptions(rows.map((u: any) => ({ name: u.name, hint: [u.city, u.type].filter(Boolean).join(' · ') })));
  }
  return STAGE_LISTS[type];
}

/**
 * Resolves what the admin typed to the stored institution: a university from the table (so
 * "NUST" and its full name are one institution), or a listed college / school / polytechnic.
 */
export async function resolveInstitution(type: InstitutionType, rawName: unknown, universityId?: unknown) {
  const name = tidy(rawName);
  if (type === 'university') {
    const byId = /^[0-9a-f-]{36}$/i.test(String(universityId || ''))
      ? (await pool.query(`SELECT id, name, city FROM universities WHERE id = $1`, [universityId])).rows[0] : null;
    const found = byId || (name ? (await pool.query(
      `SELECT id, name, city FROM universities WHERE LOWER(name) = LOWER($1) OR LOWER(short_name) = LOWER($1) LIMIT 1`, [name])).rows[0] : null);
    if (found) return { name: found.name as string, universityId: found.id as string, city: (found.city as string) || null };
  }
  const listed = (await institutionChoices(type)).find((o) => o.name.toLowerCase() === name.toLowerCase());
  return { name: listed?.name || name, universityId: null as string | null, city: null as string | null };
}

/** Programmes the institution offers: its own list (universities), the usual list for its type, and any it already has merit for. */
export async function programsOffered(type: InstitutionType, institution: string, universityId: string | null) {
  const names: string[] = [];
  if (type === 'university' && universityId) {
    const { rows } = await pool.query(`SELECT programs FROM universities WHERE id = $1`, [universityId]);
    const p = rows[0]?.programs;
    const list = Array.isArray(p) ? p : typeof p === 'string' ? (() => { try { return JSON.parse(p); } catch { return p.split(','); } })() : [];
    names.push(...list.map(String));
  } else if (type !== 'university') {
    names.push(...STANDARD_PROGRAMS[type]);
  }
  const { rows } = await pool.query(
    `SELECT DISTINCT program_name FROM merit_cutoffs WHERE institution_type = $1 AND LOWER(university_name) = LOWER($2)`, [type, institution]);
  names.push(...rows.map((r: any) => r.program_name));
  const seen = new Map<string, string>();
  for (const n of names.map(canonicalProgram).filter(Boolean)) if (!seen.has(n.toLowerCase())) seen.set(n.toLowerCase(), n);
  return [...seen.values()].sort((a, b) => a.localeCompare(b));
}

let ready: Promise<void> | null = null;

/** Adds the new columns, merges spellings, removes duplicates and adds the unique key. Safe to run again. */
export function ensureMeritSchema() {
  if (!ready) {
    ready = (async () => {
      await ensureUsageSchema();
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        await client.query(`SELECT pg_advisory_xact_lock(74120931)`);
        await client.query(`
          ALTER TABLE merit_cutoffs ADD COLUMN IF NOT EXISTS institution_type VARCHAR(20) NOT NULL DEFAULT 'university';
          ALTER TABLE merit_cutoffs ADD COLUMN IF NOT EXISTS matric_weight NUMERIC(5,2);
          ALTER TABLE merit_cutoffs ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();
          ALTER TABLE merit_cutoffs ADD COLUMN IF NOT EXISTS is_sample BOOLEAN NOT NULL DEFAULT FALSE;
          ALTER TABLE merit_cutoffs ALTER COLUMN university_id DROP NOT NULL;
        `);
        // Weights of 100 (e.g. college admission on Matric only) need NUMERIC(5,2).
        await client.query(`
          DO $$ BEGIN
            IF (SELECT numeric_precision FROM information_schema.columns WHERE table_name = 'merit_cutoffs' AND column_name = 'fsc_weight') < 5 THEN
              ALTER TABLE merit_cutoffs ALTER COLUMN fsc_weight TYPE NUMERIC(5,2), ALTER COLUMN test_weight TYPE NUMERIC(5,2);
            END IF;
          END $$;`);
        const hasKey = (await client.query(`SELECT 1 FROM pg_indexes WHERE indexname = 'uq_merit_cutoffs_entry'`)).rowCount;
        if (!hasKey) {
          await client.query(`
            UPDATE merit_cutoffs SET
              university_name = regexp_replace(btrim(university_name), '\\s+', ' ', 'g'),
              program_name    = regexp_replace(btrim(program_name), '\\s+', ' ', 'g')
            WHERE university_name <> regexp_replace(btrim(university_name), '\\s+', ' ', 'g')
               OR program_name    <> regexp_replace(btrim(program_name), '\\s+', ' ', 'g')`);
          const aliases = Object.entries(PROGRAM_ALIASES);
          await client.query(
            `UPDATE merit_cutoffs m SET program_name = a.canon
             FROM unnest($1::text[], $2::text[]) AS a(alias, canon)
             WHERE LOWER(m.program_name) = a.alias`,
            [aliases.map(([k]) => k), aliases.map(([, v]) => v)]);
          // Keep one entry per institution + programme + year: real data over samples, then the most recently verified/edited.
          await client.query(`
            DELETE FROM merit_cutoffs m USING (
              SELECT id, ROW_NUMBER() OVER (
                PARTITION BY institution_type, LOWER(university_name), LOWER(program_name), academic_year
                ORDER BY is_sample ASC, verified_year DESC NULLS LAST, COALESCE(updated_at, created_at) DESC, created_at DESC, id
              ) AS rn FROM merit_cutoffs
            ) d WHERE m.id = d.id AND d.rn > 1`);
          await client.query(`
            CREATE UNIQUE INDEX IF NOT EXISTS uq_merit_cutoffs_entry
              ON merit_cutoffs (institution_type, LOWER(university_name), LOWER(program_name), academic_year)`);
          await client.query(`CREATE INDEX IF NOT EXISTS idx_merit_cutoffs_type ON merit_cutoffs (institution_type)`);
        }
        await client.query('COMMIT');
      } catch (err) {
        await client.query('ROLLBACK').catch(() => {});
        throw err;
      } finally {
        client.release();
      }
    })().catch((err) => { ready = null; throw err; });
  }
  return ready;
}

/** The conflict target matching uq_merit_cutoffs_entry. */
export const MERIT_KEY = `(institution_type, (LOWER(university_name)), (LOWER(program_name)), academic_year)`;
