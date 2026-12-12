/**
 * Mock-test questions written by Gemini, in the pattern of each entry test's past papers.
 *
 * Gemini is given the test's official pattern and syllabus (testSpec(id).pattern) and asked for
 * questions on the topics that test's past papers keep covering, at the same level. They are NexStep's
 * practice questions in past-paper style, not copies of real past papers (those belong to the testing
 * bodies, and the model cannot reliably recall them).
 *
 * Every answer key is checked: a second Gemini call answers each question without seeing the key, and
 * only questions where both agree are stored (source = 'gemini'). Sessions draw these first.
 */
import { pool, query, queryOne } from '../routes/db.js';
import { ALL_TEST_IDS, testSpec } from '../data/mockTests.js';

export type Generate = (prompt: string) => Promise<string>;

/** Questions each test should hold, so sessions rarely repeat: 60 for an entry test, 45 for a 15-question starting test. */
export const TARGET_PER_TEST = 60;
export const targetFor = (testId: string) => (testId.startsWith('PLACEMENT_') ? 45 : TARGET_PER_TEST);
/** A starting test keeps its hand-written questions until it has at least this many AI ones. */
const PLACEMENT_MIN_AI = 20;
/** The questions students are served: AI-written ones, plus hand-written starting-test questions not yet replaced. */
export const SERVED = `(source = 'gemini' OR (test_type LIKE 'PLACEMENT\\_%' AND source = 'curated'))`;
const BATCH = 10;

let ready: Promise<void> | null = null;
export function ensureQuestionSourceColumns(): Promise<void> {
  ready ??= pool.query(`
    ALTER TABLE entry_test_questions ADD COLUMN IF NOT EXISTS source VARCHAR(20) NOT NULL DEFAULT 'curated';
    ALTER TABLE entry_test_questions ADD COLUMN IF NOT EXISTS generated_at TIMESTAMPTZ;
    CREATE INDEX IF NOT EXISTS idx_etq_type_source ON entry_test_questions (test_type, source);
  `).then(() => undefined).catch((e) => { ready = null; throw e; });
  return ready;
}

export interface Mcq { subject: string; difficulty: 'Easy' | 'Medium' | 'Hard'; question: string; options: [string, string, string, string]; answer: 0 | 1 | 2 | 3; explanation: string }

export function writePrompt(testId: string, subject: string, n: number, avoid: string[]): string {
  const t = testSpec(testId)!;
  const basis = t.kind === 'placement'
    ? '- Base them on the official textbook syllabus for this class and the question types its board exams use, so the test shows what the student knows and what to practise. Write new questions; do not copy textbook or exam questions word for word.'
    : '- Base them on the topics and question types that this test\'s past papers have repeatedly covered, at the same difficulty and syllabus level. Write new questions; do not copy any real past-paper question word for word.';
  return `You write practice multiple-choice questions for Pakistani students: the ${t.label} (${t.desc}).
About the test: ${t.pattern}

Write exactly ${n} questions for the section "${subject}".
${basis}
- Single best answer: exactly four options, exactly one correct. Wrong options must be plausible. No "all of the above" or "none of the above".
- Facts must be correct and stable over time (no current affairs that change). Calculations must work out exactly; no calculator needed.
- Mix difficulty: about 30% Easy, 50% Medium, 20% Hard. Keep each question under 70 words.
- Each question must be different from the others and from these existing ones:
${avoid.slice(0, 25).map((q) => `  * ${q.slice(0, 120)}`).join('\n') || '  (none yet)'}

Return ONLY a JSON array, no markdown. Each item:
{"question":"...","options":["...","...","...","..."],"answer":<0-3>,"difficulty":"Easy|Medium|Hard","explanation":"one or two sentences why the answer is right"}`;
}

export function checkPrompt(testId: string, qs: Pick<Mcq, 'question' | 'options'>[]): string {
  return `You are an expert examiner for the ${testSpec(testId)!.label}. Answer each multiple-choice question independently and carefully.
${qs.map((q, i) => `Q${i + 1}. ${q.question}\n${q.options.map((o, j) => `   ${'ABCD'[j]}) ${o}`).join('\n')}`).join('\n')}

Return ONLY a JSON array with one item per question, in order: {"q":<number>,"answer":"A|B|C|D","sure":true|false}`;
}

const jsonArray = (text: string): any[] => {
  const s = text.indexOf('['); const e = text.lastIndexOf(']');
  if (s < 0 || e <= s) return [];
  try { const v = JSON.parse(text.slice(s, e + 1)); return Array.isArray(v) ? v : []; } catch { return []; }
};
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/** Well-formed questions only: four distinct non-empty options, a valid key, no "all/none of the above". */
export function parseGenerated(text: string, subject: string): Mcq[] {
  const out: Mcq[] = [];
  for (const q of jsonArray(text)) {
    const question = String(q?.question ?? '').trim();
    const options = (Array.isArray(q?.options) ? q.options : []).map((o: any) => String(o ?? '').trim());
    const answer = Number(q?.answer);
    if (question.length < 8 || question.length > 600 || options.length !== 4 || options.some((o: string) => !o || o.length > 200)) continue;
    if (new Set(options.map(norm)).size !== 4 || options.some((o: string) => /\b(all|none) of the above\b/i.test(o))) continue;
    if (!Number.isInteger(answer) || answer < 0 || answer > 3) continue;
    const difficulty = ['Easy', 'Medium', 'Hard'].includes(q?.difficulty) ? q.difficulty : 'Medium';
    out.push({ subject, difficulty, question, options: options as Mcq['options'], answer: answer as Mcq['answer'], explanation: String(q?.explanation ?? '').trim().slice(0, 600) });
  }
  return out;
}

/** Keeps the questions whose key the independent check confirms (sure, same letter). */
export function keepConfirmed(qs: Mcq[], checkText: string): Mcq[] {
  const answers = jsonArray(checkText);
  return qs.filter((q, i) => {
    const a = answers.find((x) => Number(x?.q) === i + 1) ?? answers[i];
    return a && a.sure !== false && String(a.answer ?? '').trim().toUpperCase() === 'ABCD'[q.answer];
  });
}

/**
 * Tests are AI-only: hand-written questions are deleted, except ones a student has answered, which are retired
 * (kept so their results and answer review stay intact, never shown again). A class starting test keeps its old set
 * until it has PLACEMENT_MIN_AI AI questions, so no class is ever left without one. Safe to run on every start.
 */
export async function retireHandWrittenEntryQuestions(): Promise<{ deleted: number; retired: number }> {
  // Hand-written questions to drop: every entry-test one, and a starting test's once it has enough AI questions.
  const target = `COALESCE(q.source, 'curated') NOT IN ('gemini', 'retired') AND (q.test_type NOT LIKE 'PLACEMENT\\_%'
      OR (SELECT COUNT(*) FROM entry_test_questions g WHERE g.test_type = q.test_type AND g.source = 'gemini') >= ${PLACEMENT_MIN_AI})`;
  const del = await pool.query(`DELETE FROM entry_test_questions q WHERE ${target}
      AND NOT EXISTS (SELECT 1 FROM mock_test_answers a WHERE a.question_id = q.id)`);
  const ret = await pool.query(`UPDATE entry_test_questions q SET source = 'retired' WHERE ${target}`);
  return { deleted: del.rowCount ?? 0, retired: ret.rowCount ?? 0 };
}

/** Counts per test: AI (Gemini) questions and others. */
export async function bankStatus() {
  await ensureQuestionSourceColumns();
  const rows = await query<any>(`SELECT test_type, COUNT(*) FILTER (WHERE source = 'gemini')::int AS ai, COUNT(*) FILTER (WHERE source NOT IN ('gemini', 'retired'))::int AS other
    FROM entry_test_questions WHERE test_type = ANY($1) GROUP BY test_type`, [ALL_TEST_IDS]);
  const by = new Map(rows.map((r) => [r.test_type, r]));
  return ALL_TEST_IDS.map((id) => { const t = testSpec(id)!; return { id, label: t.label, kind: t.kind, subjects: t.subjects, ai: by.get(id)?.ai ?? 0, other: by.get(id)?.other ?? 0, target: targetFor(id) }; });
}

/**
 * Adds up to `max` checked Gemini questions to one test, spread over its sections (the emptiest first).
 * Stops early when time runs out. Returns how many were stored and how many the check rejected.
 */
export async function topUpTest(testId: string, generate: Generate, opts: { max?: number; deadline?: number } = {}) {
  const t = testSpec(testId);
  if (!t) throw Object.assign(new Error('Unknown test.'), { status: 404 });
  await ensureQuestionSourceColumns();
  const have = await queryOne<any>(`SELECT COUNT(*)::int AS n FROM entry_test_questions WHERE test_type = $1 AND source = 'gemini'`, [testId]);
  let need = Math.min(opts.max ?? BATCH * 2, Math.max(0, targetFor(testId) - (have?.n ?? 0)));
  let added = 0; let rejected = 0; let failed = 0; let lastError = '';
  while (need > 0 && (!opts.deadline || Date.now() < opts.deadline) && failed < 3) {
    // The section with the fewest AI questions so far.
    const per = await query<any>(`SELECT subject, COUNT(*)::int AS n FROM entry_test_questions WHERE test_type = $1 AND source = 'gemini' GROUP BY subject`, [testId]);
    const count = new Map(per.map((r) => [r.subject, r.n]));
    const subject = [...t.subjects].sort((a, b) => (count.get(a) ?? 0) - (count.get(b) ?? 0))[0];
    const avoid = (await query<any>(`SELECT question FROM entry_test_questions WHERE test_type = $1 AND subject = $2 ORDER BY RANDOM() LIMIT 25`, [testId, subject])).map((r) => r.question);
    const n = Math.min(BATCH, need);
    try {
      const made = parseGenerated(await generate(writePrompt(testId, subject, n, avoid)), subject);
      if (!made.length) { failed += 1; continue; }
      const kept = keepConfirmed(made, await generate(checkPrompt(testId, made)));
      rejected += made.length - kept.length;
      for (const q of kept) {
        const r = await pool.query(
          `INSERT INTO entry_test_questions (test_type, subject, difficulty, question, option_a, option_b, option_c, option_d, correct, explanation, chapter, marks, negative_marks, is_sample, source, generated_at)
           SELECT $1::varchar,$2::varchar,$3::varchar,$4::text,$5::text,$6::text,$7::text,$8::text,$9::char,$10::text,'Past-paper style',1,0,FALSE,'gemini',NOW()
            WHERE NOT EXISTS (SELECT 1 FROM entry_test_questions WHERE test_type = $1::varchar AND LOWER(question) = LOWER($4::text))`,
          [testId, q.subject, q.difficulty, q.question, ...q.options, 'ABCD'[q.answer], q.explanation]);
        added += r.rowCount ?? 0;
      }
      if (!kept.length) failed += 1; // nothing survived the check: count it, so a bad run stops after three tries
      need -= kept.length;
    } catch (e: any) {
      failed += 1;
      lastError = String(e?.message ?? e).slice(0, 200);
      console.error('[question-bank]', testId, lastError);
      if (e?.code === 'AI_UNAVAILABLE') throw Object.assign(new Error('Gemini is not available right now.'), { status: 503 });
    }
  }
  if (added) await retireHandWrittenEntryQuestions(); // a starting test may now have enough AI questions to drop its old set
  return { testId, added, rejected, ...(added === 0 && lastError ? { error: lastError } : {}) };
}

/** Daily: fills the emptiest tests first, within the time budget. */
export async function topUpAll(generate: Generate, budgetMs = 200_000) {
  const deadline = Date.now() + budgetMs;
  const status = (await bankStatus()).filter((s) => s.ai < s.target).sort((a, b) => a.ai - b.ai);
  const results = [];
  for (const s of status) {
    if (Date.now() > deadline) break;
    results.push(await topUpTest(s.id, generate, { max: 20, deadline }));
  }
  return results;
}

// ── Background fill (one job at a time, guarded by a database lock) ─────────────────────────────
let jobTable: Promise<void> | null = null;
const ensureJobTable = () => (jobTable ??= pool.query(`CREATE TABLE IF NOT EXISTS question_bank_job (
    id INT PRIMARY KEY DEFAULT 1 CHECK (id = 1), running_until TIMESTAMPTZ, started_at TIMESTAMPTZ, finished_at TIMESTAMPTZ, last_result JSONB)`)
  .then(() => undefined).catch((e) => { jobTable = null; throw e; }));

/** Claims the lock for `ms`; false when another job is still running. */
export async function claimFillJob(ms: number): Promise<boolean> {
  await ensureJobTable();
  const r = await pool.query(`INSERT INTO question_bank_job (id, running_until, started_at) VALUES (1, NOW() + ($1 || ' milliseconds')::interval, NOW())
    ON CONFLICT (id) DO UPDATE SET running_until = EXCLUDED.running_until, started_at = NOW()
    WHERE question_bank_job.running_until IS NULL OR question_bank_job.running_until < NOW() RETURNING id`, [String(ms)]);
  return (r.rowCount ?? 0) > 0;
}

export async function finishFillJob(result: unknown) {
  await pool.query(`UPDATE question_bank_job SET running_until = NULL, finished_at = NOW(), last_result = $1 WHERE id = 1`, [JSON.stringify(result ?? null)]);
}

export async function fillJobStatus() {
  await ensureJobTable();
  const row = await queryOne<any>(`SELECT running_until > NOW() AS running, running_until, started_at, finished_at, last_result FROM question_bank_job WHERE id = 1`);
  return { running: Boolean(row?.running), runningUntil: row?.running_until ?? null, startedAt: row?.started_at ?? null, finishedAt: row?.finished_at ?? null, lastResult: row?.last_result ?? null };
}

// ── Answer-key check from real student answers ───────────────────────────────
/**
 * Gemini's second pass confirms every key, but a wrong key that slips through marks every student wrong.
 * Students' own answers show it: a question few students get "right" while most of them choose the same
 * other option probably has the wrong key. Flagged questions are listed for the admin, who can retire them.
 */
export const SUSPECT_MIN_ANSWERS = 10;

export interface AnswerCounts { correct: string; answers: number; right: number; byOption: Record<'A' | 'B' | 'C' | 'D', number> }

/** Why the answers suggest a wrong key, or null. Pure, so it can be tested. */
export function suspectReason(c: AnswerCounts): string | null {
  if (c.answers < SUSPECT_MIN_ANSWERS) return null;
  const key = String(c.correct || '').trim().toUpperCase();
  const rightRate = c.right / c.answers;
  const [topOpt, topN] = (Object.entries(c.byOption) as [string, number][]).filter(([o]) => o !== key).sort((a, b) => b[1] - a[1])[0] ?? ['', 0];
  const topShare = topN / c.answers;
  const pct = (x: number) => `${Math.round(x * 100)}%`;
  if (rightRate < 0.2 && topShare >= 0.5) return `Only ${pct(rightRate)} chose the key (${key}); ${pct(topShare)} chose ${topOpt}. The key may be wrong.`;
  if (rightRate < 0.1) return `Only ${pct(rightRate)} of ${c.answers} answers match the key (${key}). Check the question and its key.`;
  return null;
}

export async function suspectQuestions(limit = 50) {
  await ensureQuestionSourceColumns();
  const rows = await query<any>(`
    SELECT q.id, q.test_type, q.subject, q.question, q.option_a, q.option_b, q.option_c, q.option_d, q.correct,
           COUNT(*)::int AS answers, COUNT(*) FILTER (WHERE a.is_correct)::int AS right_n,
           COUNT(*) FILTER (WHERE UPPER(a.chosen) = 'A')::int AS a_n, COUNT(*) FILTER (WHERE UPPER(a.chosen) = 'B')::int AS b_n,
           COUNT(*) FILTER (WHERE UPPER(a.chosen) = 'C')::int AS c_n, COUNT(*) FILTER (WHERE UPPER(a.chosen) = 'D')::int AS d_n
      FROM entry_test_questions q JOIN mock_test_answers a ON a.question_id = q.id
     WHERE a.chosen IS NOT NULL AND COALESCE(q.source, '') <> 'retired'
     GROUP BY q.id HAVING COUNT(*) >= $1`, [SUSPECT_MIN_ANSWERS]);
  return rows
    .map((r) => ({ r, reason: suspectReason({ correct: r.correct, answers: r.answers, right: r.right_n, byOption: { A: r.a_n, B: r.b_n, C: r.c_n, D: r.d_n } }) }))
    .filter((x) => x.reason)
    .slice(0, limit)
    .map(({ r, reason }) => ({ id: r.id, testType: r.test_type, subject: r.subject, question: r.question,
      options: { A: r.option_a, B: r.option_b, C: r.option_c, D: r.option_d }, correct: r.correct, answers: r.answers,
      chosen: { A: r.a_n, B: r.b_n, C: r.c_n, D: r.d_n }, reason }));
}

/** Takes a question out of use; students' past answers to it are kept. */
export async function retireQuestion(id: string) {
  await ensureQuestionSourceColumns();
  const r = await pool.query(`UPDATE entry_test_questions SET source = 'retired' WHERE id::text = $1 AND COALESCE(source, '') <> 'retired'`, [id]);
  return (r.rowCount ?? 0) > 0;
}
