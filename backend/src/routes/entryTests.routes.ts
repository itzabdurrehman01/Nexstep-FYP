/**
 * src/routes/entryTests.routes.ts
 * Entry test prep, mock sessions, merit cutoffs, progress, forum, notifications.
 *
 * Public:
 *   GET  /api/entry-test/questions        — questions (filter by test_type, subject)
 *   GET  /api/merit-cutoffs               — merit cutoffs (filter by program, year)
 *   GET  /api/merit-lists                 — merit grouped by institution (type, search, program)
 *   POST /api/merit-cutoffs/calculator    — "Will I get in?" calculator
 *
 * Authenticated:
 *   POST /api/mock-test/start             — start a new mock test session
 *   POST /api/mock-test/:sessionId/answer — submit an answer
 *   POST /api/mock-test/:sessionId/finish — finish session, calculate score
 *   GET  /api/mock-test/history           — user's past sessions (current class)
 *   GET  /api/mock-test/options           — tests for the student's class and group
 *
 *   GET  /api/progress                    — user's progress snapshot
 *   POST /api/progress/snapshot           — save a progress snapshot
 *
 *   GET  /api/forum/posts                 — list posts (paginated)
 *   POST /api/forum/posts                 — create post
 *   GET  /api/forum/posts/:id             — single post with replies
 *   POST /api/forum/posts/:id/reply       — add reply
 *   POST /api/forum/posts/:id/vote        — like a post (one like per user)
 *   DELETE /api/forum/posts/:id/vote      — remove your like
 *   DELETE /api/forum/posts/:id           — delete your own post (and its replies)
 *   DELETE /api/forum/replies/:id         — delete your own reply
 *   PUT  /api/forum/posts/:id/solve       — mark post solved (owner only)
 *
 *   GET  /api/notifications               — user's notifications
 *   POST /api/notifications/:id/read      — mark one as read
 *   POST /api/notifications/read-all      — mark all as read
 */
import { Router, Request, Response } from 'express';
import { pool, query, queryOne } from './db.js';
import { requireAuth, optionalAuth } from './auth.middleware.js';
import { isLevel } from './education.routes.js';
import { classClause, ensureClassScopeSchema, requestClass } from '../services/classScope.js';
import { entryTestsFor, placementOption, placementTestId, PLACEMENT_SIZE } from '../data/mockTests.js';
import { SERVED } from '../services/aiQuestionBank.js';
import { liveModel } from '../ml/trainers.js';
import { expectedScore, pickAdaptive, type IrtParams } from '../ml/irtModel.js';
import { aggregateFor, canonicalProgram, chanceFor, ensureMeritSchema, institutionType, rowWeights } from '../services/merit.service.js';
import { entryTestKindForProgramme, passingPercentProblem, passResult } from '../utils/accountValidation.js';

export const entryTestsRouter = Router();
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const isUuid = (value: string) => UUID_PATTERN.test(value);

function boundedNumber(value: unknown, minimum: number, maximum: number, fallback = 0) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(maximum, Math.max(minimum, parsed));
}

// ════════════════════════════════════════════════════════════
// ENTRY TEST QUESTIONS (public)
// ════════════════════════════════════════════════════════════

entryTestsRouter.get('/entry-test/questions', async (req: Request, res: Response) => {
  try {
    const testType = (req.query.test_type || '').toString().toUpperCase();
    const subject  = (req.query.subject  || '').toString();
    const diff     = (req.query.difficulty || '').toString();
    const limit    = Math.min(50, Number(req.query.limit) || 20);
    const params: any[] = [];
    let where = `WHERE ${SERVED}`; // AI-written questions (and starting-test questions not yet replaced)
    if (testType) { params.push(testType); where += ` AND test_type = $${params.length}`; }
    if (subject)  { params.push(subject);  where += ` AND LOWER(subject) = LOWER($${params.length})`; }
    if (diff)     { params.push(diff);     where += ` AND LOWER(difficulty) = LOWER($${params.length})`; }
    params.push(limit);
    const rows = await query<any>(`SELECT * FROM entry_test_questions ${where} ORDER BY RANDOM() LIMIT $${params.length}`, params);
    // Don't expose correct answer in list — only expose per-session
    const safe = rows.map(q => ({ ...q, correct: undefined }));
    res.json({ data: safe, total: safe.length });
  } catch (err: any) {
    { console.error('[api]', 'Failed to fetch questions', err?.message); res.status(500).json({ error: 'Failed to fetch questions' }); }
  }
});

// ════════════════════════════════════════════════════════════
// MERIT CUTOFFS (public)
// ════════════════════════════════════════════════════════════

/** 0–100, or null when blank / not a number. */
const markOrNull = (v: unknown) => {
  if (v === undefined || v === null || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 && n <= 100 ? n : null;
};

entryTestsRouter.get('/merit-cutoffs', async (req: Request, res: Response) => {
  try {
    await ensureMeritSchema();
    const program = (req.query.program || '').toString().toLowerCase();
    const year    = (req.query.year    || '').toString();
    const params: any[] = [];
    let where = 'WHERE 1=1';
    if (req.query.type) { params.push(institutionType(req.query.type)); where += ` AND institution_type = $${params.length}`; }
    if (program) { params.push(`%${program}%`); where += ` AND LOWER(program_name) LIKE $${params.length}`; }
    if (year)    { params.push(year); where += ` AND academic_year = $${params.length}`; }
    const rows = await query<any>(`SELECT * FROM merit_cutoffs ${where} ORDER BY merit_pct DESC`, params);
    res.json({ data: rows, total: rows.length });
  } catch (err: any) {
    { console.error('[api]', 'Failed to fetch merit cutoffs', err?.message); res.status(500).json({ error: 'Failed to fetch merit cutoffs' }); }
  }
});

/**
 * Merit lists grouped by institution: each institution once, each programme once with its
 * latest merit and the year before. Filters: type, search (institution or city), program.
 */
entryTestsRouter.get('/merit-lists', async (req: Request, res: Response) => {
  try {
    await ensureMeritSchema();
    const type = institutionType(req.query.type);
    const search = String(req.query.search || '').trim().toLowerCase().slice(0, 100);
    const program = String(req.query.program || '').trim().toLowerCase().slice(0, 150);
    const params: any[] = [type];
    let where = 'WHERE institution_type = $1';
    if (search) { params.push(`%${search}%`); where += ` AND (LOWER(university_name) LIKE $${params.length} OR LOWER(COALESCE(city, '')) LIKE $${params.length})`; }
    if (program) { params.push(`%${program}%`); where += ` AND LOWER(program_name) LIKE $${params.length}`; }
    const rows = await query<any>(
      `SELECT * FROM merit_cutoffs ${where} ORDER BY LOWER(university_name), LOWER(program_name), academic_year DESC`, params);

    const institutions = new Map<string, any>();
    for (const r of rows) {
      const key = r.university_name.toLowerCase();
      if (!institutions.has(key)) institutions.set(key, { name: r.university_name, universityId: r.university_id || null, type, city: r.city || null, programs: new Map<string, any>() });
      const inst = institutions.get(key);
      if (!inst.city && r.city) inst.city = r.city;
      if (!inst.universityId && r.university_id) inst.universityId = r.university_id;
      const pk = r.program_name.toLowerCase();
      const merit = { academicYear: r.academic_year, meritPct: Number(r.merit_pct) };
      const existing = inst.programs.get(pk);
      if (!existing) {
        const w = rowWeights(r);
        inst.programs.set(pk, {
          programName: r.program_name, entryTest: r.entry_test || null,
          weights: { matric: w.matric, inter: w.inter, test: w.test },
          latest: merit, previous: null, history: [merit],
          estimate: r.is_sample === true, sourceUrl: r.source_url || null,
        });
      } else {
        if (!existing.previous) existing.previous = merit;
        if (existing.history.length < 6) existing.history.push(merit);
      }
    }
    const data = [...institutions.values()].map((i) => ({
      ...i,
      programs: [...i.programs.values()].sort((a: any, b: any) => a.programName.localeCompare(b.programName)),
    }));
    const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 60));
    res.json({ type, data: data.slice(0, limit), total: data.length });
  } catch (err: any) {
    console.error('[api] merit lists', err?.message);
    res.status(500).json({ error: 'Could not load merit lists.' });
  }
});

entryTestsRouter.post('/merit-cutoffs/calculator', async (req: Request, res: Response) => {
  try {
    await ensureMeritSchema();
    const { programKeyword } = req.body ?? {};
    const type = institutionType(req.body?.institutionType);
    const marks = {
      matricPct: markOrNull(req.body?.matricPct),
      fscPct: markOrNull(req.body?.fscPct),
      testPct: markOrNull(req.body?.entryTestScore ?? req.body?.testPct),
    };
    if (marks.matricPct == null && marks.fscPct == null && marks.testPct == null) {
      return res.status(400).json({ error: 'Enter your marks (0–100) first.' });
    }
    const prog = canonicalProgram(programKeyword);
    if (!prog) return res.status(400).json({ error: 'Choose a programme.' });
    const failed = (marks.matricPct != null ? passingPercentProblem(marks.matricPct, 'Matric') : null)
      || (marks.fscPct != null ? passingPercentProblem(marks.fscPct, 'FSc', type === 'university' ? 'fscUniversity' : 'fsc') : null)
      || (marks.testPct != null ? passingPercentProblem(marks.testPct, 'Entry test score', entryTestKindForProgramme(prog)) : null);
    if (failed) return res.status(400).json({ error: failed, code: 'MARKS_BELOW_PASS' });
    // "latest" (or blank) = each institution's most recent merit.
    const yr = String(req.body?.year || 'latest').trim();
    const latest = !yr || yr === 'latest';

    // One entry per institution: exact programme first, then a looser match.
    const pick = async (exact: boolean) => query<any>(
      `SELECT DISTINCT ON (LOWER(university_name)) * FROM merit_cutoffs
       WHERE institution_type = $1 AND ${exact ? 'LOWER(program_name) = LOWER($2)' : 'LOWER(program_name) LIKE $2'}
         ${latest ? '' : 'AND academic_year = $3'}
       ORDER BY LOWER(university_name), academic_year DESC, LENGTH(program_name) ASC`,
      latest ? [type, exact ? prog : `%${prog.toLowerCase()}%`] : [type, exact ? prog : `%${prog.toLowerCase()}%`, yr]);
    let cutoffs = await pick(true);
    if (!cutoffs.length) cutoffs = await pick(false);

    if (!cutoffs.length) {
      return res.json({
        aggregate: null, results: [], programSearched: prog, year: latest ? 'latest' : yr, institutionType: type,
        message: `No merit has been published for "${prog}"${latest ? '' : ` in ${yr}`} yet.`,
      });
    }

    const results = cutoffs.map((c: any) => {
      const { aggregate, weights, missing } = aggregateFor(c, marks);
      const cutoff = Number(c.merit_pct);
      const gap = aggregate == null ? null : Math.round((aggregate - cutoff) * 100) / 100;
      return {
        universityName: c.university_name,
        institutionName: c.university_name,
        institutionType: type,
        city:           c.city || null,
        programName:    c.program_name,
        academicYear:   c.academic_year,
        meritCutoff:    cutoff,
        yourAggregate:  aggregate,
        gap,
        chance:         gap == null ? 'NEEDS_INPUT' : chanceFor(gap),
        needs:          missing,
        weights,
        // Older clients read these two.
        fscWeight:      weights.inter,
        testWeight:     weights.test,
        entryTest:      c.entry_test || null,
        sourceUrl:      c.source_url || null,
        estimate:       !!c.is_sample,
      };
    });

    const order: Record<string, number> = { LIKELY: 0, BORDERLINE: 1, UNLIKELY: 2, VERY_UNLIKELY: 3, NEEDS_INPUT: 4 };
    results.sort((a: any, b: any) => (order[a.chance] - order[b.chance]) || ((b.gap ?? -999) - (a.gap ?? -999)));

    res.json({
      yourMatricPct:    marks.matricPct,
      yourFscPct:       marks.fscPct,
      yourTestScore:    marks.testPct,
      programSearched:  prog,
      institutionType:  type,
      year:             latest ? 'latest' : yr,
      results,
    });
  } catch (err: any) {
    { console.error('[api]', 'Calculator failed', err?.message); res.status(500).json({ error: 'Calculator failed' }); }
  }
});

// ════════════════════════════════════════════════════════════
// MOCK TEST SESSIONS (authenticated)
// ════════════════════════════════════════════════════════════

entryTestsRouter.post('/mock-test/start', requireAuth(), async (req: Request, res: Response) => {
  try {
    const { testType, subject, questionCount = 20 } = req.body;
    if (!testType) return res.status(400).json({ error: 'testType is required' });
    const uid = req.user!.id;
    const count = Math.min(50, Math.max(5, Number(questionCount)));

    // Fetch random questions (with answers — returned to client for this session)
    const params: any[] = [testType.toUpperCase(), count];
    let whereSubj = '';
    if (subject) { params.push(subject); whereSubj = `AND LOWER(subject) = LOWER($${params.length})`; }
    let questions = await query<any>(
      // AI-written, answer-checked questions (and any starting-test questions not yet replaced).
      `SELECT * FROM entry_test_questions WHERE test_type=$1 AND ${SERVED} ${whereSubj} ORDER BY RANDOM() LIMIT $2`,
      params
    );
    // Adaptive: with a trained IRT model that knows this student's ability on this test, pick questions
    // near their level (where a test learns most); otherwise the random draw above stands.
    const irt = await liveModel<IrtParams>('irt-ability');
    const theta = irt?.params.ability[`${uid}|${String(testType).toUpperCase()}`];
    let adaptive = false;
    if (irt && theta !== undefined) {
      const poolRows = await query<any>(
        `SELECT * FROM entry_test_questions WHERE test_type=$1 AND ${SERVED} ${subject ? 'AND LOWER(subject) = LOWER($2)' : ''} ORDER BY RANDOM() LIMIT 400`,
        subject ? [params[0], subject] : [params[0]]);
      if (poolRows.length > count) { questions = pickAdaptive(poolRows.map((q) => ({ ...q, id: String(q.id) })), count, theta, irt.params.difficulty); adaptive = true; }
    }
    if (!questions.length) {
      return res.status(404).json({ error: `No questions found for ${testType}${subject ? ' / ' + subject : ''}` });
    }

    // Create session
    const session = await queryOne<any>(
      `INSERT INTO mock_test_sessions (user_id, test_type, subject_filter, total_questions)
       VALUES ($1,$2,$3,$4) RETURNING *`,
      [uid, testType.toUpperCase(), subject || null, questions.length]
    );

    res.json({
      sessionId:      session!.id,
      testType:       session!.test_type,
      totalQuestions: questions.length,
      adaptive,
      questions:      questions.map((q: any) => ({
        id:       q.id,
        subject:  q.subject,
        difficulty: q.difficulty,
        question: q.question,
        options:  { A: q.option_a, B: q.option_b, C: q.option_c, D: q.option_d },
        chapter:  q.chapter,
        source:   q.source === 'gemini' ? 'ai' : 'nexstep', // shown as "AI-generated · past-paper style"
        marks:    q.marks,
        negativeMark: q.negative_marks,
      })),
    });
  } catch (err: any) {
    { console.error('[api]', 'Could not start test session', err?.message); res.status(500).json({ error: 'Could not start test session' }); }
  }
});

// ── POST /api/mock-test/:sessionId/answer ────────────────────────────────────
// Save a draft answer without exposing correctness before the student finishes.
entryTestsRouter.post('/mock-test/:sessionId/answer', requireAuth(), async (req: Request, res: Response) => {
  try {
    const { sessionId } = req.params;
    const { questionId, chosen = null, timeSecs = null } = req.body;
    if (!isUuid(sessionId) || !isUuid(String(questionId || '')))
      return res.status(404).json({ error: 'Test session or question not found.' });
    if (chosen !== null && !['A', 'B', 'C', 'D'].includes(String(chosen).toUpperCase()))
      return res.status(400).json({ error: 'chosen must be A, B, C, D, or null.' });

    const session = await queryOne<any>(
      'SELECT id, test_type, completed_at FROM mock_test_sessions WHERE id=$1 AND user_id=$2',
      [sessionId, req.user!.id]
    );
    if (!session || session.completed_at) return res.status(404).json({ error: 'Active test session not found.' });

    const question = await queryOne<any>(
      'SELECT id FROM entry_test_questions WHERE id=$1 AND test_type=$2',
      [questionId, session.test_type]
    );
    if (!question) return res.status(404).json({ error: 'Question not found for this test.' });

    await pool.query('DELETE FROM mock_test_answers WHERE session_id=$1 AND question_id=$2', [sessionId, questionId]);
    await pool.query(
      'INSERT INTO mock_test_answers (session_id, question_id, chosen, is_correct, time_secs) VALUES ($1,$2,$3,FALSE,$4)',
      [sessionId, questionId, chosen === null ? null : String(chosen).toUpperCase(), boundedNumber(timeSecs, 0, 14400, 0) || null]
    );
    res.json({ success: true, message: 'Answer saved.' });
  } catch (err: any) {
    { console.error('[api]', 'Could not save answer.', err?.message); res.status(500).json({ error: 'Could not save answer.' }); }
  }
});

entryTestsRouter.post('/mock-test/:sessionId/finish', requireAuth(), async (req: Request, res: Response) => {
  try {
    const { sessionId } = req.params;
    const { answers, timeTakenSecs } = req.body;
    // answers: Array<{ questionId: string; chosen: 'A'|'B'|'C'|'D'|null }>
    if (!Array.isArray(answers)) return res.status(400).json({ error: 'answers array required' });

    const uid = req.user!.id;
    const session = await queryOne<any>(`SELECT * FROM mock_test_sessions WHERE id=$1 AND user_id=$2`, [sessionId, uid]);
    if (!session) return res.status(404).json({ error: 'Session not found' });
    if (session.completed_at) {
      const done = passResult(session.score_pct, session.test_type);
      return res.json({ message: 'Already completed', score: session.score_pct, scorePct: session.score_pct, passMark: done.passMark, passed: done.passed });
    }

    await pool.query('DELETE FROM mock_test_answers WHERE session_id=$1', [sessionId]);

    let correct = 0, incorrect = 0, skipped = 0;
    const answerRows: any[] = [];

    for (const ans of answers) {
      const q = await queryOne<any>(`SELECT correct, marks, negative_marks FROM entry_test_questions WHERE id=$1`, [ans.questionId]);
      if (!q) continue;
      const chosen = ans.chosen ? ans.chosen.toUpperCase() : null;
      let isCorrect = false;
      if (!chosen) { skipped++; }
      else if (chosen === q.correct) { correct++; isCorrect = true; }
      else { incorrect++; }
      answerRows.push({ session_id: sessionId, question_id: ans.questionId, chosen, is_correct: isCorrect });
    }

    // Bulk insert answers
    for (const ar of answerRows) {
      await pool.query(
        `INSERT INTO mock_test_answers (session_id,question_id,chosen,is_correct) VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING`,
        [ar.session_id, ar.question_id, ar.chosen, ar.is_correct]
      );
    }

    const total = session.total_questions || 1;
    const scorePct = Math.round((correct / total) * 100);

    await pool.query(
      `UPDATE mock_test_sessions SET correct=$1,incorrect=$2,skipped=$3,score_pct=$4,time_taken_secs=$5,completed_at=NOW() WHERE id=$6`,
      [correct, incorrect, skipped, scorePct, timeTakenSecs || null, sessionId]
    );

    const outcome = passResult(scorePct, session.test_type);
    const advice = scorePct >= 70 ? 'Excellent! Above merit benchmark.' : outcome.passed ? 'Passed — keep practising to reach the 70% merit benchmark.' : 'Needs improvement. Review weak chapters.';
    res.json({ correct, incorrect, skipped, total, scorePct, passMark: outcome.passMark, passed: outcome.passed,
      message: advice });
  } catch (err: any) {
    { console.error('[api]', 'Could not finish session', err?.message); res.status(500).json({ error: 'Could not finish session' }); }
  }
});

// ── POST /api/progress/snapshot ──────────────────────────────────────────────
// Supports an explicit client-side snapshot in addition to the live snapshot
// generated by GET /api/progress.
entryTestsRouter.post('/progress/snapshot', requireAuth(), async (req: Request, res: Response) => {
  try {
    const value = req.body || {};
    const snapshot = {
      skillsCount: boundedNumber(value.skillsCount, 0, 10000),
      coursesEnrolled: boundedNumber(value.coursesEnrolled, 0, 10000),
      applicationsCount: boundedNumber(value.applicationsCount, 0, 10000),
      roadmapPct: boundedNumber(value.roadmapPct, 0, 100),
      interviewSessions: boundedNumber(value.interviewSessions, 0, 10000),
      avgInterviewScore: value.avgInterviewScore == null ? null : boundedNumber(value.avgInterviewScore, 0, 100),
      mockTestSessions: boundedNumber(value.mockTestSessions, 0, 10000),
      avgMockTestScore: value.avgMockTestScore == null ? null : boundedNumber(value.avgMockTestScore, 0, 100),
      riasecCompleted: Boolean(value.riasecCompleted),
      readinessScore: value.readinessScore == null ? null : boundedNumber(value.readinessScore, 0, 100),
    };
    const row = await queryOne<any>(
      `INSERT INTO progress_snapshots
       (user_id, skills_count, courses_enrolled, applications_count, roadmap_pct, interview_sessions,
        avg_interview_score, mock_test_sessions, avg_mock_test_score, riasec_completed, readiness_score)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
       ON CONFLICT (user_id, snapshot_date) DO UPDATE SET
         skills_count=EXCLUDED.skills_count, courses_enrolled=EXCLUDED.courses_enrolled,
         applications_count=EXCLUDED.applications_count, roadmap_pct=EXCLUDED.roadmap_pct,
         interview_sessions=EXCLUDED.interview_sessions, avg_interview_score=EXCLUDED.avg_interview_score,
         mock_test_sessions=EXCLUDED.mock_test_sessions, avg_mock_test_score=EXCLUDED.avg_mock_test_score,
         riasec_completed=EXCLUDED.riasec_completed, readiness_score=EXCLUDED.readiness_score
       RETURNING *`,
      [req.user!.id, snapshot.skillsCount, snapshot.coursesEnrolled, snapshot.applicationsCount,
       snapshot.roadmapPct, snapshot.interviewSessions, snapshot.avgInterviewScore,
       snapshot.mockTestSessions, snapshot.avgMockTestScore, snapshot.riasecCompleted, snapshot.readinessScore]
    );
    res.status(201).json({ success: true, data: row });
  } catch (err: any) {
    { console.error('[api]', 'Could not save progress snapshot.', err?.message); res.status(500).json({ error: 'Could not save progress snapshot.' }); }
  }
});

// ── GET /api/mock-test/options ───────────────────────────────────────────────
// The tests this student should see, in order: their class's starting test
// first, then the entry tests that fit their class and group.
entryTestsRouter.get('/mock-test/options', requireAuth(), async (req: Request, res: Response) => {
  try {
    await ensureClassScopeSchema();
    const profile = await queryOne<any>(
      `SELECT education_level, COALESCE(education_stream, preferred_stream) AS stream FROM profiles WHERE user_id=$1`,
      [req.user!.id]
    );
    const level = isLevel(profile?.education_level) ? profile.education_level : null;
    const stream = profile?.stream || null;
    const options = [...(level ? [placementOption(level)] : []), ...entryTestsFor(level, stream)];

    const counts = await query<any>(
      `SELECT test_type, COUNT(*)::int AS n FROM entry_test_questions WHERE test_type = ANY($1) AND ${SERVED} GROUP BY test_type`,
      [options.map((o) => o.id)]
    );
    const countOf = new Map(counts.map((r: any) => [r.test_type, r.n]));
    // Predicted score on each whole test, from the trained IRT model (only where it knows this student).
    const predicted = new Map<string, number>();
    const irt = await liveModel<IrtParams>('irt-ability');
    if (irt) {
      const bank = await query<any>(`SELECT id, test_type FROM entry_test_questions WHERE test_type = ANY($1) AND ${SERVED}`, [options.map((o) => o.id)]);
      for (const o of options) {
        const theta = irt.params.ability[`${req.user!.id}|${o.id}`];
        if (theta === undefined) continue;
        const ds = bank.filter((q) => q.test_type === o.id).map((q) => irt.params.difficulty[String(q.id)]).filter((d) => d !== undefined);
        const score = ds.length >= 10 ? expectedScore(theta, ds) : null;
        if (score !== null) predicted.set(o.id, score);
      }
    }

    let placement: any = null;
    if (level) {
      const params: any[] = [req.user!.id, placementTestId(level)];
      const scope = classClause(params, level);
      const last = await queryOne<any>(
        `SELECT score_pct, completed_at FROM mock_test_sessions
          WHERE user_id=$1 AND test_type=$2 AND completed_at IS NOT NULL${scope}
          ORDER BY completed_at DESC LIMIT 1`, params);
      placement = { testId: placementTestId(level), completed: Boolean(last), lastScore: last ? Number(last.score_pct) : null, completedAt: last?.completed_at ?? null };
    }

    res.json({
      level, stream, placement,
      data: options
        // A starting test is a short sample of its class's bank, not the whole bank.
        .map((o) => ({ ...o, questionCount: o.kind === 'placement' ? Math.min(PLACEMENT_SIZE, countOf.get(o.id) ?? 0) : countOf.get(o.id) ?? 0, predictedScore: predicted.get(o.id) ?? null }))
        .filter((o) => o.questionCount > 0),
    });
  } catch (err: any) {
    { console.error('[api]', 'Failed to load mock tests', err?.message); res.status(500).json({ error: 'Failed to load mock tests' }); }
  }
});

entryTestsRouter.get('/mock-test/history', requireAuth(), async (req: Request, res: Response) => {
  try {
    // Current class by default; ?class=all or ?class=class10 for history.
    await ensureClassScopeSchema();
    const params: any[] = [req.user!.id];
    const scope = classClause(params, await requestClass(req));
    const rows = await query<any>(
      `SELECT id, test_type, subject_filter, total_questions, correct, incorrect, score_pct, time_taken_secs, started_at, completed_at
       FROM mock_test_sessions WHERE user_id=$1${scope} ORDER BY started_at DESC LIMIT 20`,
      params
    );
    res.json({ data: rows });
  } catch (err: any) {
    { console.error('[api]', 'Failed to fetch history', err?.message); res.status(500).json({ error: 'Failed to fetch history' }); }
  }
});

// ════════════════════════════════════════════════════════════
// PROGRESS TRACKER (authenticated)
// ════════════════════════════════════════════════════════════

entryTestsRouter.get('/progress', requireAuth(), async (req: Request, res: Response) => {
  try {
    const uid = req.user!.id;

    // Collect live metrics
    const [skills, bookmarks, applications, roadmapMilestones, interviews, mockTests, quiz, prof] = await Promise.all([
      queryOne<any>(`SELECT COUNT(*) AS n FROM user_skills WHERE user_id=$1`, [uid]),
      queryOne<any>(`SELECT COUNT(*) AS n FROM bookmarks WHERE user_id=$1`, [uid]),
      queryOne<any>(`SELECT COUNT(*) AS n FROM applications WHERE user_id=$1`, [uid]),
      queryOne<any>(`SELECT COUNT(*) AS total, SUM(CASE WHEN status='completed' THEN 1 ELSE 0 END) AS done FROM roadmap_milestones rm JOIN roadmaps r ON r.id=rm.roadmap_id WHERE r.user_id=$1`, [uid]),
      queryOne<any>(`SELECT COUNT(*) AS n, AVG(overall_score) AS avg_score FROM interview_sessions WHERE user_id=$1 AND overall_score IS NOT NULL`, [uid]),
      queryOne<any>(`SELECT COUNT(*) AS n, AVG(score_pct) AS avg_score FROM mock_test_sessions WHERE user_id=$1 AND completed_at IS NOT NULL`, [uid]),
      queryOne<any>(`SELECT COUNT(*) AS n FROM quiz_results WHERE user_id=$1`, [uid]),
      queryOne<any>(`SELECT u.first_name, p.city, COALESCE(p.preferred_stream, p.education_stream) AS stream, p.top_riasec_cluster,
                            p.matric_pct, p.fsc_pct, p.target_career, p.goals
                       FROM users u LEFT JOIN profiles p ON p.user_id = u.id WHERE u.id=$1`, [uid]),
    ]);

    const milestoneTotal = Number(roadmapMilestones?.total) || 0;
    const milestoneDone  = Number(roadmapMilestones?.done)  || 0;
    const roadmapPct     = milestoneTotal > 0 ? Math.round((milestoneDone / milestoneTotal) * 100) : 0;

    // Weekly snapshots (last 8 weeks)
    const snapshots = await query<any>(
      `SELECT * FROM progress_snapshots WHERE user_id=$1 ORDER BY snapshot_date DESC LIMIT 8`,
      [uid]
    );

    const current = {
      skillsCount:         Number(skills?.n) || 0,
      bookmarksCount:      Number(bookmarks?.n) || 0,
      applicationsCount:   Number(applications?.n) || 0,
      roadmapPct,
      interviewSessions:   Number(interviews?.n) || 0,
      avgInterviewScore:   interviews?.avg_score ? Math.round(Number(interviews.avg_score)) : null,
      mockTestSessions:    Number(mockTests?.n) || 0,
      avgMockTestScore:    mockTests?.avg_score ? Math.round(Number(mockTests.avg_score)) : null,
      riasecCompleted:     Number(quiz?.n) > 0,
    };

    // Profile completeness: the same nine checks both apps show as "Complete profile · N%".
    const profileChecks = [
      prof?.first_name, prof?.city, prof?.stream, prof?.top_riasec_cluster || current.riasecCompleted,
      Number(prof?.matric_pct) > 0, Number(prof?.fsc_pct) > 0, prof?.target_career, prof?.goals,
      current.skillsCount > 0,
    ];
    current['profilePct'] = Math.round((profileChecks.filter(Boolean).length / profileChecks.length) * 100);

    // Career readiness (0-100), the single number every dashboard and progress page shows:
    // up to 30 points for a complete profile, up to 70 for the work done towards a career.
    let readiness = Math.round(current['profilePct'] * 0.3);
    if (current.riasecCompleted)         readiness += 10;
    if (current.skillsCount >= 3)        readiness += 10;
    if (current.skillsCount >= 8)        readiness += 5;
    if (current.roadmapPct >= 25)        readiness += 10;
    if (current.roadmapPct >= 75)        readiness += 5;
    if (current.interviewSessions >= 1)  readiness += 10;
    if (current.mockTestSessions >= 1)   readiness += 10;
    if (current.applicationsCount >= 1)  readiness += 5;
    if (current.bookmarksCount >= 1)     readiness += 5;
    current['readinessScore'] = Math.min(100, readiness);

    // Save today's snapshot
    await pool.query(
      `INSERT INTO progress_snapshots (user_id, skills_count, courses_enrolled, applications_count, roadmap_pct, interview_sessions, avg_interview_score, mock_test_sessions, avg_mock_test_score, riasec_completed, readiness_score)
       VALUES ($1,$2,0,$3,$4,$5,$6,$7,$8,$9,$10)
       ON CONFLICT (user_id, snapshot_date) DO UPDATE SET
         skills_count=EXCLUDED.skills_count, applications_count=EXCLUDED.applications_count,
         roadmap_pct=EXCLUDED.roadmap_pct, interview_sessions=EXCLUDED.interview_sessions,
         avg_interview_score=EXCLUDED.avg_interview_score, mock_test_sessions=EXCLUDED.mock_test_sessions,
         avg_mock_test_score=EXCLUDED.avg_mock_test_score, riasec_completed=EXCLUDED.riasec_completed,
         readiness_score=EXCLUDED.readiness_score`,
      [uid, current.skillsCount, current.applicationsCount, current.roadmapPct,
       current.interviewSessions, current.avgInterviewScore, current.mockTestSessions,
       current.avgMockTestScore, current.riasecCompleted, current['readinessScore']]
    );

    res.json({ current, history: snapshots.reverse() });
  } catch (err: any) {
    { console.error('[api]', 'Failed to fetch progress', err?.message); res.status(500).json({ error: 'Failed to fetch progress' }); }
  }
});

// ════════════════════════════════════════════════════════════
// COMMUNITY FORUM (authenticated)
// ════════════════════════════════════════════════════════════

entryTestsRouter.get('/forum/posts', optionalAuth(), async (req: Request, res: Response) => {
  try {
    const me = req.user?.id || null;
    const page     = Math.max(1, Number(req.query.page) || 1);
    const limit    = Math.min(50, Number(req.query.limit) || 15);
    const category = (req.query.category || '').toString();
    const search   = (req.query.search || '').toString().toLowerCase();
    const params: any[] = [];
    let where = 'WHERE 1=1';
    if (category) { params.push(category); where += ` AND LOWER(fp.category) = LOWER($${params.length})`; }
    if (search)   { params.push(`%${search}%`); where += ` AND (LOWER(fp.title) LIKE $${params.length} OR LOWER(fp.body) LIKE $${params.length})`; }
    const countParams = [...params];
    params.push(me, limit, (page-1)*limit);
    const posts = await query<any>(
      `SELECT fp.*, u.first_name || ' ' || u.last_name AS author_name,
              (fp.user_id = $${params.length-2}) AS is_mine,
              EXISTS (SELECT 1 FROM forum_votes v WHERE v.post_id = fp.id AND v.user_id = $${params.length-2} AND v.value > 0) AS liked_by_me
       FROM forum_posts fp
       JOIN users u ON u.id = fp.user_id
       ${where}
       ORDER BY fp.is_pinned DESC, fp.created_at DESC
       LIMIT $${params.length-1} OFFSET $${params.length}`,
      params
    );
    const countRow = await queryOne<any>(`SELECT COUNT(*) AS n FROM forum_posts fp ${where}`, countParams);
    res.json({ data: posts, total: Number(countRow?.n) || 0, page, limit });
  } catch (err: any) {
    { console.error('[api]', 'Failed to fetch forum posts', err?.message); res.status(500).json({ error: 'Failed to fetch forum posts' }); }
  }
});

entryTestsRouter.post('/forum/posts', requireAuth(), async (req: Request, res: Response) => {
  try {
    const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    const body = typeof req.body?.body === 'string' ? req.body.body.trim() : '';
    const rawCategory = typeof req.body?.category === 'string' ? req.body.category.trim() : '';
    const category = rawCategory && /^[\p{L}\p{N} &/-]{1,40}$/u.test(rawCategory) ? rawCategory : 'General';
    if (title.length < 3 || body.length < 3) return res.status(400).json({ error: 'Add a title and a question (at least 3 characters each).' });
    const post = await queryOne<any>(
      `INSERT INTO forum_posts (user_id, title, body, category) VALUES ($1,$2,$3,$4) RETURNING *`,
      [req.user!.id, title.slice(0,300), body.slice(0,5000), category]
    );
    res.status(201).json({ data: post });
  } catch (err: any) {
    { console.error('[api]', 'Failed to create post', err?.message); res.status(500).json({ error: 'Failed to create post' }); }
  }
});

entryTestsRouter.get('/forum/posts/:id', optionalAuth(), async (req: Request, res: Response) => {
  if (!isUuid(req.params.id)) return res.status(404).json({ error: 'Post not found' });
  try {
    const me = req.user?.id || null;
    await pool.query(`UPDATE forum_posts SET view_count = view_count + 1 WHERE id=$1`, [req.params.id]);
    const post = await queryOne<any>(
      `SELECT fp.*, u.first_name || ' ' || u.last_name AS author_name,
              (fp.user_id = $2) AS is_mine,
              EXISTS (SELECT 1 FROM forum_votes v WHERE v.post_id = fp.id AND v.user_id = $2 AND v.value > 0) AS liked_by_me
       FROM forum_posts fp JOIN users u ON u.id=fp.user_id WHERE fp.id=$1`,
      [req.params.id, me]
    );
    if (!post) return res.status(404).json({ error: 'Post not found' });
    const replies = await query<any>(
      `SELECT fr.*, u.first_name || ' ' || u.last_name AS author_name, (fr.user_id = $2) AS is_mine
       FROM forum_replies fr JOIN users u ON u.id=fr.user_id
       WHERE fr.post_id=$1 ORDER BY fr.is_accepted DESC, fr.vote_count DESC, fr.created_at ASC`,
      [req.params.id, me]
    );
    res.json({ data: { ...post, replies } });
  } catch (err: any) {
    { console.error('[api]', 'Failed to fetch post', err?.message); res.status(500).json({ error: 'Failed to fetch post' }); }
  }
});

entryTestsRouter.post('/forum/posts/:id/reply', requireAuth(), async (req: Request, res: Response) => {
  if (!isUuid(req.params.id)) return res.status(404).json({ error: 'Post not found' });
  try {
    const body = typeof req.body?.body === 'string' ? req.body.body.trim() : '';
    if (!body) return res.status(400).json({ error: 'Write a reply first.' });
    const exists = await queryOne<any>(`SELECT 1 FROM forum_posts WHERE id=$1`, [req.params.id]);
    if (!exists) return res.status(404).json({ error: 'This conversation was deleted.' });
    const reply = await queryOne<any>(
      `INSERT INTO forum_replies (post_id, user_id, body) VALUES ($1,$2,$3)
       RETURNING *, TRUE AS is_mine, (SELECT first_name || ' ' || last_name FROM users WHERE id=$2) AS author_name`,
      [req.params.id, req.user!.id, body.trim().slice(0,3000)]
    );
    await pool.query(`UPDATE forum_posts SET reply_count = reply_count + 1 WHERE id=$1`, [req.params.id]);
    res.status(201).json({ data: reply });
  } catch (err: any) {
    { console.error('[api]', 'Failed to add reply', err?.message); res.status(500).json({ error: 'Failed to add reply' }); }
  }
});

/** Like a post. One like per user: liking again changes nothing. */
entryTestsRouter.post('/forum/posts/:id/vote', requireAuth(), async (req: Request, res: Response) => {
  if (!isUuid(req.params.id)) return res.status(404).json({ error: 'Post not found' });
  try {
    const exists = await queryOne<any>(`SELECT 1 FROM forum_posts WHERE id=$1`, [req.params.id]);
    if (!exists) return res.status(404).json({ error: 'Post not found' });
    await pool.query(
      `INSERT INTO forum_votes (user_id, post_id, value) VALUES ($1,$2,1)
       ON CONFLICT (user_id, post_id) DO UPDATE SET value = 1`,
      [req.user!.id, req.params.id]
    );
    res.json({ voteCount: await recountVotes(req.params.id), likedByMe: true });
  } catch (err: any) {
    { console.error('[api]', 'Like failed', err?.message); res.status(500).json({ error: 'Like failed' }); }
  }
});

/** Remove your like. */
entryTestsRouter.delete('/forum/posts/:id/vote', requireAuth(), async (req: Request, res: Response) => {
  if (!isUuid(req.params.id)) return res.status(404).json({ error: 'Post not found' });
  try {
    await pool.query(`DELETE FROM forum_votes WHERE user_id=$1 AND post_id=$2`, [req.user!.id, req.params.id]);
    res.json({ voteCount: await recountVotes(req.params.id), likedByMe: false });
  } catch (err: any) {
    { console.error('[api]', 'Unlike failed', err?.message); res.status(500).json({ error: 'Unlike failed' }); }
  }
});

async function recountVotes(postId: string) {
  const r = await pool.query(
    `UPDATE forum_posts SET vote_count = (SELECT COUNT(*) FROM forum_votes WHERE post_id=$1 AND value > 0) WHERE id=$1 RETURNING vote_count`,
    [postId]
  );
  return Number(r.rows[0]?.vote_count) || 0;
}

/** Delete your own conversation; its replies and likes go with it. Admins can delete any. */
entryTestsRouter.delete('/forum/posts/:id', requireAuth(), async (req: Request, res: Response) => {
  if (!isUuid(req.params.id)) return res.status(404).json({ error: 'Post not found' });
  try {
    const post = await queryOne<any>(`SELECT user_id FROM forum_posts WHERE id=$1`, [req.params.id]);
    if (!post) return res.status(404).json({ error: 'Post not found' });
    if (post.user_id !== req.user!.id && req.user!.role !== 'ADMIN') return res.status(403).json({ error: 'You can only delete your own conversations.' });
    await pool.query(`DELETE FROM forum_posts WHERE id=$1`, [req.params.id]);
    res.json({ success: true });
  } catch (err: any) {
    { console.error('[api]', 'Failed to delete post', err?.message); res.status(500).json({ error: 'Failed to delete post' }); }
  }
});

/** Delete your own reply. */
entryTestsRouter.delete('/forum/replies/:id', requireAuth(), async (req: Request, res: Response) => {
  if (!isUuid(req.params.id)) return res.status(404).json({ error: 'Reply not found' });
  try {
    const reply = await queryOne<any>(`SELECT user_id, post_id FROM forum_replies WHERE id=$1`, [req.params.id]);
    if (!reply) return res.status(404).json({ error: 'Reply not found' });
    if (reply.user_id !== req.user!.id && req.user!.role !== 'ADMIN') return res.status(403).json({ error: 'You can only delete your own replies.' });
    await pool.query(`DELETE FROM forum_replies WHERE id=$1`, [req.params.id]);
    await pool.query(`UPDATE forum_posts SET reply_count = (SELECT COUNT(*) FROM forum_replies WHERE post_id=$1) WHERE id=$1`, [reply.post_id]);
    res.json({ success: true });
  } catch (err: any) {
    { console.error('[api]', 'Failed to delete reply', err?.message); res.status(500).json({ error: 'Failed to delete reply' }); }
  }
});

entryTestsRouter.put('/forum/posts/:id/solve', requireAuth(), async (req: Request, res: Response) => {
  if (!isUuid(req.params.id)) return res.status(404).json({ error: 'Post not found' });
  try {
    const post = await queryOne<any>(`SELECT user_id FROM forum_posts WHERE id=$1`, [req.params.id]);
    if (!post) return res.status(404).json({ error: 'Post not found' });
    if (post.user_id !== req.user!.id && req.user!.role !== 'ADMIN') return res.status(403).json({ error: 'Forbidden' });
    await pool.query(`UPDATE forum_posts SET is_solved=TRUE WHERE id=$1`, [req.params.id]);
    res.json({ message: 'Marked as solved' });
  } catch (err: any) {
    { console.error('[api]', 'Failed to mark solved', err?.message); res.status(500).json({ error: 'Failed to mark solved' }); }
  }
});

// ════════════════════════════════════════════════════════════
// NOTIFICATIONS (authenticated)
// ════════════════════════════════════════════════════════════

entryTestsRouter.get('/notifications', requireAuth(), async (req: Request, res: Response) => {
  try {
    const rows = await query<any>(
      `SELECT * FROM notifications WHERE user_id=$1 ORDER BY created_at DESC LIMIT 50`,
      [req.user!.id]
    );
    const unread = rows.filter((n: any) => !n.is_read).length;
    res.json({ data: rows, unread });
  } catch (err: any) {
    { console.error('[api]', 'Failed to fetch notifications', err?.message); res.status(500).json({ error: 'Failed to fetch notifications' }); }
  }
});

entryTestsRouter.post('/notifications/:id/read', requireAuth(), async (req: Request, res: Response) => {
  try {
    await pool.query(`UPDATE notifications SET is_read=TRUE WHERE id=$1 AND user_id=$2`, [req.params.id, req.user!.id]);
    res.json({ message: 'Marked as read' });
  } catch (err: any) {
    { console.error('[api]', 'Failed', err?.message); res.status(500).json({ error: 'Failed' }); }
  }
});

entryTestsRouter.post('/notifications/read-all', requireAuth(), async (req: Request, res: Response) => {
  try {
    await pool.query(`UPDATE notifications SET is_read=TRUE WHERE user_id=$1`, [req.user!.id]);
    res.json({ message: 'All marked as read' });
  } catch (err: any) {
    { console.error('[api]', 'Failed', err?.message); res.status(500).json({ error: 'Failed' }); }
  }
});
