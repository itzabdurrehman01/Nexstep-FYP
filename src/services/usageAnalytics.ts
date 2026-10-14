/**
 * usageAnalytics.ts — student usage events for the admin module.
 * Scope: active users, most-searched careers, most-viewed universities.
 */
import { pool, query, queryOne } from '../routes/db.js';

export type UsageKind = 'career_search' | 'university_view';

let schemaReady: Promise<void> | null = null;

export function ensureUsageSchema(): Promise<void> {
  if (!schemaReady) {
    schemaReady = (async () => {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS usage_events (
          id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
          kind          VARCHAR(40) NOT NULL,
          entity_id     VARCHAR(80),
          entity_label  VARCHAR(255) NOT NULL,
          user_id       UUID,
          created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE INDEX IF NOT EXISTS idx_usage_kind_created ON usage_events(kind, created_at DESC);
        CREATE INDEX IF NOT EXISTS idx_usage_kind_label   ON usage_events(kind, entity_label);

        CREATE TABLE IF NOT EXISTS merit_cutoffs (
          id              UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
          university_id   UUID,
          university_name VARCHAR(255)  NOT NULL,
          program_name    VARCHAR(255)  NOT NULL,
          degree_type     VARCHAR(50)   NOT NULL DEFAULT 'BS',
          entry_test      VARCHAR(50),
          academic_year   VARCHAR(20)   NOT NULL,
          merit_pct       NUMERIC(5,2)  NOT NULL,
          fsc_weight      NUMERIC(4,2)  DEFAULT 50,
          test_weight     NUMERIC(4,2)  DEFAULT 50,
          city            VARCHAR(100),
          source_url      VARCHAR(500),
          verification_status VARCHAR(50) NOT NULL DEFAULT 'SEED',
          created_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW()
        );
        ALTER TABLE universities  ADD COLUMN IF NOT EXISTS verified_year INTEGER;
        ALTER TABLE scholarships  ADD COLUMN IF NOT EXISTS verified_year INTEGER;
        ALTER TABLE careers       ADD COLUMN IF NOT EXISTS verified_year INTEGER;
        ALTER TABLE merit_cutoffs ADD COLUMN IF NOT EXISTS verified_year INTEGER;
        ALTER TABLE merit_cutoffs ADD COLUMN IF NOT EXISTS last_verified_at TIMESTAMPTZ;
        ALTER TABLE merit_cutoffs ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();
        ALTER TABLE merit_cutoffs ADD COLUMN IF NOT EXISTS is_sample BOOLEAN NOT NULL DEFAULT FALSE;

        UPDATE universities SET verified_year = EXTRACT(YEAR FROM last_verified_at)::int
          WHERE verified_year IS NULL AND last_verified_at IS NOT NULL;
        UPDATE scholarships SET verified_year = EXTRACT(YEAR FROM last_verified_at)::int
          WHERE verified_year IS NULL AND last_verified_at IS NOT NULL;
        UPDATE merit_cutoffs SET verified_year = COALESCE(NULLIF(substring(academic_year FROM '^[0-9]{4}'), '')::int, EXTRACT(YEAR FROM created_at)::int)
          WHERE verified_year IS NULL;
      `);
    })().catch((err) => { schemaReady = null; throw err; });
  }
  return schemaReady;
}

function cleanLabel(value: unknown): string {
  return String(value || '').trim().slice(0, 255);
}

export async function recordUsage(
  kind: UsageKind,
  entityId: string | null | undefined,
  entityLabel: unknown,
  userId?: string | null,
): Promise<void> {
  const label = cleanLabel(entityLabel);
  if (!label || (kind !== 'career_search' && kind !== 'university_view')) return;
  await ensureUsageSchema();
  const id = entityId ? String(entityId).slice(0, 80) : null;
  const recent = await queryOne<any>(
    `SELECT 1 FROM usage_events
     WHERE kind = $1 AND entity_label = $2
       AND created_at > NOW() - INTERVAL '30 minutes'
       AND user_id IS NOT DISTINCT FROM $3
     LIMIT 1`,
    [kind, label, userId || null],
  );
  if (recent) return;
  await query(
    `INSERT INTO usage_events (kind, entity_id, entity_label, user_id) VALUES ($1, $2, $3, $4)`,
    [kind, id, label, userId || null],
  );
}

export async function recordCareerSearch(term: unknown, userId?: string | null): Promise<void> {
  const q = String(term || '').trim().slice(0, 80);
  if (q.length < 2) return;
  await ensureUsageSchema();
  const matches = await query<any>(
    `SELECT id, title FROM careers WHERE LOWER(title) LIKE $1 ORDER BY title ASC LIMIT 5`,
    [`%${q.toLowerCase()}%`],
  ).catch(() => []);
  if (matches.length) {
    for (const row of matches) await recordUsage('career_search', row.id, row.title, userId);
    return;
  }
  await recordUsage('career_search', null, q, userId);
}

export async function loadUsageAnalytics() {
  await ensureUsageSchema();
  const [active, careers, universities] = await Promise.all([
    queryOne<any>(`
      SELECT
        (SELECT COUNT(*)::int FROM users WHERE is_active = TRUE) AS active_users,
        (SELECT COUNT(*)::int FROM users WHERE last_login > NOW() - INTERVAL '30 days') AS active_30d,
        (SELECT COUNT(*)::int FROM users WHERE created_at > NOW() - INTERVAL '7 days') AS new_users_7d
    `),
    query<any>(`
      SELECT entity_label AS label, entity_id AS id, COUNT(*)::int AS count,
             MAX(created_at) AS "lastAt"
      FROM usage_events WHERE kind = 'career_search'
      GROUP BY entity_label, entity_id
      ORDER BY count DESC, label ASC
      LIMIT 10
    `),
    query<any>(`
      SELECT entity_label AS label, entity_id AS id, COUNT(*)::int AS count,
             MAX(created_at) AS "lastAt"
      FROM usage_events WHERE kind = 'university_view'
      GROUP BY entity_label, entity_id
      ORDER BY count DESC, label ASC
      LIMIT 10
    `),
  ]);
  return {
    activeUsers: Number(active?.active_users || 0),
    activeLast30Days: Number(active?.active_30d || 0),
    newUsers7d: Number(active?.new_users_7d || 0),
    mostSearchedCareers: careers,
    mostViewedUniversities: universities,
  };
}
