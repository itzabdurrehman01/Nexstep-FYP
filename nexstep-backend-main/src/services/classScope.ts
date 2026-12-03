/**
 * Class-scoped student data.
 *
 * Saved work (quiz results, applications, bookmarks, roadmaps, skills, alerts)
 * is stamped with the class the student was in when it was saved. Lists show
 * the current class by default; earlier classes stay available as history.
 *
 * A BEFORE INSERT trigger fills `education_level` from the student's profile,
 * so every insert path (routes, scripts, seeds) is covered without changes.
 */
import type { Request } from 'express';
import { pool, queryOne } from '../routes/db.js';
import { EDUCATION_LEVELS, ensureEducationSchema, isLevel, type EducationLevel } from '../routes/education.routes.js';

export const CLASS_SCOPED_TABLES = ['quiz_results', 'applications', 'bookmarks', 'roadmaps', 'user_skills', 'user_alerts', 'mock_test_sessions'] as const;
export type ClassScopedTable = (typeof CLASS_SCOPED_TABLES)[number];

let schemaReady: Promise<void> | null = null;

export function ensureClassScopeSchema(): Promise<void> {
  if (!schemaReady) {
    schemaReady = (async () => {
      await ensureEducationSchema();
      await pool.query(`
        CREATE OR REPLACE FUNCTION nexstep_fill_education_level() RETURNS trigger AS $$
        BEGIN
          IF NEW.education_level IS NULL THEN
            SELECT education_level INTO NEW.education_level FROM profiles WHERE user_id = NEW.user_id;
          END IF;
          RETURN NEW;
        END $$ LANGUAGE plpgsql;
      `);
      let missing = false;
      for (const table of CLASS_SCOPED_TABLES) {
        // user_alerts is created lazily by the alerts router; retry on a later call.
        const { rows: [exists] } = await pool.query(`SELECT to_regclass($1) AS t`, [table]);
        if (!exists?.t) { missing = true; continue; }
        await pool.query(`
          ALTER TABLE ${table} ADD COLUMN IF NOT EXISTS education_level VARCHAR(20);
          CREATE INDEX IF NOT EXISTS idx_${table}_user_level ON ${table}(user_id, education_level);
          DROP TRIGGER IF EXISTS trg_${table}_education_level ON ${table};
          CREATE TRIGGER trg_${table}_education_level BEFORE INSERT ON ${table}
            FOR EACH ROW EXECUTE FUNCTION nexstep_fill_education_level();
          UPDATE ${table} t SET education_level = p.education_level
            FROM profiles p WHERE p.user_id = t.user_id AND t.education_level IS NULL AND p.education_level IS NOT NULL;
        `);
      }
      // One roadmap (and one copy of a bookmark) per class instead of per student.
      await pool.query(`
        ALTER TABLE roadmaps DROP CONSTRAINT IF EXISTS roadmaps_user_id_key;
        DROP INDEX IF EXISTS roadmaps_user_id_key;
        CREATE UNIQUE INDEX IF NOT EXISTS roadmaps_user_level_key ON roadmaps(user_id, COALESCE(education_level, ''));
        ALTER TABLE bookmarks DROP CONSTRAINT IF EXISTS bookmarks_user_id_item_id_key;
        DROP INDEX IF EXISTS bookmarks_user_id_item_id_key;
        CREATE UNIQUE INDEX IF NOT EXISTS bookmarks_user_item_level_key ON bookmarks(user_id, item_id, COALESCE(education_level, ''));
      `);
      if (missing) schemaReady = null;
    })().catch((err) => {
      schemaReady = null;
      throw err;
    });
  }
  return schemaReady;
}

export async function currentLevel(userId: string): Promise<EducationLevel | null> {
  const row = await queryOne<any>(`SELECT education_level FROM profiles WHERE user_id = $1`, [userId]).catch(() => null);
  return isLevel(row?.education_level) ? row.education_level : null;
}

/**
 * Which class a list request should show: `?class=all` for everything,
 * `?class=class10` for one earlier class, otherwise the student's current class.
 * Returns undefined for "no filter".
 */
export async function requestClass(req: Request): Promise<EducationLevel | undefined> {
  const q = String(req.query.class ?? '').trim();
  if (q === 'all') return undefined;
  if (isLevel(q)) return q;
  return (await currentLevel(req.user!.id)) ?? undefined;
}

/** SQL fragment for a class filter. Rows saved before the student picked a class always show. */
export function classClause(params: any[], level: EducationLevel | undefined, alias = ''): string {
  if (!level) return '';
  params.push(level);
  const col = alias ? `${alias}.education_level` : 'education_level';
  return ` AND (${col} IS NULL OR ${col} = $${params.length})`;
}

/** Per-class counts of the student's saved work, newest class first. */
export async function classHistory(userId: string) {
  await ensureClassScopeSchema();
  const union = CLASS_SCOPED_TABLES
    .map((t) => `SELECT '${t}' AS kind, education_level, COUNT(*)::int AS n FROM ${t} WHERE user_id = $1 GROUP BY education_level`)
    .join(' UNION ALL ');
  const { rows } = await pool.query(union, [userId]);
  const current = await currentLevel(userId);
  const byLevel = new Map<string, Record<string, number>>();
  for (const r of rows) {
    if (!isLevel(r.education_level)) continue;
    const counts = byLevel.get(r.education_level) ?? {};
    counts[r.kind] = r.n;
    byLevel.set(r.education_level, counts);
  }
  return EDUCATION_LEVELS
    .filter((l) => byLevel.has(l) || l === current)
    .map((level) => ({ level, current: level === current, counts: byLevel.get(level) ?? {} }))
    .reverse();
}
