/**
 * Live data: scheduled scraping of official sites → review queue → published tables.
 *
 *  1. A source (src/scrapers/sources.ts) reads its official pages through the polite fetcher.
 *  2. The records are compared with what NexStep publishes (src/scrapers/diff.ts).
 *     - Rows the site confirms unchanged get a fresh retrieved_at / FRESH status (no data changes).
 *     - New or changed records go to the admin review queue (web_imports, origin 'scheduled').
 *       Nothing reaches students until an admin approves them on the Web import page.
 *  3. Every run is logged in scrape_runs; data_sources keeps the schedule and last status.
 *     A failed run changes no published data and is retried a few hours later.
 */
import crypto from 'node:crypto';
import { pool, query, queryOne } from '../routes/db.js';
import { ensureWebImportTable } from '../routes/webImport.routes.js';
import { createContent, updateContent } from '../routes/education.routes.js';
import { cutoffValues, syncUniversityMerit, upsertCutoff } from '../routes/adminScope.routes.js';
import { ensureMeritSchema } from './merit.service.js';
import { ensureSampleSchema } from './sampleData.service.js';
import { createRunFetcher } from '../scrapers/http.js';
import { diffRecords } from '../scrapers/diff.js';
import { nameKey, universityKey } from '../scrapers/parsers.js';
import { LIVE_SOURCES, liveSource, type LiveSource } from '../scrapers/sources.js';
import { ENTRY_TESTS_DATA } from '../data/entryTestsData.js';

// ── Schema ───────────────────────────────────────────────────────────────────
let schemaReady: Promise<void> | null = null;
export function ensureLiveDataSchema(): Promise<void> {
  if (!schemaReady) {
    schemaReady = (async () => {
      await ensureSampleSchema(); // also the education columns (is_sample, education_levels, …)
      await ensureWebImportTable();
      await pool.query(`
        CREATE TABLE IF NOT EXISTS entry_tests (
          id                    VARCHAR(40)  PRIMARY KEY,
          name                  VARCHAR(80)  NOT NULL,
          full_name             VARCHAR(200),
          conducted_by          VARCHAR(200),
          target_careers        JSONB        NOT NULL DEFAULT '[]',
          cutoff_range          TEXT,
          test_pattern          TEXT,
          key_subjects          JSONB        NOT NULL DEFAULT '[]',
          registration_month    VARCHAR(80),
          preparation_tips      JSONB        NOT NULL DEFAULT '[]',
          official_url          VARCHAR(500),
          registration_deadline DATE,
          test_date             DATE,
          latest_notice         TEXT,
          notice_url            VARCHAR(500),
          source_url            VARCHAR(500),
          source_slug           VARCHAR(100),
          retrieved_at          TIMESTAMPTZ,
          last_verified_at      TIMESTAMPTZ,
          verification_status   VARCHAR(30)  NOT NULL DEFAULT 'UNVERIFIED',
          freshness_status      VARCHAR(30)  NOT NULL DEFAULT 'UNVERIFIED',
          sort_order            INTEGER      NOT NULL DEFAULT 0,
          created_at            TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
          updated_at            TIMESTAMPTZ  NOT NULL DEFAULT NOW()
        );
        CREATE TABLE IF NOT EXISTS scrape_runs (
          id             BIGSERIAL    PRIMARY KEY,
          source_slug    VARCHAR(100) NOT NULL,
          trigger        VARCHAR(30)  NOT NULL DEFAULT 'schedule',
          started_at     TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
          finished_at    TIMESTAMPTZ,
          status         VARCHAR(30)  NOT NULL DEFAULT 'RUNNING',
          pages_fetched  INTEGER      NOT NULL DEFAULT 0,
          records_found  INTEGER      NOT NULL DEFAULT 0,
          unchanged      INTEGER      NOT NULL DEFAULT 0,
          queued         INTEGER      NOT NULL DEFAULT 0,
          import_id      BIGINT,
          error          TEXT,
          notes          JSONB        NOT NULL DEFAULT '[]'
        );
        CREATE INDEX IF NOT EXISTS idx_scrape_runs_source ON scrape_runs (source_slug, started_at DESC);
        ALTER TABLE data_sources ADD COLUMN IF NOT EXISTS active BOOLEAN NOT NULL DEFAULT TRUE;
        ALTER TABLE data_sources ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
        ALTER TABLE data_sources ADD COLUMN IF NOT EXISTS official_url VARCHAR(500);
        ALTER TABLE data_sources ADD COLUMN IF NOT EXISTS description TEXT;
        ALTER TABLE data_sources ADD COLUMN IF NOT EXISTS refresh_frequency VARCHAR(50);
        ALTER TABLE data_sources ADD COLUMN IF NOT EXISTS refresh_days INTEGER;
        ALTER TABLE data_sources ADD COLUMN IF NOT EXISTS verification_status VARCHAR(50);
        ALTER TABLE data_sources ADD COLUMN IF NOT EXISTS last_checked_at TIMESTAMPTZ;
        ALTER TABLE data_sources ADD COLUMN IF NOT EXISTS last_successful_sync_at TIMESTAMPTZ;
        ALTER TABLE data_sources ADD COLUMN IF NOT EXISTS next_sync_at TIMESTAMPTZ;
        ALTER TABLE data_sources ADD COLUMN IF NOT EXISTS last_status VARCHAR(30);
        ALTER TABLE data_sources ADD COLUMN IF NOT EXISTS last_error TEXT;
        ALTER TABLE data_sources ADD COLUMN IF NOT EXISTS seen_links JSONB NOT NULL DEFAULT '[]';
        ALTER TABLE universities ADD COLUMN IF NOT EXISTS source_url VARCHAR(500);
        ALTER TABLE universities ADD COLUMN IF NOT EXISTS source_slug VARCHAR(100);
        ALTER TABLE universities ADD COLUMN IF NOT EXISTS retrieved_at TIMESTAMPTZ;
        ALTER TABLE universities ADD COLUMN IF NOT EXISTS freshness_status VARCHAR(50);
        ALTER TABLE scholarships ADD COLUMN IF NOT EXISTS source_url VARCHAR(500);
        ALTER TABLE scholarships ADD COLUMN IF NOT EXISTS source_slug VARCHAR(100);
        ALTER TABLE scholarships ADD COLUMN IF NOT EXISTS retrieved_at TIMESTAMPTZ;
        ALTER TABLE merit_cutoffs ADD COLUMN IF NOT EXISTS retrieved_at TIMESTAMPTZ;
      `);
      // The descriptive part of each entry test (pattern, subjects, tips) is NexStep's own text; the
      // dates come from the scrapers. Seeded once; admins and the scrapers keep it current after that.
      for (const [i, t] of (ENTRY_TESTS_DATA as any[]).entries()) {
        await pool.query(
          `INSERT INTO entry_tests (id, name, full_name, conducted_by, target_careers, cutoff_range, test_pattern, key_subjects,
             registration_month, preparation_tips, official_url, sort_order, verification_status, freshness_status)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,'EDITORIAL','UNVERIFIED')
           ON CONFLICT (id) DO NOTHING`,
          [entryTestId(t.name), t.name, t.fullName ?? null, t.conductedBy ?? null, JSON.stringify(t.targetCareers ?? []), t.cutoffRangePct ?? null,
            t.testPattern ?? null, JSON.stringify(t.keySubjects ?? []), t.registrationMonth ?? null, JSON.stringify(t.preparationTips ?? []), t.officialUrl ?? null, i]);
      }
      for (const s of LIVE_SOURCES) {
        await pool.query(
          `INSERT INTO data_sources (slug, name, publisher, source_type, is_official, base_url, official_url, description, refresh_frequency, refresh_days, verification_status)
           VALUES ($1,$2,$3,'OFFICIAL',TRUE,$4,$4,$5,$6,$7,'UNVERIFIED')
           ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name, publisher = EXCLUDED.publisher, official_url = EXCLUDED.official_url,
             base_url = EXCLUDED.base_url, description = EXCLUDED.description, refresh_frequency = EXCLUDED.refresh_frequency, refresh_days = EXCLUDED.refresh_days`,
          [s.slug, s.name, s.publisher, s.officialUrl, s.description, s.refreshDays <= 1 ? 'DAILY' : 'WEEKLY', s.refreshDays]);
      }
    })().catch((err) => { schemaReady = null; throw err; });
  }
  return schemaReady;
}

export const entryTestId = (name: string) => String(name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// ── Published rows, by content type ─────────────────────────────────────────
interface Plan {
  table: string;
  load: () => Promise<Record<string, any>[]>;
  key: (r: Record<string, any>) => string;
  fallbackKey?: (r: Record<string, any>) => string;
  fields: string[];
  column: (field: string) => string;
  label: (r: Record<string, any>) => string;
}

const meritKey = (r: Record<string, any>) => [r.institutionType ?? r.institution_type, String(r.institutionName ?? r.university_name ?? '').toLowerCase().trim(), String(r.programName ?? r.program_name ?? '').toLowerCase().trim(), r.academicYear ?? r.academic_year].join('|');

const PLANS: Record<LiveSource['contentType'], Plan> = {
  universities: {
    table: 'universities',
    load: () => query(`SELECT id, name, city, province, type, is_hec_recognized, is_sample FROM universities`),
    key: universityKey,
    // Same name, other city (HEC: "University of Malakand, Malakand"; NexStep: Chakdara) is the same university.
    fallbackKey: (r) => nameKey(String(r.name ?? '')),
    fields: ['province', 'type'], // city is part of the key; a different city is not proposed as a change
    column: (f) => f,
    label: (r) => r.name,
  },
  scholarships: {
    table: 'scholarships',
    load: () => query(`SELECT id, name, official_url, deadline::date::text AS deadline FROM scholarships`),
    key: (r) => nameKey(r.name),
    fields: ['officialUrl', 'deadline'],
    column: (f) => ({ officialUrl: 'official_url' } as Record<string, string>)[f] ?? f,
    label: (r) => r.name,
  },
  entry_tests: {
    table: 'entry_tests',
    load: () => query(`SELECT id, name, registration_deadline::text AS registration_deadline, test_date::text AS test_date FROM entry_tests`),
    key: (r) => String(r.id),
    fields: ['registrationDeadline', 'testDate'],
    column: (f) => ({ registrationDeadline: 'registration_deadline', testDate: 'test_date' } as Record<string, string>)[f] ?? f,
    label: (r) => r.name ?? r.id,
  },
  merit_cutoffs: {
    table: 'merit_cutoffs',
    load: async () => { await ensureMeritSchema(); return query(`SELECT id, institution_type, university_name, program_name, academic_year, merit_pct FROM merit_cutoffs`); },
    key: meritKey,
    fields: ['meritPct'],
    column: (f) => (f === 'meritPct' ? 'merit_pct' : f),
    label: (r) => `${r.institutionName} — ${r.programName} (${r.academicYear})`,
  },
};

/** What an approved record writes, minus provenance (added by applyLiveRecord). */
function toQueueData(type: LiveSource['contentType'], r: Record<string, any>, published?: Record<string, any>) {
  switch (type) {
    case 'universities': {
      const { hecPageUrl: _u, discipline: _d, ...data } = r;
      return data;
    }
    case 'entry_tests':
      return { name: published?.name ?? r.id, ...r };
    default:
      return { ...r };
  }
}

// ── One run ─────────────────────────────────────────────────────────────────
export interface RunSummary { slug: string; status: string; recordsFound: number; unchanged: number; queued: number; importId?: number | null; error?: string; notes: string[] }

/** JSON with sorted keys, so a record read back from JSONB (which reorders keys) hashes the same. */
const stable = (v: unknown): string => Array.isArray(v) ? `[${v.map(stable).join(',')}]`
  : v && typeof v === 'object' ? `{${Object.keys(v as object).sort().map((k) => `${JSON.stringify(k)}:${stable((v as any)[k])}`).join(',')}}`
  : JSON.stringify(v ?? null);
const checksum = (v: unknown) => crypto.createHash('sha256').update(stable(v)).digest('hex');
const recordSum = (r: any) => checksum([r?.action, r?.targetId ?? null, r?.data ?? null]);

export async function runLiveSource(slug: string, trigger: 'schedule' | 'admin' | 'cron' = 'schedule', who = 'scheduler'): Promise<RunSummary> {
  const source = liveSource(slug);
  if (!source) throw Object.assign(new Error('Unknown source.'), { status: 404 });
  await ensureLiveDataSchema();

  // One run per source at a time, across server instances.
  const lock = await pool.connect();
  const locked = (await lock.query(`SELECT pg_try_advisory_lock(hashtext($1)) AS ok`, [`live-source:${slug}`])).rows[0]?.ok;
  if (!locked) { lock.release(); return { slug, status: 'BUSY', recordsFound: 0, unchanged: 0, queued: 0, notes: ['A run of this source is already in progress.'] }; }

  const run = await queryOne<{ id: number }>(`INSERT INTO scrape_runs (source_slug, trigger) VALUES ($1, $2) RETURNING id`, [slug, trigger]);
  const fetcher = createRunFetcher();
  try {
    const ds = await queryOne<any>(`SELECT seen_links FROM data_sources WHERE slug = $1`, [slug]);
    const previousLinks: string[] = Array.isArray(ds?.seen_links) ? ds.seen_links : [];
    const now = new Date();
    const result = await source.collect(fetcher, { now, previousLinks });

    const plan = PLANS[source.contentType];
    const published = await plan.load();
    const diff = diffRecords(result.records, published, { key: plan.key, fallbackKey: plan.fallbackKey, fields: plan.fields, publishedField: plan.column });
    const byId = new Map(published.map((p) => [String(p.id), p]));
    const notes = [...result.notices, ...result.pageErrors.map((e) => `Could not read: ${e}`)];

    if (source.contentType === 'universities') {
      const listed = new Set(result.records.map(plan.key));
      const missing = published.filter((p) => !p.is_sample && !listed.has(plan.key(p))).map((p) => p.name);
      if (missing.length) notes.push(`${missing.length} published universit${missing.length === 1 ? 'y is' : 'ies are'} not matched on HEC's recognised list (check spelling or recognition): ${missing.slice(0, 8).join('; ')}${missing.length > 8 ? '…' : ''}`);
    }

    // Confirmed unchanged: renew freshness only.
    if (diff.unchangedIds.length && source.contentType !== 'merit_cutoffs') {
      await query(
        `UPDATE ${plan.table} SET retrieved_at = NOW(), freshness_status = 'FRESH',
           source_slug = COALESCE(source_slug, $2), source_url = COALESCE(source_url, $3)
         WHERE id::text = ANY($1)`, [diff.unchangedIds, slug, result.sourceUrl]);
    } else if (diff.unchangedIds.length) {
      await query(`UPDATE merit_cutoffs SET retrieved_at = NOW() WHERE id::text = ANY($1)`, [diff.unchangedIds]);
    }

    // Records an admin turned down in the last 60 days are not proposed again unless they change.
    const dismissed = new Set<string>();
    const reviewed = await query<any>(
      `SELECT records, approved_indexes FROM web_imports WHERE origin = 'scheduled' AND source_slug = $1
         AND status IN ('REVIEWED', 'REJECTED') AND reviewed_at > NOW() - INTERVAL '60 days'`, [slug]);
    for (const imp of reviewed) {
      const approved = new Set<number>(Array.isArray(imp.approved_indexes) ? imp.approved_indexes : []);
      (Array.isArray(imp.records) ? imp.records : []).forEach((r: any, i: number) => { if (!approved.has(i)) dismissed.add(recordSum(r)); });
    }
    const sourceUrlOf = (r: Record<string, any>) => r.hecPageUrl || r.noticeUrl || r.sourceUrl || r.officialUrl || result.sourceUrl;
    const proposed = [
      ...diff.updates.map((u) => ({ action: 'update', targetId: u.targetId, changes: u.changes, sourceUrl: sourceUrlOf(u.record), data: toQueueData(source.contentType, u.record, byId.get(u.targetId)), notes: [] as string[] })),
      ...diff.creates.map((r) => ({ action: 'create', targetId: undefined as string | undefined, changes: undefined, sourceUrl: sourceUrlOf(r), data: toQueueData(source.contentType, r), notes: [] as string[] })),
    ];
    const records = proposed.filter((r) => !dismissed.has(recordSum(r)));
    if (records.length < proposed.length) notes.push(`${proposed.length - records.length} change(s) an admin already turned down were not proposed again.`);

    let importId: number | null = null;
    let status = 'NO_CHANGE';
    if (records.length || result.notices.length) {
      const sum = checksum({ records: records.map(recordSum), notices: result.notices });
      await ensureWebImportTable();
      const same = await queryOne<any>(`SELECT id FROM web_imports WHERE origin = 'scheduled' AND source_slug = $1 AND status = 'PENDING' AND checksum = $2`, [slug, sum]);
      if (same) { importId = Number(same.id); status = 'ALREADY_QUEUED'; }
      else {
        // A newer reading replaces an older one nobody has reviewed yet.
        await query(`UPDATE web_imports SET status = 'SUPERSEDED', reviewed_at = NOW(), reviewed_by = 'scheduler' WHERE origin = 'scheduled' AND source_slug = $1 AND status = 'PENDING'`, [slug]);
        const risk = result.pageErrors.length || diff.updates.length > 25 ? 'medium' : 'low';
        const summary = `${source.name}: ${diff.creates.length} new, ${diff.updates.length} changed, ${diff.unchangedIds.length} unchanged${result.notices.length ? `, ${result.notices.length} notice(s)` : ''}.`;
        const row = await queryOne<any>(
          `INSERT INTO web_imports (url, content_type, page_title, summary, risk, issues, records, created_by, origin, source_slug, checksum)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'scheduled',$9,$10) RETURNING id`,
          [result.sourceUrl, source.contentType, source.name, summary, risk, JSON.stringify(notes), JSON.stringify(records), trigger === 'admin' ? who : `scheduler:${slug}`, slug, sum]);
        importId = Number(row.id);
        status = 'QUEUED';
      }
    }

    const links = [...new Set([...(result.linksSeen ?? []), ...previousLinks])].slice(0, 300);
    await query(
      `UPDATE data_sources SET last_checked_at = NOW(), last_successful_sync_at = NOW(), last_status = $2, last_error = NULL,
         next_sync_at = NOW() + make_interval(days => $3), verification_status = 'VERIFIED', seen_links = $4, updated_at = NOW()
       WHERE slug = $1`, [slug, status, source.refreshDays, JSON.stringify(links)]);
    await markStale(source);
    await query(
      `UPDATE scrape_runs SET finished_at = NOW(), status = $2, pages_fetched = $3, records_found = $4, unchanged = $5, queued = $6, import_id = $7, notes = $8 WHERE id = $1`,
      [run!.id, status, fetcher.pagesFetched(), result.records.length, diff.unchangedIds.length, records.length, importId, JSON.stringify(notes)]);
    return { slug, status, recordsFound: result.records.length, unchanged: diff.unchangedIds.length, queued: records.length, importId, notes };
  } catch (err: any) {
    const message = String(err?.message ?? err).slice(0, 500);
    console.error(`[live-data] ${slug} failed:`, message);
    // Published data is left exactly as it was; the source is retried in 6 hours.
    await query(
      `UPDATE data_sources SET last_checked_at = NOW(), last_status = 'FAILED', last_error = $2, next_sync_at = NOW() + INTERVAL '6 hours', updated_at = NOW() WHERE slug = $1`,
      [slug, message]).catch(() => {});
    await query(`UPDATE scrape_runs SET finished_at = NOW(), status = 'FAILED', pages_fetched = $2, error = $3 WHERE id = $1`, [run!.id, fetcher.pagesFetched(), message]).catch(() => {});
    return { slug, status: 'FAILED', recordsFound: 0, unchanged: 0, queued: 0, error: message, notes: [] };
  } finally {
    await lock.query(`SELECT pg_advisory_unlock(hashtext($1))`, [`live-source:${slug}`]).catch(() => {});
    lock.release();
  }
}

/** Rows from a source that has not confirmed them for three refresh periods are marked STALE. */
async function markStale(source: LiveSource) {
  const table = PLANS[source.contentType].table;
  if (table === 'merit_cutoffs') return;
  await query(
    `UPDATE ${table} SET freshness_status = 'STALE'
     WHERE source_slug = $1 AND retrieved_at < NOW() - make_interval(days => $2) AND freshness_status IS DISTINCT FROM 'STALE'`,
    [source.slug, source.refreshDays * 3]).catch(() => {});
}

/** Runs every source whose next sync is due. `limit` caps how many (serverless cron has a time limit). */
export async function runDueLiveSources(opts: { limit?: number; trigger?: 'schedule' | 'cron' } = {}): Promise<RunSummary[]> {
  if (process.env.LIVE_SCRAPING === 'off') return [];
  await ensureLiveDataSchema();
  const due = await query<{ slug: string }>(
    `SELECT slug FROM data_sources WHERE slug = ANY($1) AND active IS DISTINCT FROM FALSE AND (next_sync_at IS NULL OR next_sync_at <= NOW())
     ORDER BY next_sync_at NULLS FIRST`, [LIVE_SOURCES.map((s) => s.slug)]);
  const out: RunSummary[] = [];
  for (const { slug } of due.slice(0, opts.limit ?? due.length)) out.push(await runLiveSource(slug, opts.trigger ?? 'schedule'));
  return out;
}

// ── Approval ────────────────────────────────────────────────────────────────
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const badRequest = (m: string) => Object.assign(new Error(m), { status: 400 });

/**
 * Publishes one approved record from a scheduled import, with the same checks as the admin forms,
 * and stamps where it came from and when it was read.
 */
export async function applyLiveRecord(imp: { content_type: string; source_slug: string | null; created_at: Date; url: string }, rec: any, edit: Record<string, any> = {}) {
  const data = { ...(rec?.data ?? {}), ...(edit ?? {}) };
  const sourceUrl = String(rec?.sourceUrl || imp.url).slice(0, 500);
  const type = imp.content_type;
  if (type === 'universities' || type === 'scholarships') {
    let saved: any;
    if (rec.action === 'update') {
      const body = Object.fromEntries(Object.keys(rec.changes ?? {}).map((k) => [k, data[k]]));
      saved = await updateContent(type, String(rec.targetId), body);
      if (!saved) throw badRequest('This item was deleted after the scan.');
    } else {
      // Names are unique in the published tables (idx_universities_name_unique), whatever the city.
      const exists = await queryOne<any>(`SELECT id FROM ${type} WHERE LOWER(name) = LOWER($1) LIMIT 1`, [data.name]);
      if (exists) throw badRequest('NexStep already lists an item with this name (perhaps under another city). Edit that one instead.');
      saved = await createContent(type, data);
    }
    await query(
      `UPDATE ${type} SET source_url = $2, source_slug = $3, retrieved_at = $4, last_verified_at = NOW(), verification_status = 'VERIFIED', freshness_status = 'FRESH' WHERE id = $1`,
      [saved.id, sourceUrl, imp.source_slug, imp.created_at]);
    return { id: String(saved.id) };
  }
  if (type === 'entry_tests') {
    const dl = data.registrationDeadline ? String(data.registrationDeadline) : null;
    const td = data.testDate ? String(data.testDate) : null;
    if ((dl && !ISO_DATE.test(dl)) || (td && !ISO_DATE.test(td))) throw badRequest('Dates must look like 2027-01-31.');
    const row = await queryOne<any>(
      `UPDATE entry_tests SET registration_deadline = COALESCE($2::date, registration_deadline), test_date = COALESCE($3::date, test_date),
         latest_notice = COALESCE($4, latest_notice), notice_url = $5, source_url = $5, source_slug = $6,
         retrieved_at = $7, last_verified_at = NOW(), verification_status = 'VERIFIED', freshness_status = 'FRESH', updated_at = NOW()
       WHERE id = $1 RETURNING id`,
      [String(rec.targetId ?? data.id), dl, td, data.notice ? String(data.notice).slice(0, 600) : null, sourceUrl, imp.source_slug, imp.created_at]);
    if (!row) throw badRequest('This entry test no longer exists.');
    return { id: String(row.id) };
  }
  if (type === 'merit_cutoffs') {
    await ensureMeritSchema();
    const v = await cutoffValues({ ...data, sourceUrl });
    const row = await upsertCutoff(v);
    await query(`UPDATE merit_cutoffs SET retrieved_at = $2 WHERE id = $1`, [row.id, imp.created_at]);
    await syncUniversityMerit(row.university_id);
    return { id: String(row.id) };
  }
  throw badRequest('Unknown content type.');
}

// ── Reading ─────────────────────────────────────────────────────────────────
/** node-pg returns a DATE as local midnight, so read it with local getters (toISOString would shift it a day east of UTC). */
const isoDate = (v: any) => {
  if (!v) return null;
  if (!(v instanceof Date)) return String(v).slice(0, 10);
  return `${v.getFullYear()}-${String(v.getMonth() + 1).padStart(2, '0')}-${String(v.getDate()).padStart(2, '0')}`;
};

export function entryTestToApi(r: any) {
  return {
    id: r.id, name: r.name, fullName: r.full_name, conductedBy: r.conducted_by,
    targetCareers: r.target_careers ?? [], cutoffRangePct: r.cutoff_range, testPattern: r.test_pattern,
    keySubjects: r.key_subjects ?? [], registrationMonth: r.registration_month, preparationTips: r.preparation_tips ?? [],
    officialUrl: r.official_url,
    registrationDeadline: isoDate(r.registration_deadline), testDate: isoDate(r.test_date),
    latestNotice: r.latest_notice, noticeUrl: r.notice_url,
    sourceUrl: r.source_url || r.official_url, retrievedAt: r.retrieved_at, lastVerifiedAt: r.last_verified_at,
    verificationStatus: r.verification_status, freshnessStatus: r.freshness_status, updatedAt: r.updated_at,
  };
}

export async function listEntryTests() {
  await ensureLiveDataSchema();
  const rows = await query<any>(`SELECT * FROM entry_tests ORDER BY sort_order, name`);
  return rows.map(entryTestToApi);
}

/** Each live source with its last run, for the website/app ("last updated") and the admin page. */
export async function liveSourceStatus() {
  await ensureLiveDataSchema();
  const rows = await query<any>(
    `SELECT slug, name, publisher, official_url, description, refresh_days, last_checked_at, last_successful_sync_at, next_sync_at, last_status, last_error
     FROM data_sources WHERE slug = ANY($1)`, [LIVE_SOURCES.map((s) => s.slug)]);
  const bySlug = new Map(rows.map((r) => [r.slug, r]));
  return LIVE_SOURCES.map((s) => {
    const r = bySlug.get(s.slug) ?? {};
    return {
      slug: s.slug, name: s.name, publisher: s.publisher, officialUrl: s.officialUrl, description: s.description, contentType: s.contentType,
      refreshDays: s.refreshDays, lastCheckedAt: r.last_checked_at ?? null, lastSuccessAt: r.last_successful_sync_at ?? null,
      nextRunAt: r.next_sync_at ?? null, lastStatus: r.last_status ?? null, lastError: r.last_error ?? null,
    };
  });
}

export async function recentRuns(limit = 30) {
  await ensureLiveDataSchema();
  return query<any>(`SELECT * FROM scrape_runs ORDER BY started_at DESC LIMIT $1`, [Math.min(100, Math.max(1, limit))]);
}

/**
 * An admin sets an entry test's dates by hand, for tests whose official site cannot be read
 * automatically (ECAT: robots.txt; MDCAT/NAT/GAT: dates only in images or PDFs).
 * Blank dates clear them. The source link must be an https page.
 */
export async function updateEntryTestDates(id: string, body: any) {
  await ensureLiveDataSchema();
  const date = (v: unknown, label: string) => {
    const s = String(v ?? '').trim();
    if (!s) return null;
    if (!ISO_DATE.test(s) || Number.isNaN(Date.parse(s))) throw badRequest(`${label} must be a date like 2027-01-31.`);
    return s;
  };
  const registrationDeadline = date(body?.registrationDeadline, 'Registration deadline');
  const testDate = date(body?.testDate, 'Test date');
  const notice = String(body?.latestNotice ?? '').trim().slice(0, 600) || null;
  const sourceUrl = String(body?.sourceUrl ?? '').trim().slice(0, 500);
  if (!/^https:\/\/[^\s]+$/i.test(sourceUrl)) throw badRequest('Add the https link of the official page these dates come from.');
  const row = await queryOne<any>(
    `UPDATE entry_tests SET registration_deadline = $2::date, test_date = $3::date, latest_notice = $4, notice_url = $5, source_url = $5,
       retrieved_at = NOW(), last_verified_at = NOW(), verification_status = 'VERIFIED', freshness_status = 'FRESH', updated_at = NOW()
     WHERE id = $1 RETURNING *`,
    [id, registrationDeadline, testDate, notice, sourceUrl]);
  if (!row) throw Object.assign(new Error('Entry test not found.'), { status: 404 });
  return entryTestToApi(row);
}
