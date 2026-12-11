/**
 * Mock-test question bank written by Gemini (src/services/aiQuestionBank.ts).
 *   Admin (requireAdmin, mounted at /api/admin/question-bank):
 *     GET  /                — questions per test (AI-written and other)
 *     POST /:testId/top-up  — add up to 20 checked Gemini questions to one test
 *   Cron (CRON_SECRET): GET /api/cron/question-bank — daily top-up of the emptiest tests
 */
import crypto from 'node:crypto';
import { Router, type Request, type Response } from 'express';
import { bankStatus, topUpAll, topUpTest, type Generate } from '../services/aiQuestionBank.js';

export function createQuestionBankAdminRouter(deps: { generate: Generate; geminiEnabled: () => boolean }) {
  const router = Router();
  router.get('/', async (_req, res) => {
    try { res.json({ data: await bankStatus(), aiEnabled: deps.geminiEnabled() }); }
    catch (err: any) { console.error('[question-bank] status', err?.message); res.status(500).json({ error: 'Could not load the question bank.' }); }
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
