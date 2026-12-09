/**
 * Admin scope-gap routes: merit cut-offs, annual data refresh, usage analytics.
 */
import { Router } from 'express';
import { pool, query, queryOne } from './db.js';
import { loadUsageAnalytics } from '../services/usageAnalytics.js';
import {
  MERIT_KEY, canonicalProgram, defaultWeights, ensureMeritSchema, institutionChoices, institutionType,
  programsOffered, resolveInstitution, rowWeights, type InstitutionType,
} from '../services/merit.service.js';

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
  try { await ensureMeritSchema(); next(); }
  catch (err: any) { console.error('[admin scope] schema', err?.message); res.status(503).json({ error: 'Database not ready.' }); }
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
             institution_type AS "institutionType", merit_pct AS "meritPct",
             matric_weight AS "matricWeight", fsc_weight AS "fscWeight", test_weight AS "testWeight",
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


// ════════════════════════════════════════════════════════════
// MERIT CUT-OFFS — one entry per institution + programme + year
// ════════════════════════════════════════════════════════════

function cutoffToApi(row: any) {
  const w = rowWeights(row);
  return {
    id: row.id,
    institutionType: institutionType(row.institution_type),
    universityId: row.university_id,
    universityName: row.university_name,
    institutionName: row.university_name,
    programName: row.program_name,
    degreeType: row.degree_type,
    entryTest: row.entry_test,
    academicYear: row.academic_year,
    meritPct: row.merit_pct == null ? null : Number(row.merit_pct),
    matricWeight: w.matric,
    fscWeight: w.inter,
    testWeight: w.test,
    city: row.city,
    sourceUrl: row.source_url,
    verifiedYear: row.verified_year,
    lastVerifiedAt: row.last_verified_at,
    isSample: row.is_sample === true,
    updatedAt: row.updated_at,
  };
}

const ACADEMIC_YEAR_RE = /^(20\d{2})-(\d{2})$/;
function academicYear(v: unknown) {
  const y = clean(v, 20);
  const m = ACADEMIC_YEAR_RE.exec(y);
  if (!m || (Number(m[1]) + 1) % 100 !== Number(m[2])) throw badRequest('Academic year must look like 2026-27.');
  return y;
}
const badRequest = (message: string) => Object.assign(new Error(message), { status: 400 });
function pct(v: unknown, label: string, required = false) {
  const n = num(v);
  if (n == null) { if (required) throw badRequest(`${label} is required.`); return null; }
  if (n < 0 || n > 100) throw badRequest(`${label} must be between 0 and 100.`);
  return Math.round(n * 100) / 100;
}

/** Validated weights; blanks take the usual formula for the institution type and entry test. */
function weightsFrom(body: any, type: InstitutionType, entryTest: string | null, label: string) {
  const given = [body.matricWeight, body.fscWeight, body.testWeight].some((v) => num(v) != null);
  const d = defaultWeights(type, entryTest);
  const w = given
    ? { matric: pct(body.matricWeight, 'Matric weight') ?? 0, inter: pct(body.fscWeight, 'Inter weight') ?? 0, test: pct(body.testWeight, 'Test weight') ?? 0 }
    : d;
  const total = w.matric + w.inter + w.test;
  if (Math.abs(total - 100) > 0.5) throw badRequest(`${label}: weights add up to ${total}%, they must add up to 100%.`);
  return w;
}

export async function cutoffValues(body: any) {
  const type = institutionType(body.institutionType);
  const programName = canonicalProgram(body.programName);
  if (!clean(body.institutionName ?? body.universityName)) throw badRequest('Institution name is required.');
  if (!programName) throw badRequest('Programme name is required.');
  const inst = await resolveInstitution(type, body.institutionName ?? body.universityName, body.universityId);
  const year = academicYear(body.academicYear);
  const entryTest = clean(body.entryTest, 50) || null;
  const w = weightsFrom(body, type, entryTest, programName);
  return {
    type, programName, academicYear: year, entryTest,
    institutionName: inst.name, universityId: inst.universityId,
    meritPct: pct(body.meritPct, 'Merit cut-off (%)', true)!,
    degreeType: clean(body.degreeType, 50) || programName.split(/[\s(]/)[0].slice(0, 50) || 'BS',
    weights: w,
    city: clean(body.city, 100) || inst.city || null,
    sourceUrl: clean(body.sourceUrl, 500) || null,
    verifiedYear: yearOrNull(body.verifiedYear) ?? Number(year.slice(0, 4)),
  };
}

type CutoffValues = Awaited<ReturnType<typeof cutoffValues>>;

/**
 * A university's headline merit follows its degrees: the highest of each degree's latest merit.
 * Called after any merit change so the directory and the per-degree list never disagree.
 */
export async function syncUniversityMerit(universityId: string | null | undefined, db: { query: (s: string, p?: any[]) => Promise<any> } = pool) {
  if (!universityId) return;
  await db.query(`
    UPDATE universities SET merit_cutoff_pct = sub.top, updated_at = NOW()
    FROM (
      SELECT MAX(merit_pct) AS top FROM (
        SELECT DISTINCT ON (LOWER(program_name)) merit_pct FROM merit_cutoffs
        WHERE institution_type = 'university' AND university_id = $1
        ORDER BY LOWER(program_name), academic_year DESC
      ) latest
    ) sub
    WHERE universities.id = $1 AND sub.top IS NOT NULL`, [universityId]);
}

/** Insert, or update the existing entry for the same institution + programme + year. */
export async function upsertCutoff(v: CutoffValues, db: { query: (s: string, p?: any[]) => Promise<any> } = pool) {
  const { rows } = await db.query(`
    INSERT INTO merit_cutoffs
      (institution_type, university_id, university_name, program_name, degree_type, entry_test, academic_year,
       merit_pct, matric_weight, fsc_weight, test_weight, city, source_url, verified_year, last_verified_at, updated_at,
       verification_status, is_sample)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,NOW(),NOW(),'VERIFIED',FALSE)
    ON CONFLICT ${MERIT_KEY} DO UPDATE SET
      university_id = EXCLUDED.university_id, university_name = EXCLUDED.university_name,
      program_name = EXCLUDED.program_name, degree_type = EXCLUDED.degree_type, entry_test = EXCLUDED.entry_test,
      merit_pct = EXCLUDED.merit_pct, matric_weight = EXCLUDED.matric_weight, fsc_weight = EXCLUDED.fsc_weight,
      test_weight = EXCLUDED.test_weight, city = COALESCE(EXCLUDED.city, merit_cutoffs.city),
      source_url = COALESCE(EXCLUDED.source_url, merit_cutoffs.source_url), verified_year = EXCLUDED.verified_year,
      last_verified_at = NOW(), updated_at = NOW(), verification_status = 'VERIFIED', is_sample = FALSE
    RETURNING *, (xmax = 0) AS inserted
  `, [v.type, v.universityId, v.institutionName, v.programName, v.degreeType, v.entryTest, v.academicYear,
    v.meritPct, v.weights.matric, v.weights.inter, v.weights.test, v.city, v.sourceUrl, v.verifiedYear]);
  return rows[0];
}

function sendError(res: any, err: any, what: string) {
  if (err?.status === 400) return res.status(400).json({ error: err.message });
  if (err?.code === '23505') return res.status(409).json({ error: 'This institution already has merit for that programme and year. Edit that entry instead.' });
  console.error(`[admin merit] ${what}`, err?.message);
  return res.status(500).json({ error: 'Could not save the merit.' });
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
  if (year) { params.push(year); where += ` AND academic_year = $${params.length}`; }
  if (req.query.type) { params.push(institutionType(req.query.type)); where += ` AND institution_type = $${params.length}`; }
  const rows = await query<any>(
    `SELECT * FROM merit_cutoffs ${where} ORDER BY academic_year DESC, university_name ASC, program_name ASC LIMIT 500`, params);
  res.json({ data: rows.map(cutoffToApi) });
});

adminScopeRouter.post('/cutoffs', async (req, res) => {
  try {
    const v = await cutoffValues(req.body ?? {});
    const row = await upsertCutoff(v);
    if (v.type === 'university') await syncUniversityMerit(v.universityId);
    res.status(row.inserted ? 201 : 200).json({ data: cutoffToApi(row), updatedExisting: !row.inserted });
  } catch (err: any) { sendError(res, err, 'create'); }
});

adminScopeRouter.put('/cutoffs/:id', async (req, res) => {
  if (!UUID_RE.test(req.params.id)) return res.status(404).json({ error: 'Cut-off not found.' });
  try {
    const current = await queryOne<any>(`SELECT * FROM merit_cutoffs WHERE id = $1`, [req.params.id]);
    if (!current) return res.status(404).json({ error: 'Cut-off not found.' });
    const b = req.body ?? {};
    const keep = (k: string, col: any) => (b[k] === undefined ? col : b[k]);
    const v = await cutoffValues({
      institutionType: keep('institutionType', current.institution_type),
      institutionName: b.institutionName ?? b.universityName ?? current.university_name,
      universityId: keep('universityId', current.university_id),
      programName: keep('programName', current.program_name),
      academicYear: keep('academicYear', current.academic_year),
      meritPct: keep('meritPct', current.merit_pct),
      degreeType: keep('degreeType', current.degree_type),
      entryTest: keep('entryTest', current.entry_test),
      matricWeight: keep('matricWeight', current.matric_weight),
      fscWeight: keep('fscWeight', current.fsc_weight),
      testWeight: keep('testWeight', current.test_weight),
      city: keep('city', current.city),
      sourceUrl: keep('sourceUrl', current.source_url),
      verifiedYear: keep('verifiedYear', current.verified_year),
    });
    const row = await queryOne<any>(`
      UPDATE merit_cutoffs SET
        institution_type=$2, university_id=$3, university_name=$4, program_name=$5, degree_type=$6, entry_test=$7,
        academic_year=$8, merit_pct=$9, matric_weight=$10, fsc_weight=$11, test_weight=$12, city=$13, source_url=$14,
        verified_year=$15, last_verified_at=NOW(), updated_at=NOW(), verification_status='VERIFIED', is_sample=FALSE
      WHERE id=$1 RETURNING *
    `, [req.params.id, v.type, v.universityId, v.institutionName, v.programName, v.degreeType, v.entryTest,
      v.academicYear, v.meritPct, v.weights.matric, v.weights.inter, v.weights.test, v.city, v.sourceUrl, v.verifiedYear]);
    if (current.institution_type === 'university') await syncUniversityMerit(current.university_id);
    if (v.type === 'university' && v.universityId !== current.university_id) await syncUniversityMerit(v.universityId);
    res.json({ data: cutoffToApi(row) });
  } catch (err: any) { sendError(res, err, 'update'); }
});

adminScopeRouter.delete('/cutoffs/:id', async (req, res) => {
  if (!UUID_RE.test(req.params.id)) return res.status(404).json({ error: 'Cut-off not found.' });
  const rows = await query<any>(`DELETE FROM merit_cutoffs WHERE id = $1 RETURNING id, university_id, institution_type`, [req.params.id]);
  if (!rows.length) return res.status(404).json({ error: 'Cut-off not found.' });
  if (rows[0].institution_type === 'university') await syncUniversityMerit(rows[0].university_id);
  res.json({ success: true });
});

/** Institutions of a type for the merit editor, with how many merit entries each has. */
adminScopeRouter.get('/merit/institutions', async (req, res) => {
  try {
    const type = institutionType(req.query.type);
    const search = clean(req.query.search).toLowerCase();
    const counts = new Map<string, number>((await query<any>(
      `SELECT LOWER(university_name) AS k, COUNT(*)::int AS n FROM merit_cutoffs WHERE institution_type = $1 GROUP BY 1`, [type]))
      .map((r) => [r.k, r.n]));
    const listed = await institutionChoices(type);
    const names = new Map(listed.map((o) => [o.name.toLowerCase(), o]));
    // Institutions typed by an admin earlier that are not in the list.
    for (const r of await query<any>(`SELECT DISTINCT university_name AS name FROM merit_cutoffs WHERE institution_type = $1`, [type])) {
      if (!names.has(r.name.toLowerCase())) names.set(r.name.toLowerCase(), { name: r.name });
    }
    const all = [...names.values()]
      .filter((o) => !search || o.name.toLowerCase().includes(search) || (o.hint || '').toLowerCase().includes(search))
      .map((o) => ({ ...o, entries: counts.get(o.name.toLowerCase()) || 0 }))
      .sort((a, b) => (b.entries > 0 ? 1 : 0) - (a.entries > 0 ? 1 : 0) || a.name.localeCompare(b.name));
    res.json({ data: all.slice(0, 60), total: all.length });
  } catch (err: any) {
    console.error('[admin merit] institutions', err?.message);
    res.status(500).json({ error: 'Could not load institutions.' });
  }
});

/** Every programme the institution offers, with its merit for the chosen year and the year before. */
async function programSheet(type: InstitutionType, rawName: unknown, year: string) {
  const inst = await resolveInstitution(type, rawName);
  const rows = await query<any>(
    `SELECT * FROM merit_cutoffs WHERE institution_type = $1 AND LOWER(university_name) = LOWER($2) ORDER BY academic_year DESC`,
    [type, inst.name]);
  const programs = await programsOffered(type, inst.name, inst.universityId);
  const sheet = programs.map((programName) => {
    const mine = rows.filter((r) => r.program_name.toLowerCase() === programName.toLowerCase());
    const current = mine.find((r) => r.academic_year === year);
    const previous = mine.find((r) => r.academic_year < year);
    const base = current || previous || mine[0];
    const w = base ? rowWeights(base) : defaultWeights(type, null);
    return {
      programName,
      id: current?.id ?? null,
      meritPct: current ? Number(current.merit_pct) : null,
      entryTest: base?.entry_test ?? null,
      matricWeight: w.matric, fscWeight: w.inter, testWeight: w.test,
      isSample: current?.is_sample === true,
      sourceUrl: current?.source_url ?? null,
      previous: previous ? { academicYear: previous.academic_year, meritPct: Number(previous.merit_pct) } : null,
    };
  });
  const years = [...new Set(rows.map((r) => r.academic_year))].sort().reverse();
  return { institution: { ...inst, type }, academicYear: year, years, programs: sheet };
}

adminScopeRouter.get('/merit/programs', async (req, res) => {
  try {
    const type = institutionType(req.query.type);
    if (!clean(req.query.institution)) return res.status(400).json({ error: 'Choose an institution.' });
    res.json({ data: await programSheet(type, req.query.institution, academicYear(req.query.year)) });
  } catch (err: any) { sendError(res, err, 'programs'); }
});

/**
 * Saves merit for many programmes of one institution and year at once.
 * rows: [{ programName, meritPct, entryTest?, matricWeight?, fscWeight?, testWeight?, remove? }]
 * A row with remove: true deletes that programme's merit for the year; a blank meritPct is left as it is.
 */
adminScopeRouter.put('/merit/programs', async (req, res) => {
  const body = req.body ?? {};
  const rows: any[] = Array.isArray(body.rows) ? body.rows.slice(0, 200) : [];
  if (!rows.length) return res.status(400).json({ error: 'Nothing to save.' });
  const client = await pool.connect();
  try {
    const type = institutionType(body.type);
    const year = academicYear(body.academicYear);
    if (!clean(body.institution)) throw badRequest('Choose an institution.');
    const inst = await resolveInstitution(type, body.institution);
    // Validate everything before writing anything.
    const writes: CutoffValues[] = [];
    const removals: string[] = [];
    const seen = new Set<string>();
    for (const r of rows) {
      const programName = canonicalProgram(r.programName);
      if (!programName) throw badRequest('Each row needs a programme name.');
      if (seen.has(programName.toLowerCase())) throw badRequest(`${programName} is listed twice.`);
      seen.add(programName.toLowerCase());
      if (r.remove === true) { removals.push(programName); continue; }
      if (num(r.meritPct) == null) continue;
      writes.push(await cutoffValues({
        ...r, programName, institutionType: type, institutionName: inst.name, universityId: inst.universityId,
        academicYear: year, sourceUrl: r.sourceUrl || body.sourceUrl, city: body.city,
      }));
    }
    await client.query('BEGIN');
    for (const v of writes) await upsertCutoff(v, client);
    let removed = 0;
    if (removals.length) {
      removed = (await client.query(
        `DELETE FROM merit_cutoffs WHERE institution_type = $1 AND LOWER(university_name) = LOWER($2) AND academic_year = $3
           AND LOWER(program_name) = ANY($4::text[])`,
        [type, inst.name, year, removals.map((p) => p.toLowerCase())])).rowCount;
    }
    if (type === 'university') await syncUniversityMerit(inst.universityId, client);
    await client.query('COMMIT');
    res.json({ data: await programSheet(type, inst.name, year), saved: writes.length, removed });
  } catch (err: any) {
    await client.query('ROLLBACK').catch(() => {});
    sendError(res, err, 'bulk save');
  } finally {
    client.release();
  }
});
