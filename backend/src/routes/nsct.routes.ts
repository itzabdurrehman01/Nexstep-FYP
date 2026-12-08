/**
 * HEC National Skill Competency Test (NSCT) for BS computing students.
 *
 *   GET  /api/nsct/info       — schedule, where it is held, format and syllabus (public)
 *   POST /api/nsct/mock       — a fresh Gemini mock test: 25–50 random MCQs for one programme / subject
 *   POST /api/nsct/attempts   — save a finished mock test
 *   GET  /api/nsct/attempts   — the student's recent mock tests
 *
 * Facts come from HEC's "NSCT 2027 – Framework, Design and Specification" and HEC's announcement
 * of the January 2027 sitting; each item carries its source so students can check it.
 */
import { Router, Request, Response, NextFunction } from 'express';
import { requireAuth } from './auth.middleware.js';
import { query } from './db.js';
import { NSCT_CORE, NSCT_PROGRAMMES, type NsctCourse } from '../data/nsctSyllabus.js';

export type NsctDeps = {
  generate: (prompt: string) => Promise<string>;
  geminiEnabled: () => boolean;
  aiLimiter?: (req: Request, res: Response, next: NextFunction) => void;
  aiQuota?: (req: Request, res: Response, next: NextFunction) => void;
};

const FRAMEWORK_URL = 'https://www.hec.gov.pk/english/HECAnnouncements/Documents/NSCT/NSCT%202027%20-%20%20Framework%2c%20Design%20and%20Specification.pdf';
const PORTAL_URL = 'https://nsct.hec.gov.pk';

/** Schedule and logistics. Dates are ISO (Pakistan time). */
export const NSCT_INFO = {
  name: 'National Skill Competency Test (NSCT)',
  conductedBy: 'Higher Education Commission (HEC), Pakistan',
  portalUrl: PORTAL_URL,
  frameworkUrl: FRAMEWORK_URL,
  sittings: [
    {
      id: 'jan-2027', title: 'January 2027 — main sitting', startDate: '2027-01-23', endDate: '2027-01-24', status: 'announced',
      note: 'Mandatory for every BS computing student in the 7th or 8th semester.',
      sourceLabel: 'HEC announcement (reported by TechJuice and Result.pk)', sourceUrl: 'https://www.result.pk/educom/hec-announces-nsct-2027-test-pattern-for-cs-and-it-students-65208.htm',
    },
    {
      id: 'second-2027', title: 'Second sitting — later in 2027', startDate: null, endDate: null, status: 'expected',
      note: 'Optional, for students who want to improve their score. HEC has not announced the dates yet.',
      sourceLabel: 'HEC NSCT 2027 Framework, section 1.3', sourceUrl: FRAMEWORK_URL,
    },
    {
      id: 'apr-2026', title: 'April 2026 — first NSCT', startDate: '2026-04-04', endDate: '2026-04-05', status: 'held',
      note: 'About 33,000 students took the first test (HEC NSCT 2027 Framework, section 1).',
      sourceLabel: 'Dates as reported by Momentum Pakistan', sourceUrl: 'https://www.momentumpakistan.com/blog/urgent-hec-announcement-national-skill-competency-test-registration-closes-march-20-for-it-students-2026-03-13-00-01-27-scrmgadolo-89789',
    },
  ],
  where: [
    'Computer-based test (CBT) at HEC test centres across Pakistan.',
    'Your exact centre, date and time are printed on your admit card on the NSCT portal.',
    'Universities register students through their NSCT focal person; your BS programme is fixed at registration.',
  ],
  eligibility: 'BS computing students in the 7th or 8th semester (CS, SE, AI, DS, Cyber Security, Bioinformatics, IS, Multimedia & Gaming, IT, Computer Engineering), at university campuses, constituent and affiliated colleges.',
  format: {
    totalTime: '2 hours 30 minutes in one sitting',
    partA: 'Part A — multiple-choice questions, 2 hours, about 50–70 questions, four options, one correct, equal marks, no negative marking.',
    sections: 'Section I: 10 Computing Core courses (75% of Part A, 10% each). Section II: 3 Domain Core courses of your own BS programme (25% of Part A).',
    partB: 'Part B — AI prompt-writing task, 30 minutes, 300–600 words, marked out of 100 separately. No internet or AI tools.',
    rules: 'Code questions use only C/C++, Java, Python and standard SQL. Calculators are not allowed.',
  },
};

const CORE_SHARE = 0.75;
const MIN_Q = 25;
const MAX_Q = 50;
const BATCH = 10; // questions per Gemini call

type Plan = { course: NsctCourse; section: 'core' | 'domain'; n: number }[];

const randInt = (lo: number, hi: number) => lo + Math.floor(Math.random() * (hi - lo + 1));
const shuffle = <T>(a: T[]) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/** Spread n questions over courses as evenly as possible, extra ones to random courses. */
function spread(courses: NsctCourse[], n: number, section: 'core' | 'domain'): Plan {
  const base = Math.floor(n / courses.length);
  const extra = shuffle(courses.map((_, i) => i)).slice(0, n - base * courses.length);
  return courses.map((course, i) => ({ course, section, n: base + (extra.includes(i) ? 1 : 0) })).filter((p) => p.n > 0);
}

/** Which courses the mock covers, and how many questions each. Mirrors the HEC blueprint for a full mock. */
export function buildPlan(programmeCode: string, subject: string, count: number): Plan | null {
  const prog = NSCT_PROGRAMMES.find((p) => p.code === programmeCode);
  if (!prog) return null;
  if (subject === 'full') {
    const core = Math.round(count * CORE_SHARE);
    return [...spread(NSCT_CORE, core, 'core'), ...spread(prog.domain, count - core, 'domain')];
  }
  if (subject === 'core') return spread(NSCT_CORE, count, 'core');
  if (subject === 'domain') return spread(prog.domain, count, 'domain');
  const one = NSCT_CORE.find((c) => c.name === subject);
  if (one) return [{ course: one, section: 'core', n: count }];
  const dom = prog.domain.find((c) => c.name === subject);
  if (dom) return [{ course: dom, section: 'domain', n: count }];
  return null;
}

export function prompt(programme: string, items: Plan): string {
  const list = items.map((p) => `- ${p.n} question(s) on "${p.course.name}". Syllabus: ${p.course.topics}`).join('\n');
  return `You write practice questions for Pakistan's HEC National Skill Competency Test (NSCT) for a ${programme} student in the 7th/8th semester.
Write exactly these multiple-choice questions:
${list}

Rules (from the HEC NSCT framework):
- Single best answer, exactly four options, exactly one correct.
- Test fundamentals applied to realistic work situations (finding a defect, estimating load, choosing a design, checking AI-generated code or queries). Prefer Pakistani or industry context.
- Code only in C/C++, Java, Python or standard SQL. No calculator needed. Assume 64-bit: int 4 bytes, double 8, pointer 8.
- Mix difficulty: some recall, mostly apply/analyse.
- Wrong options must be plausible. Do not use "all of the above" or "none of the above".
- Each question must be different. Keep each question under 90 words.

Return ONLY a JSON array, no markdown, each item:
{"course":"<course name exactly as given>","question":"...","options":["...","...","...","..."],"answer":<0-3>,"explanation":"one or two sentences why the answer is right"}`;
}

type Mcq = { id: string; course: string; section: 'core' | 'domain'; question: string; options: string[]; answer: number; explanation: string };

export function parseMcqs(text: string, items: Plan): Omit<Mcq, 'id'>[] {
  const start = text.indexOf('['); const end = text.lastIndexOf(']');
  if (start < 0 || end <= start) return [];
  let raw: any[];
  try { raw = JSON.parse(text.slice(start, end + 1)); } catch { return []; }
  const names = new Map(items.map((p) => [p.course.name.toLowerCase(), p]));
  const out: Omit<Mcq, 'id'>[] = [];
  for (const q of Array.isArray(raw) ? raw : []) {
    const opts = Array.isArray(q?.options) ? q.options.map((o: any) => String(o ?? '').trim()) : [];
    const ans = Number(q?.answer);
    const question = String(q?.question ?? '').trim();
    if (!question || opts.length !== 4 || opts.some((o: string) => !o) || new Set(opts).size !== 4 || !Number.isInteger(ans) || ans < 0 || ans > 3) continue;
    const plan = names.get(String(q?.course ?? '').toLowerCase()) || (items.length === 1 ? items[0] : null);
    if (!plan) continue;
    // Shuffle the options so the right answer is not always in the same place.
    const order = shuffle([0, 1, 2, 3]);
    out.push({
      course: plan.course.name, section: plan.section, question,
      options: order.map((i) => opts[i]), answer: order.indexOf(ans),
      explanation: String(q?.explanation ?? '').trim(),
    });
  }
  return out;
}

/** Splits the plan into Gemini calls of about BATCH questions each. */
export function batches(plan: Plan): Plan[] {
  const out: Plan[] = []; let cur: Plan = []; let size = 0;
  for (const p of plan) {
    let left = p.n;
    while (left > 0) {
      const take = Math.min(left, BATCH - size);
      cur.push({ ...p, n: take }); size += take; left -= take;
      if (size >= BATCH) { out.push(cur); cur = []; size = 0; }
    }
  }
  if (cur.length) out.push(cur);
  return out;
}

async function ensureTable() {
  await query(`CREATE TABLE IF NOT EXISTS nsct_attempts (
    id BIGSERIAL PRIMARY KEY,
    user_id TEXT NOT NULL,
    programme TEXT NOT NULL,
    subject TEXT NOT NULL,
    total INT NOT NULL,
    correct INT NOT NULL,
    by_course JSONB NOT NULL DEFAULT '[]',
    seconds INT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`);
  await query(`CREATE INDEX IF NOT EXISTS nsct_attempts_user_idx ON nsct_attempts (user_id, created_at DESC)`);
}
let tableReady: Promise<void> | null = null;
const table = () => (tableReady ??= ensureTable().catch((e) => { tableReady = null; throw e; }));

export function createNsctRouter(deps: NsctDeps) {
  const router = Router();
  const limit = deps.aiLimiter || ((_req: Request, _res: Response, next: NextFunction) => next());
  const quota = deps.aiQuota || ((_req: Request, _res: Response, next: NextFunction) => next());

  router.get('/info', (_req, res) => {
    res.json({
      data: {
        ...NSCT_INFO,
        core: NSCT_CORE.map((c) => ({ name: c.name, topics: c.topics })),
        programmes: NSCT_PROGRAMMES.map((p) => ({ code: p.code, name: p.name, domain: p.domain.map((c) => ({ name: c.name, topics: c.topics })) })),
        mock: { minQuestions: MIN_Q, maxQuestions: MAX_Q, aiEnabled: deps.geminiEnabled() },
      },
    });
  });

  router.post('/mock', requireAuth(), limit, quota, async (req, res) => {
    const programme = String(req.body?.programme ?? '').trim().toUpperCase();
    const subject = String(req.body?.subject ?? 'full').trim() || 'full';
    const count = randInt(MIN_Q, MAX_Q);
    const plan = buildPlan(programme, subject, count);
    if (!plan) return res.status(400).json({ error: 'Choose a BS programme and a subject from the list.' });
    if (!deps.geminiEnabled()) return res.status(503).json({ error: 'The AI question generator is offline right now. Please try again in a few minutes.', code: 'AI_UNAVAILABLE' });
    const progName = NSCT_PROGRAMMES.find((p) => p.code === programme)!.name;
    try {
      const parts = batches(plan);
      const results: Omit<Mcq, 'id'>[][] = [];
      // All batches at once (at most 5 for 50 questions), so even a long test takes ~20-30 seconds.
      // A batch that fails or comes back short is asked again once, but only while there is still
      // time left inside the 60-second server limit.
      const startedAt = Date.now();
      const RETRY_BEFORE_MS = 28_000;
      const runBatch = async (items: Plan) => {
        const want = items.reduce((s, p) => s + p.n, 0);
        let best: Omit<Mcq, 'id'>[] = [];
        for (let attempt = 0; attempt < 2; attempt += 1) {
          if (attempt > 0 && Date.now() - startedAt > RETRY_BEFORE_MS) break;
          try {
            const got = parseMcqs(await deps.generate(prompt(progName, items)), items);
            if (got.length > best.length) best = got;
          } catch { /* try again below if there is time */ }
          if (best.length >= want) break;
        }
        return best.slice(0, want);
      };
      for (let i = 0; i < parts.length; i += 5) {
        results.push(...(await Promise.all(parts.slice(i, i + 5).map(runBatch))));
      }
      // Keep the blueprint order: Section I course by course, then Section II.
      const seen = new Set<string>();
      const order = new Map(plan.map((p, i) => [p.course.name, i]));
      const mcqs = results.flat()
        .filter((q) => { const k = q.question.toLowerCase().slice(0, 80); if (seen.has(k)) return false; seen.add(k); return true; })
        .sort((a, b) => (order.get(a.course) ?? 0) - (order.get(b.course) ?? 0))
        .slice(0, count)
        .map((q, i) => ({ id: `q${i + 1}`, ...q }));
      if (mcqs.length < Math.min(MIN_Q, count) * 0.6) {
        return res.status(503).json({ error: 'The AI could not write enough questions this time. Please try again.', code: 'AI_TEMPORARILY_UNAVAILABLE' });
      }
      res.json({
        data: {
          programme, programmeName: progName, subject, count: mcqs.length,
          // HEC gives 2 hours for about 50–70 questions: roughly 2 minutes each.
          minutes: Math.max(10, Math.round(mcqs.length * 2)),
          questions: mcqs, source: 'gemini',
        },
      });
    } catch (err: any) {
      console.error('[nsct] mock', err?.message);
      res.status(503).json({ error: 'The AI could not write the test right now. Please try again.', code: 'AI_TEMPORARILY_UNAVAILABLE' });
    }
  });

  router.post('/attempts', requireAuth(), async (req, res) => {
    const b = req.body || {};
    const total = Math.round(Number(b.total)); const correct = Math.round(Number(b.correct));
    if (!Number.isFinite(total) || total < 1 || total > 100 || !Number.isFinite(correct) || correct < 0 || correct > total) {
      return res.status(400).json({ error: 'Invalid result.' });
    }
    const byCourse = Array.isArray(b.byCourse) ? b.byCourse.slice(0, 20).map((c: any) => ({
      course: String(c?.course ?? '').slice(0, 80), total: Math.max(0, Math.round(Number(c?.total) || 0)), correct: Math.max(0, Math.round(Number(c?.correct) || 0)),
    })) : [];
    try {
      await table();
      const [row] = await query<any>(
        `INSERT INTO nsct_attempts (user_id, programme, subject, total, correct, by_course, seconds)
         VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id, created_at`,
        [req.user!.id, String(b.programme ?? '').slice(0, 8), String(b.subject ?? 'full').slice(0, 80), total, correct, JSON.stringify(byCourse), Number.isFinite(Number(b.seconds)) ? Math.round(Number(b.seconds)) : null],
      );
      res.json({ data: { id: row.id, createdAt: row.created_at } });
    } catch (err: any) {
      console.error('[nsct] save attempt', err?.message);
      res.status(500).json({ error: 'Could not save your result.' });
    }
  });

  router.get('/attempts', requireAuth(), async (req, res) => {
    try {
      await table();
      const rows = await query<any>(
        `SELECT id, programme, subject, total, correct, by_course, seconds, created_at FROM nsct_attempts
          WHERE user_id = $1 ORDER BY created_at DESC LIMIT 20`, [req.user!.id]);
      res.json({ data: rows.map((r) => ({ id: r.id, programme: r.programme, subject: r.subject, total: r.total, correct: r.correct, byCourse: r.by_course, seconds: r.seconds, createdAt: r.created_at })) });
    } catch (err: any) {
      console.error('[nsct] attempts', err?.message);
      res.status(500).json({ error: 'Could not load your past tests.' });
    }
  });

  return router;
}
