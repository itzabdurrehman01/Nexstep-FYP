/**
 * src/server/user.routes.ts
 * ─────────────────────────────────────────────────────────────────────────────
 * User-scoped data endpoints. All routes require authentication.
 * Users can only access their own data — ownership is enforced server-side.
 *
 *  GET  /api/profile
 *  PUT  /api/profile
 *  GET  /api/profile/skills
 *  PUT  /api/profile/skills      (replace skills list)
 *
 *  GET  /api/bookmarks
 *  POST /api/bookmarks
 *  DELETE /api/bookmarks/:itemId
 *
 *  GET  /api/applications
 *  POST /api/applications
 *  PUT  /api/applications/:id
 *
 *  GET  /api/quiz-results
 *  POST /api/quiz-results
 * ─────────────────────────────────────────────────────────────────────────────
 */
import { passProblem } from '../services/passMarks.js';
import { Router, Request, Response } from 'express';
import { pool, query, queryOne } from './db.js';
import { clerkClient } from '@clerk/express';
import { nameProblem, cleanPersonName, phoneProblem, percentProblem, passingPercentProblem, amountProblem } from '../utils/accountValidation.js';
import { requireAuth, invalidateUserCache } from './auth.middleware.js';
import { loadEducation } from './education.routes.js';
import { classClause, classHistory, currentLevel, ensureClassScopeSchema, requestClass } from '../services/classScope.js';
import { emailDeliveryReady } from '../services/notify.service.js';

const router = Router();
router.use(requireAuth());

// ── Extra profile columns (settings page) ────────────────────────────────────
let extrasReady: Promise<void> | null = null;
export function ensureProfileExtras(): Promise<void> {
  if (!extrasReady) {
    extrasReady = pool.query(`
      ALTER TABLE profiles ADD COLUMN IF NOT EXISTS institution     VARCHAR(200);
      ALTER TABLE profiles ADD COLUMN IF NOT EXISTS graduation_year INTEGER;
      ALTER TABLE profiles ADD COLUMN IF NOT EXISTS languages       JSONB NOT NULL DEFAULT '[]';
      ALTER TABLE profiles ADD COLUMN IF NOT EXISTS interests       JSONB NOT NULL DEFAULT '[]';
      ALTER TABLE profiles ADD COLUMN IF NOT EXISTS preferences     JSONB NOT NULL DEFAULT '{}';
      ALTER TABLE profiles ADD COLUMN IF NOT EXISTS mentor_profile  JSONB NOT NULL DEFAULT '{}';
      ALTER TABLE profiles ADD COLUMN IF NOT EXISTS guidance        JSONB NOT NULL DEFAULT '{}';
      ALTER TABLE users    ADD COLUMN IF NOT EXISTS phone           VARCHAR(50);
      -- Set when the student finishes the onboarding form. Added once; students who had
      -- already filled in their city and province count as onboarded.
      DO $$ BEGIN
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'profiles' AND column_name = 'onboarded_at') THEN
          ALTER TABLE profiles ADD COLUMN onboarded_at TIMESTAMPTZ;
          UPDATE profiles SET onboarded_at = COALESCE(updated_at, NOW())
            WHERE NULLIF(btrim(city), '') IS NOT NULL AND NULLIF(btrim(province), '') IS NOT NULL;
        END IF;
      END $$;
    `).then(() => undefined).catch((err) => { extrasReady = null; throw err; });
  }
  return extrasReady;
}

/**
 * Where a student is in first-time setup. Pages open in this order:
 *   class (choose class / level) → riasec (interest quiz) → done (every other page, profile form included).
 * Mentors and admins are always 'done'. The profile form is optional and no longer a setup step.
 */
export type SetupStage = 'class' | 'riasec' | 'done';
export function setupStageOf(p: { role?: string | null; level?: string | null; onboarded?: boolean; riasec?: string | null }): SetupStage {
  if (String(p.role || 'STUDENT').toUpperCase() !== 'STUDENT') return 'done';
  if (!p.level) return 'class';
  if (!String(p.riasec || '').trim()) return 'riasec';
  return 'done';
}
const STAGE_ORDER: SetupStage[] = ['class', 'riasec', 'done'];
export const stageReached = (stage: SetupStage, needed: SetupStage) => STAGE_ORDER.indexOf(stage) >= STAGE_ORDER.indexOf(needed);

/** Students known to have finished setup (it never goes back), so the gate skips the database for them. */
const setupDoneUsers = new Set<string>();

/** The signed-in user's setup stage, read from the database until it is 'done'. */
export async function loadSetupStage(uid: string, role?: string | null): Promise<SetupStage> {
  if (setupDoneUsers.has(uid)) return 'done';
  await ensureProfileExtras();
  const [row, education] = await Promise.all([
    queryOne<any>(`SELECT top_riasec_cluster FROM profiles WHERE user_id = $1`, [uid]),
    loadEducation(uid).catch(() => null),
  ]);
  const stage = setupStageOf({ role, level: education?.level ?? null, riasec: row?.top_riasec_cluster });
  if (stage === 'done') setupDoneUsers.add(uid);
  return stage;
}

const SETUP_MESSAGE: Record<SetupStage, string> = {
  class: 'Choose your class first.',
  riasec: 'Take the RIASEC interest quiz first.',
  done: '',
};
/** 409 SETUP_REQUIRED unless the student has finished setup up to `needed`. */
export function requireSetup(needed: SetupStage) {
  return async (req: Request, res: Response, next: () => void) => {
    try {
      if (!req.user) return next();
      const stage = await loadSetupStage(req.user.id, req.user.role);
      if (stageReached(stage, needed)) return next();
      res.status(409).json({ error: SETUP_MESSAGE[stage], code: 'SETUP_REQUIRED', setupStage: stage });
    } catch (err: any) {
      console.error('[setup gate]', err?.message);
      next();
    }
  };
}

const str = (v: unknown, max: number) => (v === undefined || v === null ? null : String(v).trim().slice(0, max));
const strList = (v: unknown, maxItems: number, maxLen: number) =>
  Array.isArray(v) ? [...new Set(v.map((x) => String(x).trim().slice(0, maxLen)).filter(Boolean))].slice(0, maxItems) : [];

const PREF_KEYS = ['emailNotif', 'alertEmails', 'inAppAlerts', 'pushNotif', 'mentorRequests', 'marketingOptin'] as const;
function cleanPreferences(v: any) {
  const out: Record<string, boolean | string> = {};
  for (const k of PREF_KEYS) if (typeof v?.[k] === 'boolean') out[k] = v[k];
  if (['light', 'dark'].includes(v?.theme)) out.theme = v.theme;
  if (['en', 'ur'].includes(v?.language)) out.language = v.language;
  return out;
}

function cleanMentorProfile(v: any) {
  const years = Number(v?.yearsExperience);
  const maxMentees = Number(v?.maxMentees);
  const linkedin = str(v?.linkedinUrl, 300);
  const mode = ['Online', 'In-person', 'Both'].includes(v?.sessionMode) ? v.sessionMode : null;
  return {
    headline: str(v?.headline, 120) || '',
    organization: str(v?.organization, 150) || '',
    expertise: strList(v?.expertise, 15, 60),
    subjects: strList(v?.subjects, 15, 60),
    yearsExperience: Number.isFinite(years) && years >= 0 && years <= 60 ? Math.round(years) : null,
    availability: str(v?.availability, 200) || '',
    sessionMode: mode,
    maxMentees: Number.isFinite(maxMentees) && maxMentees >= 1 && maxMentees <= 200 ? Math.round(maxMentees) : null,
    linkedinUrl: linkedin && /^https?:\/\//i.test(linkedin) ? linkedin : '',
  };
}

type ProfileSkill = {
  name: string;
  level: string;
  category: string;
};

function normaliseSkills(skills: unknown[]): ProfileSkill[] {
  const uniqueSkills = new Map<string, ProfileSkill>();

  for (const skill of skills) {
    const name = typeof skill === 'string' ? skill.trim() : String((skill as any)?.name || '').trim();
    if (!name) continue;

    const key = name.toLocaleLowerCase();
    if (!uniqueSkills.has(key)) {
      uniqueSkills.set(key, {
        name,
        level: typeof skill === 'string' ? 'Intermediate' : String((skill as any)?.level || 'Intermediate'),
        category: typeof skill === 'string' ? 'Technical' : String((skill as any)?.category || 'Technical'),
      });
    }
  }

  return [...uniqueSkills.values()].slice(0, 100);
}

async function replaceSkills(userId: string, skills: unknown[]): Promise<ProfileSkill[]> {
  const values = normaliseSkills(skills);
  const client = await pool.connect();

  try {
    await ensureClassScopeSchema();
    // Only the current class's skill list is replaced; earlier classes stay as history.
    const params: any[] = [userId];
    const scope = classClause(params, (await currentLevel(userId)) ?? undefined);
    await client.query('BEGIN');
    await client.query(`DELETE FROM user_skills WHERE user_id = $1${scope}`, params);
    for (const skill of values) {
      await client.query(
        'INSERT INTO user_skills (user_id, name, level, category) VALUES ($1, $2, $3, $4)',
        [userId, skill.name, skill.level, skill.category]
      );
    }
    await client.query('COMMIT');
    return values;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

const PROFILE_SELECT = `SELECT p.*, u.first_name, u.last_name, u.email, u.role AS user_role, u.phone AS user_phone, u.avatar_url AS user_avatar
       FROM profiles p JOIN users u ON u.id = p.user_id
       WHERE p.user_id = $1`;

export async function loadProfilePayload(uid: string) {
  await ensureProfileExtras();
  let profile = await queryOne<any>(PROFILE_SELECT, [uid]);
  if (!profile) {
    await query(`INSERT INTO profiles (user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING`, [uid]);
    profile = await queryOne<any>(PROFILE_SELECT, [uid]);
  }
  if (!profile) return null;

  const education = await loadEducation(uid).catch(() => null);
  await ensureClassScopeSchema().catch(() => {});
  const skillParams: any[] = [uid];
  const skillScope = classClause(skillParams, education?.level ?? undefined);
  const skills = await query<any>(`SELECT name, level, category FROM user_skills WHERE user_id = $1${skillScope} ORDER BY created_at`, skillParams);

  return {
    name:                    `${profile.first_name} ${profile.last_name}`.trim(),
    firstName:               profile.first_name || '',
    lastName:                profile.last_name || '',
    email:                   profile.email,
    phone:                   profile.user_phone || '',
    institution:             profile.institution || '',
    graduationYear:          profile.graduation_year ?? null,
    languages:               Array.isArray(profile.languages) ? profile.languages : [],
    interests:               Array.isArray(profile.interests) ? profile.interests : [],
    preferences:             profile.preferences || {},
    emailDelivery:           emailDeliveryReady(),
    mentorProfile:           profile.mentor_profile || {},
    gradeLevel:              education?.levelLabel ?? profile.grade_level,
    education,
    city:                    profile.city,
    province:                profile.province || '',
    familyMonthlyIncomePkr:  profile.family_monthly_income_pkr,
    budgetAnnualPkr:         profile.budget_annual_pkr,
    preferredStream:         profile.preferred_stream || education?.stream || '',
    topRiasecCluster:        profile.top_riasec_cluster,
    guidance:                profile.guidance && typeof profile.guidance === 'object' ? profile.guidance : {},
    marks: {
      matricPct:       Number(profile.matric_pct)      || 0,
      fscPct:          Number(profile.fsc_pct)         || 0,
      entryTestScore:  Number(profile.entry_test_score)|| 0,
    },
    targetCareer:   profile.target_career,
    goals:          profile.goals,
    certifications: profile.certifications || [],
    avatarUrl:      profile.avatar_url || profile.user_avatar,
    bio:            profile.bio,
    skills:         skills.map((s: any) => ({ name: s.name, level: s.level, category: s.category })),
    onboarded:      !!profile.onboarded_at,
    onboardedAt:    profile.onboarded_at || null,
    setupStage:     setupStageOf({ role: profile.user_role, level: education?.level ?? null, onboarded: !!profile.onboarded_at, riasec: profile.top_riasec_cluster }),
  };
}

// ── PROFILE ───────────────────────────────────────────────────────────────────
router.get('/profile', async (req: Request, res: Response) => {
  try {
    const data = await loadProfilePayload(req.user!.id);
    if (!data) return res.status(404).json({ error: 'Profile not found.' });
    res.json({ data });
  } catch (err: any) {
    console.error('GET /profile error:', err.message);
    res.status(500).json({ error: 'Failed to load profile.' });
  }
});

router.put('/profile', async (req: Request, res: Response) => {
  try {
    const uid = req.user!.id;
    const b   = req.body ?? {};
    await ensureProfileExtras();
    await query(`INSERT INTO profiles (user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING`, [uid]);

    const numOrNull = (v: unknown) => {
      if (v === undefined || v === null || v === '') return null;
      const n = Number(v);
      return Number.isFinite(n) ? n : null;
    };
    const yearOrNull = (v: unknown) => {
      const y = Number(v);
      return Number.isInteger(y) && y >= 1990 && y <= 2100 ? y : null;
    };

    // Check every field before writing anything, so a bad value never leaves a half-saved profile.
    const problem =
      ('phone' in b ? phoneProblem(b.phone) : null)
      || percentProblem(b.marks?.matricPct ?? b.matricPct ?? b.matric_pct, 'Matric percentage')
      || percentProblem(b.marks?.fscPct ?? b.fscPct ?? b.fsc_pct, 'FSc percentage')
      || passingPercentProblem(b.marks?.entryTestScore ?? b.entryTestScore ?? b.entry_test_score, 'Entry test score', 'entryTest')
      || amountProblem(b.familyMonthlyIncomePkr ?? b.family_monthly_income_pkr ?? b.monthlyIncomePkr, 'Family monthly income', 10_000_000)
      || amountProblem(b.budgetAnnualPkr ?? b.budget_annual_pkr, 'Annual budget')
      || (typeof b.firstName === 'string' && b.firstName.trim() ? nameProblem(cleanPersonName(b.firstName), 'First name') : null)
      || (typeof b.lastName === 'string' && b.lastName.trim() ? nameProblem(cleanPersonName(b.lastName), 'Last name') : null);
    if (problem) return res.status(400).json({ error: problem, code: 'PROFILE_INVALID' });
    // Marks edited on the profile must still pass for the class the student is in.
    const hasMarks = ['matricPct', 'matric_pct', 'fscPct', 'fsc_pct'].some((k) => k in b) || b.marks;
    if (hasMarks) {
      const cur = await queryOne<any>(`SELECT education_level FROM profiles WHERE user_id = $1`, [uid]);
      const failed = passProblem(cur?.education_level, {
        matricPct: b.marks?.matricPct ?? b.matricPct ?? b.matric_pct, fscPct: b.marks?.fscPct ?? b.fscPct ?? b.fsc_pct,
      });
      if (failed) return res.status(400).json({ error: failed, code: 'MARKS_BELOW_PASS' });
    }

    const sets: string[] = [];
    const vals: any[] = [uid];
    const setCol = (col: string, val: any) => { vals.push(val); sets.push(`${col} = $${vals.length}`); };

    if ('city' in b) setCol('city', str(b.city, 100));
    if ('province' in b || 'region' in b) {
      const raw = str(b.province ?? b.region, 100);
      const key = raw ? raw.toLowerCase() : '';
      const canon = ({
        punjab: 'Punjab', sindh: 'Sindh', kpk: 'KPK', kp: 'KPK',
        'khyber pakhtunkhwa': 'KPK', balochistan: 'Balochistan',
        islamabad: 'Islamabad', 'islamabad capital': 'Islamabad',
        ajk: 'AJK/GB', gb: 'AJK/GB', 'ajk/gb': 'AJK/GB',
      })[key] || raw;
      setCol('province', canon);
    }
    if ('gradeLevel' in b || 'grade_level' in b) setCol('grade_level', str(b.gradeLevel ?? b.grade_level, 100));
    if ('familyMonthlyIncomePkr' in b || 'family_monthly_income_pkr' in b || 'monthlyIncomePkr' in b) {
      setCol('family_monthly_income_pkr', numOrNull(b.familyMonthlyIncomePkr ?? b.family_monthly_income_pkr ?? b.monthlyIncomePkr));
    }
    if ('budgetAnnualPkr' in b || 'budget_annual_pkr' in b) {
      setCol('budget_annual_pkr', numOrNull(b.budgetAnnualPkr ?? b.budget_annual_pkr));
    }
    if ('preferredStream' in b || 'preferred_stream' in b || 'stream' in b) {
      const raw = str(b.preferredStream ?? b.preferred_stream ?? b.stream, 80);
      const key = raw ? raw.toLowerCase() : '';
      const stream = ({
        'pre_medical': 'FSc Pre-Medical', 'pre-medical': 'FSc Pre-Medical', 'pre medical': 'FSc Pre-Medical',
        'fsc pre-medical': 'FSc Pre-Medical', 'fsc pre medical': 'FSc Pre-Medical',
        'pre_engineering': 'FSc Pre-Engineering', 'pre-engineering': 'FSc Pre-Engineering',
        'ics (comp sci)': 'ICS', 'ics (computer science)': 'ICS',
        'commerce': 'ICom', 'icom (commerce)': 'ICom', 'i.com': 'ICom',
        'arts/fa': 'FA / Humanities', 'arts': 'FA / Humanities', fa: 'FA / Humanities',
        'science_bio': 'Science (Biology)', 'science_cs': 'Science (Computer Science)',
      })[key] || raw;
      setCol('preferred_stream', stream);
      setCol('education_stream', stream);
    }
    if ('topRiasecCluster' in b || 'top_riasec_cluster' in b) {
      setCol('top_riasec_cluster', str(b.topRiasecCluster ?? b.top_riasec_cluster, 200));
    }
    if (b.guidance && typeof b.guidance === 'object') {
      const recommendations = strList(b.guidance.recommendations, 5, 160);
      const deadlines = Array.isArray(b.guidance.deadlines)
        ? b.guidance.deadlines.slice(0, 6).map((d: any) => ({
            title: str(d?.title, 160) || '',
            date: str(d?.date, 40) || '',
            kind: d?.kind === 'application' ? 'application' : 'entry-test',
          })).filter((d: { title: string }) => d.title)
        : [];
      vals.push(JSON.stringify({
        recommendations,
        cluster: str(b.guidance.cluster, 160) || '',
        deadlines,
        updatedAt: new Date().toISOString(),
      }));
      sets.push(`guidance = $${vals.length}::jsonb`);
    }
    if (b.marks || 'matricPct' in b || 'matric_pct' in b) {
      setCol('matric_pct', numOrNull(b.marks?.matricPct ?? b.matric_pct));
    }
    if (b.marks || 'fscPct' in b || 'fsc_pct' in b) {
      setCol('fsc_pct', numOrNull(b.marks?.fscPct ?? b.fsc_pct));
    }
    if (b.marks || 'entryTestScore' in b || 'entry_test_score' in b) {
      setCol('entry_test_score', numOrNull(b.marks?.entryTestScore ?? b.entry_test_score));
    }
    if ('targetCareer' in b || 'target_career' in b) setCol('target_career', str(b.targetCareer ?? b.target_career, 200));
    if ('goals' in b) setCol('goals', str(b.goals, 2000));
    if (Array.isArray(b.certifications)) setCol('certifications', JSON.stringify(b.certifications));
    if ('bio' in b) setCol('bio', str(b.bio, 1000));
    if ('institution' in b) setCol('institution', str(b.institution, 200));
    if ('graduationYear' in b || 'graduation_year' in b) {
      setCol('graduation_year', yearOrNull(b.graduationYear ?? b.graduation_year));
    }
    if ('languages' in b) setCol('languages', JSON.stringify(strList(b.languages, 12, 40)));
    if ('interests' in b) setCol('interests', JSON.stringify(strList(b.interests, 20, 60)));
    if ('preferences' in b) {
      const row = await queryOne<any>(`SELECT preferences FROM profiles WHERE user_id = $1`, [uid]);
      const merged = { ...(row?.preferences || {}), ...cleanPreferences(b.preferences) };
      setCol('preferences', JSON.stringify(merged));
    }
    if ('mentorProfile' in b && req.user!.role === 'MENTOR') {
      setCol('mentor_profile', JSON.stringify(cleanMentorProfile(b.mentorProfile)));
    }
    // Photo: an https link (uploaded image) or '' to remove it. Kept on the account too, so
    // mentors and other pages show the same picture.
    const avatar = b.avatarUrl ?? b.avatar_url;
    let accountAvatar: string | null | undefined;
    if (typeof avatar === 'string' && /^https?:\/\//i.test(avatar) && avatar.length <= 500) {
      setCol('avatar_url', avatar);
      accountAvatar = avatar;
    } else if (avatar === '' || avatar === null) {
      setCol('avatar_url', null);
      accountAvatar = null;
    }
    if (sets.length) {
      await query(`UPDATE profiles SET ${sets.join(', ')}, updated_at = NOW() WHERE user_id = $1`, vals);
    }
    if (accountAvatar !== undefined) {
      await query('UPDATE users SET avatar_url = $2, updated_at = NOW() WHERE id = $1', [uid, accountAvatar]);
    }

    if ('phone' in b) {
      await query('UPDATE users SET phone = $2, updated_at = NOW() WHERE id = $1', [uid, str(String(b.phone ?? '').replace(/\s+/g, ' ').trim(), 50)]);
    }

    let first: string | null = null;
    let last: string | null = null;
    if (typeof b.firstName === 'string' || typeof b.lastName === 'string') {
      first = cleanPersonName(b.firstName);
      last = cleanPersonName(b.lastName);
    } else if (b.name) {
      const parts = cleanPersonName(b.name).split(/\s+/);
      first = parts[0] ?? '';
      last = parts.slice(1).join(' ');
    }
    if (first !== null && first !== '') {
      const firstErr = nameProblem(first, 'First name');
      if (firstErr) return res.status(400).json({ error: firstErr, code: 'NAME_INVALID' });
      if (last) {
        const lastErr = nameProblem(last, 'Last name');
        if (lastErr) return res.status(400).json({ error: lastErr, code: 'NAME_INVALID' });
      }
      await query('UPDATE users SET first_name=$1, last_name=$2, updated_at=NOW() WHERE id=$3', [first, last ?? '', uid]);
      if (req.user!.clerkUserId) {
        try {
          await clerkClient.users.updateUser(req.user!.clerkUserId, { firstName: first, lastName: last ?? '' });
        } catch (err: any) {
          console.error('[profile] Clerk name update failed:', err?.message);
        }
        invalidateUserCache(req.user!.clerkUserId);
      }
    }

    // The onboarding form sends completeOnboarding: true. It counts only when the class is
    // chosen and the required details are saved.
    if (b.completeOnboarding === true) {
      const row = await queryOne<any>(
        `SELECT u.first_name, p.city, p.province FROM profiles p JOIN users u ON u.id = p.user_id WHERE p.user_id = $1`, [uid]);
      const education = await loadEducation(uid).catch(() => null);
      const missing = [
        !education?.level && 'class',
        !String(row?.first_name || '').trim() && 'first name',
        !String(row?.city || '').trim() && 'city',
        !String(row?.province || '').trim() && 'province',
      ].filter(Boolean);
      if (missing.length) {
        return res.status(400).json({ error: `To finish onboarding, add your ${missing.join(', ')}.`, code: 'ONBOARDING_INCOMPLETE', missing });
      }
      await query(`UPDATE profiles SET onboarded_at = COALESCE(onboarded_at, NOW()) WHERE user_id = $1`, [uid]);
    }

    if (Array.isArray(b.skills)) {
      try {
        await replaceSkills(uid, b.skills);
      } catch (err: any) {
        console.error('[profile] skills save failed:', err?.message);
      }
    }

    if (req.user!.clerkUserId) invalidateUserCache(req.user!.clerkUserId);
    const data = await loadProfilePayload(uid);
    res.json({ success: true, message: 'Profile saved.', data });
  } catch (err: any) {
    console.error('PUT /profile error:', err.message);
    res.status(500).json({ error: 'Failed to save profile.' });
  }
});

router.get('/profile/skills', async (req: Request, res: Response) => {
  try {
    await ensureClassScopeSchema();
    const params: any[] = [req.user!.id];
    const scope = classClause(params, await requestClass(req));
    const data = await query<ProfileSkill>(
      `SELECT name, level, category FROM user_skills WHERE user_id = $1${scope} ORDER BY created_at`,
      params
    );
    res.json({ count: data.length, data });
  } catch (err: any) {
    res.status(500).json({ error: 'Failed to load skills.' });
  }
});

router.put('/profile/skills', async (req: Request, res: Response) => {
  if (!Array.isArray(req.body?.skills)) {
    return res.status(400).json({ error: 'skills must be an array.' });
  }

  try {
    const data = await replaceSkills(req.user!.id, req.body.skills);
    res.json({ success: true, count: data.length, data });
  } catch (err: any) {
    res.status(500).json({ error: 'Failed to save skills.' });
  }
});

// ── CLASS HISTORY ─────────────────────────────────────────────────────────────
// Which classes have saved work, so the client can offer "Previous classes".
router.get('/class-history', async (req: Request, res: Response) => {
  try {
    res.json({ data: await classHistory(req.user!.id) });
  } catch (err: any) {
    res.status(500).json({ error: 'Failed to load class history.' });
  }
});

// ── SUPPORT TICKETS ───────────────────────────────────────────────────────────
// Help Center requests are stored so the team can answer them from the database.
let supportTableReady: Promise<unknown> | null = null;
function ensureSupportTable() {
  if (!supportTableReady) {
    supportTableReady = pool.query(`
      CREATE TABLE IF NOT EXISTS support_tickets (
        id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id     UUID REFERENCES users(id) ON DELETE SET NULL,
        email       VARCHAR(254),
        category    VARCHAR(40) NOT NULL DEFAULT 'general',
        message     TEXT NOT NULL,
        status      VARCHAR(20) NOT NULL DEFAULT 'open',
        created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )`).catch((err) => { supportTableReady = null; throw err; });
  }
  return supportTableReady;
}

router.post('/support-tickets', async (req: Request, res: Response) => {
  try {
    const message = String(req.body?.message ?? '').trim();
    if (message.length < 10) return res.status(400).json({ error: 'Describe the problem in at least 10 characters.' });
    if (message.length > 2000) return res.status(400).json({ error: 'Keep the message under 2000 characters.' });
    const category = ['bug', 'account', 'content', 'feedback', 'general'].includes(String(req.body?.category))
      ? String(req.body.category) : 'general';
    await ensureSupportTable();
    const user = await queryOne<any>('SELECT email FROM users WHERE id = $1', [req.user!.id]);
    const row = await queryOne<any>(
      'INSERT INTO support_tickets (user_id, email, category, message) VALUES ($1, $2, $3, $4) RETURNING id, created_at',
      [req.user!.id, user?.email ?? null, category, message],
    );
    res.status(201).json({ data: { id: row.id, createdAt: row.created_at, email: user?.email ?? null } });
  } catch {
    res.status(500).json({ error: 'Could not send your request. Please try again.' });
  }
});

// ── BOOKMARKS ─────────────────────────────────────────────────────────────────
/** Bookmarks for the class being viewed (?class=…), newest first. */
async function listBookmarks(req: Request) {
  await ensureClassScopeSchema();
  const params: any[] = [req.user!.id];
  const scope = classClause(params, await requestClass(req));
  const rows = await query<any>(
    `SELECT item_id AS id, type, title, metadata, education_level AS "classLevel", created_at
     FROM bookmarks WHERE user_id = $1${scope} ORDER BY created_at DESC`,
    params
  );
  return rows.map(r => ({ id: r.id, type: r.type, title: r.title, classLevel: r.classLevel, ...r.metadata }));
}

router.get('/bookmarks', async (req: Request, res: Response) => {
  try {
    const data = await listBookmarks(req);
    res.json({ count: data.length, data });
  } catch (err: any) {
    res.status(500).json({ error: 'Failed to load bookmarks.' });
  }
});

router.post('/bookmarks', async (req: Request, res: Response) => {
  try {
    const { id, type, title, ...rest } = req.body;
    if (!id || !type || !title)
      return res.status(400).json({ error: 'id, type, and title are required.' });

    await ensureClassScopeSchema();
    await query(
      `INSERT INTO bookmarks (user_id, item_id, type, title, metadata)
       VALUES ($1,$2,$3,$4,$5) ON CONFLICT (user_id, item_id, (COALESCE(education_level, ''))) DO NOTHING`,
      [req.user!.id, id, type, title, JSON.stringify(rest)]
    );

    const data = await listBookmarks(req);
    res.json({ success: true, count: data.length, data });
  } catch (err: any) {
    res.status(500).json({ error: 'Failed to save bookmark.' });
  }
});

router.delete('/bookmarks/:itemId', async (req: Request, res: Response) => {
  try {
    await ensureClassScopeSchema();
    const params: any[] = [req.user!.id, req.params.itemId];
    const scope = classClause(params, await requestClass(req));
    await query(`DELETE FROM bookmarks WHERE user_id=$1 AND item_id=$2${scope}`, params);
    const data = await listBookmarks(req);
    res.json({ success: true, count: data.length, data });
  } catch (err: any) {
    res.status(500).json({ error: 'Failed to remove bookmark.' });
  }
});

// ── APPLICATIONS ──────────────────────────────────────────────────────────────
router.get('/applications', async (req: Request, res: Response) => {
  try {
    await ensureClassScopeSchema();
    const params: any[] = [req.user!.id];
    const scope = classClause(params, await requestClass(req));
    const rows = await query<any>(
      `SELECT id, type, title, target_name AS "targetName", status,
              to_char(applied_date,'YYYY-MM-DD') AS "appliedDate", official_url AS "officialUrl", notes,
              education_level AS "classLevel"
       FROM applications WHERE user_id=$1${scope} ORDER BY created_at DESC`,
      params
    );
    res.json({ count: rows.length, data: rows });
  } catch (err: any) {
    res.status(500).json({ error: 'Failed to load applications.' });
  }
});

router.post('/applications', async (req: Request, res: Response) => {
  try {
    const { type, title, targetName, officialUrl, notes } = req.body;
    if (!type || !title)
      return res.status(400).json({ error: 'type and title are required.' });

    // A double tap must not save the same application twice.
    const existing = await queryOne<any>(
      `SELECT id, type, title, target_name AS "targetName", status,
              to_char(applied_date,'YYYY-MM-DD') AS "appliedDate", official_url AS "officialUrl"
       FROM applications
       WHERE user_id=$1 AND LOWER(type)=LOWER($2) AND LOWER(title)=LOWER($3)
       LIMIT 1`,
      [req.user!.id, String(type), String(title)]
    );
    if (existing) return res.json({ success: true, message: 'Already submitted.', data: existing, duplicate: true });

    const row = await queryOne<any>(
      `INSERT INTO applications (user_id, type, title, target_name, official_url, notes)
       VALUES ($1,$2,$3,$4,$5,$6)
       RETURNING id, type, title, target_name AS "targetName", status,
                 to_char(applied_date,'YYYY-MM-DD') AS "appliedDate", official_url AS "officialUrl"`,
      [req.user!.id, type, title, targetName, officialUrl, notes]
    );
    res.status(201).json({ success: true, message: 'Application submitted.', data: row });
  } catch (err: any) {
    res.status(500).json({ error: 'Failed to submit application.' });
  }
});

router.put('/applications/:id', async (req: Request, res: Response) => {
  try {
    const { status, notes } = req.body;
    // Ownership: WHERE user_id=$2 ensures user can only update their own records
    const row = await queryOne<any>(
      `UPDATE applications SET status=COALESCE($1,status), notes=COALESCE($2,notes), updated_at=NOW()
       WHERE id=$3 AND user_id=$4
       RETURNING id, status, notes`,
      [status, notes, req.params.id, req.user!.id]
    );
    if (!row) return res.status(404).json({ error: 'Application not found.' });
    res.json({ success: true, data: row });
  } catch (err: any) {
    res.status(500).json({ error: 'Failed to update application.' });
  }
});

// ── QUIZ RESULTS ──────────────────────────────────────────────────────────────
router.get('/quiz-results', async (req: Request, res: Response) => {
  try {
    await ensureClassScopeSchema();
    const params: any[] = [req.user!.id];
    const scope = classClause(params, await requestClass(req));
    const rows = await query<any>(
      `SELECT id, code, top_trait AS "topTrait",
              stream_recommendation AS "streamRecommendation",
              full_scores AS "fullScores", education_level AS "classLevel",
              to_char(created_at,'YYYY-MM-DD') AS date
       FROM quiz_results WHERE user_id=$1${scope} ORDER BY created_at DESC`,
      params
    );
    res.json({ data: rows });
  } catch (err: any) {
    res.status(500).json({ error: 'Failed to load quiz results.' });
  }
});

router.post('/quiz-results', requireSetup('riasec'), async (req: Request, res: Response) => {
  try {
    const { code, topTrait, streamRecommendation, fullScores } = req.body;
    const row = await queryOne<any>(
      `INSERT INTO quiz_results (user_id, code, top_trait, stream_recommendation, full_scores)
       VALUES ($1,$2,$3,$4,$5)
       RETURNING id, code, top_trait AS "topTrait", to_char(created_at,'YYYY-MM-DD') AS date`,
      [req.user!.id, code, topTrait, streamRecommendation, JSON.stringify(fullScores || {})]
    );
    const NAMES: Record<string, string> = {
      R: 'Realistic', I: 'Investigative', A: 'Artistic', S: 'Social', E: 'Enterprising', C: 'Conventional',
    };
    const letters = String(code || '').toUpperCase().replace(/[^RIASEC]/g, '').slice(0, 3);
    const cluster = letters
      ? `${letters} - ${letters.split('').map((l) => NAMES[l] || l).join(', ')}`
      : String(topTrait || '').slice(0, 160);
    if (cluster) {
      await query(
        `INSERT INTO profiles (user_id, top_riasec_cluster) VALUES ($1, $2)
         ON CONFLICT (user_id) DO UPDATE SET top_riasec_cluster = $2, updated_at = NOW()`,
        [req.user!.id, cluster]
      );
    }
    res.status(201).json({ success: true, data: { ...row, topRiasecCluster: cluster } });
  } catch (err: any) {
    res.status(500).json({ error: 'Failed to save quiz result.' });
  }
});

export { router as userRouter };
