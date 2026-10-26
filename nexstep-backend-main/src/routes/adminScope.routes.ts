/**
 * Admin scope-gap routes: merit cut-offs, annual data refresh, usage analytics.
 */
import { Router } from 'express';
import { query, queryOne } from './db.js';
import { ensureUsageSchema, loadUsageAnalytics } from '../services/usageAnalytics.js';

export const adminScopeRouter = Router();

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const seasonYear = (raw?: unknown) => {
  const n = Number(raw);
  if (Number.isFinite(n) && n >= 2018 && n <= 2035) return Math.round(n);
  return new Date().getFullYear();
};
const clean = (v: unknown, max = 255) => String(v ?? '').trim().slice(0, max);
const num = (v: unknown) => {
  if (v === undefined || v === null || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};
const yearOrNull = (v: unknown) => {
  const n = num(v);
  return n && n >= 2018 && n <= 2035 ? Math.round(n) : null;
};

function stale(verifiedYear: number | null, season: number, extra = false) {
  return extra || !verifiedYear || verifiedYear < season;
}

adminScopeRouter.use(async (_req, res, next) => {
  try { await ensureUsageSchema(); next(); }
  catch { res.status(503).json({ error: 'Database not ready.' }); }
});

adminScopeRouter.get('/usage-analytics', async (_req, res) => {
  try {
    res.json({ data: await loadUsageAnalytics() });
  } catch (err: any) {
    console.error('[admin usage]', err?.message);
    res.status(500).json({ error: 'Could not load usage analytics.' });
  }
});

adminScopeRouter.get('/refresh', async (req, res) => {
  try {
    const year = seasonYear(req.query.year);
    const today = new Date().toISOString().slice(0, 10);

    const universities = (await query<any>(`
      SELECT id, name, city, province, annual_fee_pkr AS "annualFeePkr",
             merit_cutoff_pct AS "lastMeritCutoffPct",
             verified_year AS "verifiedYear", last_verified_at AS "lastVerifiedAt"
      FROM universities ORDER BY name ASC LIMIT 400
    `)).map((r) => ({ ...r, stale: stale(r.verifiedYear, year) }));

    const scholarships = (await query<any>(`
      SELECT id, name, provider, deadline, amount_pkr AS "amountPkr",
             verified_year AS "verifiedYear", last_verified_at AS "lastVerifiedAt"
      FROM scholarships ORDER BY deadline NULLS LAST, name ASC LIMIT 400
    `)).map((r) => {
      const deadlinePast = r.deadline ? String(r.deadline).slice(0, 10) < today : false;
      return { ...r, deadlinePast, stale: stale(r.verifiedYear, year, deadlinePast) };
    });

    const cutoffs = (await query<any>(`
      SELECT id, university_id AS "universityId", university_name AS "universityName",
             program_name AS "programName", degree_type AS "degreeType",
             entry_test AS "entryTest", academic_year AS "academicYear",
             merit_pct AS "meritPct", fsc_weight AS "fscWeight", test_weight AS "testWeight",
             city, source_url AS "sourceUrl", verified_year AS "verifiedYear",
             last_verified_at AS "lastVerifiedAt"
      FROM merit_cutoffs ORDER BY academic_year DESC, university_name ASC, program_name ASC LIMIT 800
    `)).map((r) => ({
      ...r,
      stale: stale(r.verifiedYear, year) || !String(r.academicYear || '').startsWith(String(year)),
    }));

    const countStale = (rows: { stale: boolean }[]) => rows.filter((r) => r.stale).length;
    res.json({
      data: {
        seasonYear: year,
        universities,
        scholarships,
        cutoffs,
        summary: {
          universities: { total: universities.length, stale: countStale(universities) },
          scholarships: { total: scholarships.length, stale: countStale(scholarships) },
          cutoffs: { total: cutoffs.length, stale: countStale(cutoffs) },
        },
      },
    });
  } catch (err: any) {
    console.error('[admin refresh]', err?.message);
    res.status(500).json({ error: 'Could not load the annual refresh list.' });
  }
});

adminScopeRouter.put('/refresh/universities/:id', async (req, res) => {
  if (!UUID_RE.test(req.params.id)) return res.status(404).json({ error: 'University not found.' });
  const year = yearOrNull(req.body?.verifiedYear) ?? seasonYear(req.body?.seasonYear);
  const row = await queryOne<any>(`
    UPDATE universities SET
      annual_fee_pkr = COALESCE($2, annual_fee_pkr),
      merit_cutoff_pct = COALESCE($3, merit_cutoff_pct),
      verified_year = $4,
      last_verified_at = NOW(),
      updated_at = NOW()
    WHERE id = $1 RETURNING id, name, annual_fee_pkr AS "annualFeePkr",
      merit_cutoff_pct AS "lastMeritCutoffPct", verified_year AS "verifiedYear", last_verified_at AS "lastVerifiedAt"
  `, [req.params.id, num(req.body?.annualFeePkr), num(req.body?.lastMeritCutoffPct), year]);
  if (!row) return res.status(404).json({ error: 'University not found.' });
  res.json({ data: { ...row, stale: stale(row.verifiedYear, year) } });
});

adminScopeRouter.put('/refresh/scholarships/:id', async (req, res) => {
  if (!UUID_RE.test(req.params.id)) return res.status(404).json({ error: 'Scholarship not found.' });
  const year = yearOrNull(req.body?.verifiedYear) ?? seasonYear(req.body?.seasonYear);
  const deadline = req.body?.deadline ? String(req.body.deadline).slice(0, 10) : null;
  const row = await queryOne<any>(`
    UPDATE scholarships SET
      deadline = COALESCE($2, deadline),
      amount_pkr = COALESCE($3, amount_pkr),
      verified_year = $4,
      last_verified_at = NOW(),
      updated_at = NOW()
    WHERE id = $1 RETURNING id, name, deadline, amount_pkr AS "amountPkr",
      verified_year AS "verifiedYear", last_verified_at AS "lastVerifiedAt"
  `, [req.params.id, deadline, num(req.body?.amountPkr), year]);
  if (!row) return res.status(404).json({ error: 'Scholarship not found.' });
  res.json({ data: { ...row, stale: stale(row.verifiedYear, year) } });
});

adminScopeRouter.post('/refresh/verify', async (req, res) => {
  const type = String(req.body?.type || '');
  const year = seasonYear(req.body?.year);
  const ids = Array.isArray(req.body?.ids) ? req.body.ids.filter((id: unknown) => UUID_RE.test(String(id))) : [];
  if (!ids.length) return res.status(400).json({ error: 'Select at least one item.' });
  const table = type === 'universities' ? 'universities' : type === 'scholarships' ? 'scholarships' : type === 'cutoffs' ? 'merit_cutoffs' : '';
  if (!table) return res.status(400).json({ error: 'Choose universities, scholarships or cutoffs.' });
  const updated = await query<any>(
    `UPDATE ${table} SET verified_year = $1, last_verified_at = NOW(), updated_at = NOW()
     WHERE id = ANY($2::uuid[]) RETURNING id`,
    [year, ids],
  );
  res.json({ data: { updated: updated.length, year } });
});

function cutoffToApi(row: any) {
  return {
    id: row.id,
    universityId: row.university_id,
    universityName: row.university_name,
    programName: row.program_name,
    degreeType: row.degree_type,
    entryTest: row.entry_test,
    academicYear: row.academic_year,
    meritPct: row.merit_pct == null ? null : Number(row.merit_pct),
    fscWeight: row.fsc_weight == null ? null : Number(row.fsc_weight),
    testWeight: row.test_weight == null ? null : Number(row.test_weight),
    city: row.city,
    sourceUrl: row.source_url,
    verifiedYear: row.verified_year,
    lastVerifiedAt: row.last_verified_at,
    isSample: row.is_sample === true,
    updatedAt: row.updated_at,
  };
}

adminScopeRouter.get('/cutoffs', async (req, res) => {
  const params: any[] = [];
  let where = 'WHERE 1=1';
  const search = clean(req.query.search).toLowerCase();
  if (search) {
    params.push(`%${search}%`);
    where += ` AND (LOWER(university_name) LIKE $${params.length} OR LOWER(program_name) LIKE $${params.length})`;
  }
  const year = clean(req.query.year);
  if (year) {
    params.push(year);
    where += ` AND academic_year = $${params.length}`;
  }
  const rows = await query<any>(`SELECT * FROM merit_cutoffs ${where} ORDER BY academic_year DESC, university_name ASC LIMIT 500`, params);
  res.json({ data: rows.map(cutoffToApi) });
});

async function resolveUniversityId(universityId: unknown, universityName: string) {
  if (UUID_RE.test(String(universityId || ''))) {
    const found = await queryOne<any>(`SELECT id FROM universities WHERE id = $1`, [universityId]);
    if (found) return found.id;
  }
  if (!universityName) return null;
  const byName = await queryOne<any>(
    `SELECT id FROM universities WHERE LOWER(name) = LOWER($1) OR LOWER(short_name) = LOWER($1) LIMIT 1`,
    [universityName],
  );
  return byName?.id ?? null;
}

function cutoffValues(body: any, partial = false) {
  const universityName = clean(body.universityName);
  const programName = clean(body.programName);
  const academicYear = clean(body.academicYear, 20);
  const meritPct = num(body.meritPct);
  if (!partial) {
    if (!universityName) throw Object.assign(new Error('University name is required.'), { status: 400 });
    if (!programName) throw Object.assign(new Error('Programme name is required.'), { status: 400 });
    if (!academicYear) throw Object.assign(new Error('Academic year is required (e.g. 2026-27).'), { status: 400 });
    if (meritPct == null) throw Object.assign(new Error('Merit cut-off (%) is required.'), { status: 400 });
  }
  return {
    universityName,
    programName,
    academicYear,
    meritPct,
    degreeType: clean(body.degreeType, 50) || 'BS',
    entryTest: clean(body.entryTest, 50) || null,
    fscWeight: num(body.fscWeight) ?? 50,
    testWeight: num(body.testWeight) ?? 50,
    city: clean(body.city, 100) || null,
    sourceUrl: clean(body.sourceUrl, 500) || null,
    verifiedYear: yearOrNull(body.verifiedYear),
  };
}

adminScopeRouter.post('/cutoffs', async (req, res) => {
  try {
    const v = cutoffValues(req.body ?? {});
    const universityId = await resolveUniversityId(req.body?.universityId, v.universityName);
    const row = await queryOne<any>(`
      INSERT INTO merit_cutoffs
        (university_id, university_name, program_name, degree_type, entry_test, academic_year,
         merit_pct, fsc_weight, test_weight, city, source_url, verified_year, last_verified_at, updated_at, verification_status)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,NOW(),NOW(),'VERIFIED')
      RETURNING *
    `, [universityId, v.universityName, v.programName, v.degreeType, v.entryTest, v.academicYear,
      v.meritPct, v.fscWeight, v.testWeight, v.city, v.sourceUrl, v.verifiedYear ?? seasonYear(v.academicYear.slice(0, 4))]);
    res.status(201).json({ data: cutoffToApi(row) });
  } catch (err: any) {
    if (err.status === 400) return res.status(400).json({ error: err.message });
    console.error('[admin cutoffs] create', err?.message);
    res.status(500).json({ error: 'Could not save this cut-off.' });
  }
});

adminScopeRouter.put('/cutoffs/:id', async (req, res) => {
  if (!UUID_RE.test(req.params.id)) return res.status(404).json({ error: 'Cut-off not found.' });
  try {
    const current = await queryOne<any>(`SELECT * FROM merit_cutoffs WHERE id = $1`, [req.params.id]);
    if (!current) return res.status(404).json({ error: 'Cut-off not found.' });
    const v = cutoffValues({
      universityName: req.body?.universityName ?? current.university_name,
      programName: req.body?.programName ?? current.program_name,
      academicYear: req.body?.academicYear ?? current.academic_year,
      meritPct: req.body?.meritPct ?? current.merit_pct,
      degreeType: req.body?.degreeType ?? current.degree_type,
      entryTest: req.body?.entryTest ?? current.entry_test,
      fscWeight: req.body?.fscWeight ?? current.fsc_weight,
      testWeight: req.body?.testWeight ?? current.test_weight,
      city: req.body?.city ?? current.city,
      sourceUrl: req.body?.sourceUrl ?? current.source_url,
      verifiedYear: req.body?.verifiedYear ?? current.verified_year,
    });
    const universityId = await resolveUniversityId(req.body?.universityId ?? current.university_id, v.universityName);
    const row = await queryOne<any>(`
      UPDATE merit_cutoffs SET
        university_id=$2, university_name=$3, program_name=$4, degree_type=$5, entry_test=$6,
        academic_year=$7, merit_pct=$8, fsc_weight=$9, test_weight=$10, city=$11, source_url=$12,
        verified_year=$13, last_verified_at=NOW(), updated_at=NOW()
      WHERE id=$1 RETURNING *
    `, [req.params.id, universityId, v.universityName, v.programName, v.degreeType, v.entryTest,
      v.academicYear, v.meritPct, v.fscWeight, v.testWeight, v.city, v.sourceUrl, v.verifiedYear]);
    res.json({ data: cutoffToApi(row) });
  } catch (err: any) {
    if (err.status === 400) return res.status(400).json({ error: err.message });
    console.error('[admin cutoffs] update', err?.message);
    res.status(500).json({ error: 'Could not save this cut-off.' });
  }
});

adminScopeRouter.delete('/cutoffs/:id', async (req, res) => {
  if (!UUID_RE.test(req.params.id)) return res.status(404).json({ error: 'Cut-off not found.' });
  const rows = await query<any>(`DELETE FROM merit_cutoffs WHERE id = $1 RETURNING id`, [req.params.id]);
  if (!rows.length) return res.status(404).json({ error: 'Cut-off not found.' });
  res.json({ success: true });
});
