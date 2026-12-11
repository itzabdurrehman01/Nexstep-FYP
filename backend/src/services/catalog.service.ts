/**
 * The catalogue lives in the database, never in code.
 *
 * NexStep used to read careers, TEVTA / free IT courses and study-abroad pathways straight from files
 * in src/data. Those files are now only a one-time starting point: on first run they are imported into
 * the database (careers, courses, pathways), each row marked EDITORIAL with its official link, and from
 * then on every page reads the database, where admins edit it and the scrapers refresh it
 * (DigiSkills courses, NJP jobs, HEC universities and scholarships…).
 */
import { pool, query } from '../routes/db.js';
import { CAREERS_DATA } from '../data/careersData.js';
import { CAREER_EMPLOYABILITY } from '../data/careerEmployability.js';
import { TEVTA_COURSES, FREE_IT_COURSES } from '../data/tevtaAndItData.js';
import { TRANSNATIONAL_PATHWAYS } from '../data/transnationalData.js';
import DEGREES_SEED from '../data/degreesSeed.json';
import { ensureEducationSchema } from '../routes/education.routes.js';

const list = (v: unknown) => (Array.isArray(v) ? v.map(String) : String(v ?? '').split(/\s*[\/,]\s*/).filter(Boolean));

let ready: Promise<void> | null = null;
export function ensureCatalog(): Promise<void> {
  if (!ready) {
    ready = (async () => {
      await ensureEducationSchema();
      await pool.query(`
        ALTER TABLE careers ADD COLUMN IF NOT EXISTS slug VARCHAR(80);
        ALTER TABLE careers ADD COLUMN IF NOT EXISTS details JSONB NOT NULL DEFAULT '{}';
        ALTER TABLE careers ADD COLUMN IF NOT EXISTS streams JSONB NOT NULL DEFAULT '[]';
        ALTER TABLE careers ADD COLUMN IF NOT EXISTS degrees JSONB NOT NULL DEFAULT '[]';
        ALTER TABLE careers ADD COLUMN IF NOT EXISTS category VARCHAR(80);
        ALTER TABLE courses ADD COLUMN IF NOT EXISTS track VARCHAR(20);
        ALTER TABLE courses ADD COLUMN IF NOT EXISTS details JSONB NOT NULL DEFAULT '{}';
        CREATE TABLE IF NOT EXISTS pathways (
          id VARCHAR(60) PRIMARY KEY,
          qualification TEXT NOT NULL,
          official_url VARCHAR(500),
          details JSONB NOT NULL DEFAULT '{}',
          verification_status VARCHAR(30) NOT NULL DEFAULT 'EDITORIAL',
          last_verified_at TIMESTAMPTZ,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE TABLE IF NOT EXISTS degrees (
          id VARCHAR(60) PRIMARY KEY,
          name TEXT NOT NULL,
          field VARCHAR(80) NOT NULL,
          career_slug VARCHAR(80),
          details JSONB NOT NULL DEFAULT '{}',
          fit JSONB NOT NULL DEFAULT '{}',
          is_active BOOLEAN NOT NULL DEFAULT TRUE,
          verification_status VARCHAR(30) NOT NULL DEFAULT 'EDITORIAL',
          last_verified_at TIMESTAMPTZ,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE TABLE IF NOT EXISTS content_seeds (key VARCHAR(80) PRIMARY KEY, seeded_at TIMESTAMPTZ NOT NULL DEFAULT NOW());
      `);
      await importOnce('catalog-careers-v1', importCareers);
      await importOnce('catalog-courses-v1', importCourses);
      await importOnce('catalog-pathways-v1', importPathways);
      await importOnce('catalog-degrees-v1', importDegrees);
    })().catch((e) => { ready = null; throw e; });
  }
  return ready;
}

async function importOnce(key: string, fn: () => Promise<void>) {
  const done = await query(`SELECT 1 FROM content_seeds WHERE key = $1`, [key]);
  if (done.length) return;
  await fn();
  await query(`INSERT INTO content_seeds (key) VALUES ($1) ON CONFLICT DO NOTHING`, [key]);
}

/** Career profiles: merged into existing rows by title (keeping admin edits), with the detailed profile in `details`. */
async function importCareers() {
  for (const c of CAREERS_DATA as any[]) {
    const details = { ...c, ...(CAREER_EMPLOYABILITY[c.id] ? { employability: CAREER_EMPLOYABILITY[c.id] } : {}) };
    const existing = await query<any>(`SELECT id FROM careers WHERE LOWER(title) = LOWER($1) LIMIT 1`, [c.title]);
    if (existing.length) {
      await query(`UPDATE careers SET slug = COALESCE(slug, $2), details = $3::jsonb || details WHERE id = $1`, [existing[0].id, c.id, JSON.stringify(details)]);
    } else {
      await query(
        `INSERT INTO careers (title, slug, riasec_code, description, avg_salary_pkr, demand_level, required_skills, category, streams, details, verification_status)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'EDITORIAL')`,
        [c.title, c.id, String(c.riasecCode || c.riasecMatch || 'I').toUpperCase().replace(/[^RIASEC]/g, '').slice(0, 3) || 'I', c.description || '',
          Number(c.avgSalaryPkrMonth || c.avgSalaryPkr) || null, c.demandLevel || null, JSON.stringify(list(c.requiredSkills)), c.category || null,
          JSON.stringify([]), JSON.stringify(details)]);
    }
  }
}

/** TEVTA trade courses and free IT courses: into `courses`, tagged by track, with their official links. */
async function importCourses() {
  const rows = [
    ...(TEVTA_COURSES as any[]).map((c) => ({ track: 'tevta', title: c.title, provider: c.institute || c.certificationBody || 'TEVTA', url: c.officialUrl, description: c.description, duration: c.durationMonths ? `${c.durationMonths} months` : null, details: c })),
    ...(FREE_IT_COURSES as any[]).map((c) => ({ track: 'free-it', title: c.title, provider: c.provider || 'Online', url: c.url, description: c.description, duration: c.durationHrs ? `${c.durationHrs} hours` : null, details: c })),
  ];
  for (const r of rows) {
    await query(
      `INSERT INTO courses (title, provider, description, duration, format, price_pkr, enrollment_url, track, details, verification_status)
       VALUES ($1,$2,$3,$4,$5,0,$6,$7,$8,'EDITORIAL')
       ON CONFLICT (title) DO UPDATE SET track = COALESCE(courses.track, EXCLUDED.track), details = EXCLUDED.details || courses.details`,
      [r.title, r.provider, r.description || null, r.duration, r.track === 'tevta' ? 'On campus' : 'Online', r.url || null, r.track, JSON.stringify(r.details)]);
  }
}

async function importPathways() {
  for (const p of TRANSNATIONAL_PATHWAYS as any[]) {
    await query(
      `INSERT INTO pathways (id, qualification, official_url, details) VALUES ($1,$2,$3,$4) ON CONFLICT (id) DO NOTHING`,
      [p.id, p.qualification, p.officialUrl || null, JSON.stringify(p)]);
  }
}

/** Bachelor degrees offered in Pakistan (Degree to Career page), with how each one fits a student. */
async function importDegrees() {
  for (const d of DEGREES_SEED as any[]) {
    const { fit, ...details } = d;
    await query(
      `INSERT INTO degrees (id, name, field, career_slug, details, fit) VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT (id) DO NOTHING`,
      [d.id, d.name, d.field, d.careerId || null, JSON.stringify(details), JSON.stringify(fit || {})]);
  }
}

// ── Reads (what the API serves) ───────────────────────────────────────────────
const active = `COALESCE(is_active, TRUE) AND COALESCE(fraud_verdict, 'clean') <> 'fake'`;

/** Careers with their detailed profile fields flattened in (the shape the website and app already use). */
export async function catalogCareers() {
  await ensureCatalog();
  const rows = await query<any>(`SELECT * FROM careers ORDER BY title ASC LIMIT 500`);
  return rows.map((r) => {
    const d = r.details || {};
    const emp = d.employability || {};
    return {
      ...d,
      hiringSectors: d.hiringSectors || emp.hiringSectors || [r.category || d.category || 'General industry'],
      postgraduatePaths: d.postgraduatePaths || emp.postgraduatePaths || [],
      salaryBands: d.salaryBands || emp.salaryBands || {
        entryPkrMonth: Number(d.avgSalaryPkrMonth) || Number(r.avg_salary_pkr) || 0,
        midPkrMonth: Number(d.avgMidSalaryPkr) || Number(d.avgSalaryPkrMonth) || 0,
        seniorPkrMonth: Number(d.avgSalaryPkrSenior) || Number(d.avgLeadSalaryPkr) || 0,
      },
      id: d.id || r.slug || r.id,
      dbId: r.id,
      title: r.title,
      description: r.description || d.description || '',
      category: r.category || d.category || 'Other',
      riasecCode: r.riasec_code || d.riasecCode,
      requiredSkills: Array.isArray(r.required_skills) && r.required_skills.length ? r.required_skills : list(d.requiredSkills),
      demandLevel: r.demand_level || d.demandLevel || null,
      avgSalaryPkr: Number(r.avg_salary_pkr) || Number(d.avgSalaryPkr) || null,
      avgSalaryPkrMonth: Number(d.avgSalaryPkrMonth) || Number(r.avg_salary_pkr) || null,
      streams: Array.isArray(r.streams) ? r.streams : [],
      streamRequired: d.streamRequired || (Array.isArray(r.streams) && r.streams.length ? r.streams.join(' / ') : 'Any stream'),
      degrees: Array.isArray(r.degrees) ? r.degrees : [],
      pathway: r.pathway || d.pathway || '',
      verificationStatus: r.verification_status,
      lastVerifiedAt: r.last_verified_at,
    };
  });
}

export async function catalogCourses(track: 'tevta' | 'free-it') {
  await ensureCatalog();
  const rows = await query<any>(`SELECT * FROM courses WHERE track = $1 AND ${active} ORDER BY title ASC`, [track]);
  return rows.map((r) => ({ ...(r.details || {}), id: r.details?.id || r.id, title: r.title, description: r.description || r.details?.description || '', officialUrl: r.enrollment_url, url: r.enrollment_url, provider: r.provider, verificationStatus: r.verification_status, lastVerifiedAt: r.last_verified_at, sourcePageUrl: r.source_url, retrievedAt: r.source_slug ? r.retrieved_at : null }));
}

export async function catalogPathways() {
  await ensureCatalog();
  const rows = await query<any>(`SELECT * FROM pathways ORDER BY id ASC`);
  return rows.map((r) => ({ ...(r.details || {}), id: r.id, qualification: r.qualification, officialUrl: r.official_url, verificationStatus: r.verification_status }));
}

/** Degrees with their fit, in the database's current state (admins can edit, add or retire them). */
export async function catalogDegrees() {
  await ensureCatalog();
  const rows = await query<any>(`SELECT * FROM degrees WHERE is_active ORDER BY field ASC, name ASC`);
  return rows.map((r) => ({ ...(r.details || {}), id: r.id, name: r.name, field: r.field, careerId: r.career_slug, fit: r.fit || {}, verificationStatus: r.verification_status, lastVerifiedAt: r.last_verified_at }));
}
