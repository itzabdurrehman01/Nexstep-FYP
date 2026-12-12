/**
 * Mock-test question bank written by Gemini (src/services/aiQuestionBank.ts).
 *   Admin (requireAdmin, mounted at /api/admin/question-bank):
 *     GET  /                — questions per test (AI-written and other)
 *     POST /:testId/top-up  — add up to 20 checked Gemini questions to one test
 *     GET  /suspects         — questions whose student answers suggest a wrong key
 *     POST /questions/:id/retire — take one question out of use
 *     POST /fill            — start a background job (about 4.5 minutes) that fills the emptiest tests;
 *                             returns at once, so no long request can lose its answer. One job at a time.
 *   Cron (CRON_SECRET): GET /api/cron/question-bank — daily top-up of the emptiest tests
 */
import crypto from 'node:crypto';
import { Router, type Request, type Response } from 'express';
import { waitUntil } from '@vercel/functions';
import { bankStatus, claimFillJob, fillJobStatus, finishFillJob, retireQuestion, suspectQuestions, topUpAll, topUpTest, type Generate } from '../services/aiQuestionBank.js';

export function createQuestionBankAdminRouter(deps: { generate: Generate; geminiEnabled: () => boolean }) {
  const router = Router();
  router.get('/', async (_req, res) => {
    try { res.json({ data: await bankStatus(), aiEnabled: deps.geminiEnabled(), job: await fillJobStatus() }); }
    catch (err: any) { console.error('[question-bank] status', err?.message); res.status(500).json({ error: 'Could not load the question bank.' }); }
  });
  router.get('/suspects', async (_req, res) => {
    try { res.json({ data: await suspectQuestions() }); }
    catch (err: any) { console.error('[question-bank] suspects', err?.message); res.status(500).json({ error: 'Could not check the answer keys.' }); }
  });
  router.post('/questions/:id/retire', async (req, res) => {
    try {
      if (!(await retireQuestion(String(req.params.id)))) return res.status(404).json({ error: 'Question not found or already retired.' });
      res.json({ data: { id: req.params.id, retired: true } });
    } catch (err: any) { console.error('[question-bank] retire', err?.message); res.status(500).json({ error: 'Could not retire the question.' }); }
  });
  // Fill in the background: the job outlives this request (Vercel waitUntil) and stops before the 5-minute limit.
  router.post('/fill', async (_req, res) => {
    if (!deps.geminiEnabled()) return res.status(503).json({ error: 'Gemini is not configured.' });
    try {
      const budget = 260_000;
      if (!(await claimFillJob(budget + 30_000))) return res.status(202).json({ started: false, job: await fillJobStatus() });
      const job = topUpAll(deps.generate, budget)
        .then((r) => finishFillJob(r))
        .catch(async (e) => { console.error('[question-bank] fill job', e?.message); await finishFillJob({ error: String(e?.message ?? e).slice(0, 200) }).catch(() => {}); });
      waitUntil(job);
      res.status(202).json({ started: true, job: await fillJobStatus() });
    } catch (err: any) { console.error('[question-bank] fill', err?.message); res.status(500).json({ error: 'Could not start filling.' }); }
  });

  router.post('/:testId/top-up', async (req, res) => {
    if (!deps.geminiEnabled()) return res.status(503).json({ error: 'Gemini is not configured.' });
    // ?max= up to 40 per request (about 1–2 minutes); the deadline stops early, well inside the 5-minute limit.
    const max = Math.min(40, Math.max(1, Number(req.query.max) || 20));
    try { res.json({ data: await topUpTest(String(req.params.testId).toUpperCase(), deps.generate, { max, deadline: Date.now() + 200_000 }) }); }
    catch (err: any) {
      if (err?.status) return res.status(err.status).json({ error: err.message });
      console.error('[question-bank] top-up', err?.message); res.status(500).json({ error: 'Could not add questions.' });
    }
  });
  return router;
}

export function questionBankCron(deps: { generate: Generate; geminiEnabled: () => boolean }) {
  return async (req: Request, res: Response) => {
    const secret = process.env.CRON_SECRET;
    if (!secret) return res.status(503).json({ error: 'CRON_SECRET is not set.' });
    const given = Buffer.from(String(req.headers.authorization ?? ''));
    const want = Buffer.from(`Bearer ${secret}`);
    if (given.length !== want.length || !crypto.timingSafeEqual(given, want)) return res.status(401).json({ error: 'Unauthorized' });
    if (!deps.geminiEnabled()) return res.json({ data: [], note: 'Gemini is not configured.' });
    try { res.json({ data: await topUpAll(deps.generate) }); }
    catch (err: any) { console.error('[question-bank] cron', err?.message); res.status(500).json({ error: 'Top-up failed.' }); }
  };
}
