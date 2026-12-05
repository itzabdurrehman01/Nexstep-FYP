/**
 * usageAnalytics.ts — student usage events for the admin module.
 * Scope: active users, most-searched careers, most-viewed universities, scholarships and courses.
 *
 * Only real activity is counted:
 *  - an event is stored only for a signed-in user, and only for an item that exists in the
 *    catalogue (the name always comes from the database, never from the browser);
 *  - every count leaves out the generated demo accounts (see REAL_USER) and users that no
 *    longer exist. The demo rows stay in the database; they are just not counted.
 */
import { pool, query, queryOne } from '../routes/db.js';

export type UsageKind = 'career_search' | 'university_view' | 'scholarship_view' | 'course_view';

/** Catalogue table and name column behind each kind of event. */
const CATALOGUE: Record<UsageKind, { table: string; name: string }> = {
  career_search: { table: 'careers', name: 'title' },
  university_view: { table: 'universities', name: 'name' },
  scholarship_view: { table: 'scholarships', name: 'name' },
  course_view: { table: 'courses', name: 'title' },
};
export const USAGE_KINDS = Object.keys(CATALOGUE) as UsageKind[];

/** Emails of the generated demo accounts (scripts/seed_demo_users.ts and older demo logins). */
const DEMO_LOGINS = ['admin@nexstep.edu.pk', 'demo@nexstep.edu.pk', 'mentor@nexstep.edu.pk', 'recruiter@nexstep.edu.pk'];

/**
 * SQL condition: the user row `alias` is a real account, not a generated demo account.
 * Use it wherever a number is shown to the admin, e.g. `JOIN users u ON u.id = t.user_id WHERE ${REAL_USER('u')}`.
 */
export function REAL_USER(alias: string): string {
  const list = DEMO_LOGINS.map((e) => `'${e}'`).join(', ');
  return `(${alias}.email NOT ILIKE '%@demo.nexstep.pk' AND LOWER(${alias}.email) NOT IN (${list}) AND LOWER(${alias}.email) NOT LIKE ANY (ARRAY[${DEMO_LOGINS.map((e) => `'${e}.legacy-%'`).join(', ')}]))`;
}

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

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Stores one view/search by a signed-in user. The item must exist in the catalogue;
 * its name is read from the database. Repeats by the same user within 30 minutes count once.
 */
export async function recordUsage(
  kind: UsageKind,
  entityId: string | null | undefined,
  _entityLabel?: unknown,
  userId?: string | null,
): Promise<void> {
  const def = Object.hasOwn(CATALOGUE, kind) ? CATALOGUE[kind] : null;
  const id = String(entityId || '');
  if (!def || !userId || !UUID_RE.test(id)) return;
  await ensureUsageSchema();
  const item = await queryOne<any>(`SELECT id, ${def.name} AS label FROM ${def.table} WHERE id = $1`, [id]).catch(() => null);
  if (!item?.label) return;
  const recent = await queryOne<any>(
    `SELECT 1 FROM usage_events
     WHERE kind = $1 AND entity_id = $2 AND user_id = $3
       AND created_at > NOW() - INTERVAL '30 minutes'
     LIMIT 1`,
    [kind, id, userId],
  );
  if (recent) return;
  await query(
    `INSERT INTO usage_events (kind, entity_id, entity_label, user_id) VALUES ($1, $2, $3, $4)`,
    [kind, id, String(item.label).slice(0, 255), userId],
  );
}

/** A typed career search counts for the catalogue careers it matches (nothing is stored for other text). */
export async function recordCareerSearch(term: unknown, userId?: string | null): Promise<void> {
  const q = String(term || '').trim().slice(0, 80);
  if (q.length < 2 || !userId) return;
  await ensureUsageSchema();
  const matches = await query<any>(
    `SELECT id FROM careers WHERE LOWER(title) LIKE $1 ORDER BY title ASC LIMIT 5`,
    [`%${q.toLowerCase().replace(/[%_\\]/g, '')}%`],
  ).catch(() => []);
  for (const row of matches) await recordUsage('career_search', row.id, null, userId);
}

/** Top items of one kind, counted from real accounts only. */
function topItems(kind: UsageKind) {
  return query<any>(`
    SELECT e.entity_label AS label, e.entity_id AS id, COUNT(*)::int AS count,
           COUNT(DISTINCT e.user_id)::int AS users, MAX(e.created_at) AS "lastAt"
    FROM usage_events e
    JOIN users u ON u.id = e.user_id AND ${REAL_USER('u')}
    WHERE e.kind = $1
    GROUP BY e.entity_label, e.entity_id
    ORDER BY count DESC, label ASC
    LIMIT 10
  `, [kind]);
}

export async function loadUsageAnalytics() {
  await ensureUsageSchema();
  const [active, careers, universities, scholarships, courses] = await Promise.all([
    queryOne<any>(`
      SELECT
        COUNT(*) FILTER (WHERE u.is_active = TRUE)::int AS active_users,
        COUNT(*) FILTER (WHERE u.last_login > NOW() - INTERVAL '30 days')::int AS active_30d,
        COUNT(*) FILTER (WHERE u.created_at > NOW() - INTERVAL '7 days')::int AS new_users_7d
      FROM users u WHERE ${REAL_USER('u')}
    `),
    topItems('career_search'),
    topItems('university_view'),
    topItems('scholarship_view'),
    topItems('course_view'),
  ]);
  return {
    activeUsers: Number(active?.active_users || 0),
    activeLast30Days: Number(active?.active_30d || 0),
    newUsers7d: Number(active?.new_users_7d || 0),
    mostSearchedCareers: careers,
    mostViewedUniversities: universities,
    mostViewedScholarships: scholarships,
    mostViewedCourses: courses,
  };
}
