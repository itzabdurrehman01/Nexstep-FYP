/**
 * Live data endpoints.
 *   Public:  GET  /api/live-data/status            each official source, when it was last checked
 *   Admin:   GET  /api/admin/live-sources          sources + recent runs
 *            POST /api/admin/live-sources/:slug/run run one source now (changes still wait for review)
 *            GET  /api/admin/live-sources/entry-tests      entry tests with their dates
 *            PUT  /api/admin/live-sources/entry-tests/:id  set dates by hand (sites that cannot be scraped)
 *   Cron:    GET  /api/cron/live-data              Vercel cron (Authorization: Bearer CRON_SECRET); runs one due source
 */
import { Router, Request, Response } from 'express';
import crypto from 'node:crypto';
import { listEntryTests, liveSourceStatus, recentRuns, runDueLiveSources, runLiveSource, updateEntryTestDates } from '../services/liveData.service.js';

export const liveDataPublicRouter = Router();

liveDataPublicRouter.get('/status', async (_req, res) => {
  try {
    const sources = await liveSourceStatus();
    res.set('Cache-Control', 'public, max-age=300');
    res.json({ data: sources.map(({ lastError: _e, ...s }) => s) });
  } catch (err: any) {
    console.error('[live-data] status', err?.message);
    res.status(503).json({ error: 'Source status is not available right now.' });
  }
});

export const liveDataAdminRouter = Router();

liveDataAdminRouter.get('/', async (_req, res) => {
  try {
    const [sources, runs] = await Promise.all([liveSourceStatus(), recentRuns(40)]);
    res.json({ data: { sources, runs: runs.map((r: any) => ({ id: r.id, sourceSlug: r.source_slug, trigger: r.trigger, startedAt: r.started_at, finishedAt: r.finished_at, status: r.status, pagesFetched: r.pages_fetched, recordsFound: r.records_found, unchanged: r.unchanged, queued: r.queued, importId: r.import_id, error: r.error, notes: r.notes })) } });
  } catch (err: any) {
    console.error('[live-data] admin list', err?.message);
    res.status(500).json({ error: 'Could not load the sources.' });
  }
});

liveDataAdminRouter.get('/entry-tests', async (_req, res) => {
  try { res.json({ data: await listEntryTests() }); }
  catch (err: any) { console.error('[live-data] entry tests', err?.message); res.status(500).json({ error: 'Could not load entry tests.' }); }
});

liveDataAdminRouter.put('/entry-tests/:id', async (req: Request, res: Response) => {
  try { res.json({ data: await updateEntryTestDates(String(req.params.id), req.body) }); }
  catch (err: any) {
    if (err?.status === 400 || err?.status === 404) return res.status(err.status).json({ error: err.message });
    console.error('[live-data] entry test update', err?.message);
    res.status(500).json({ error: 'Could not save the dates.' });
  }
});

liveDataAdminRouter.post('/:slug/run', async (req: Request, res: Response) => {
  try {
    const who = (req as any).admin?.email || 'admin';
    const result = await runLiveSource(String(req.params.slug), 'admin', who);
    res.json({ data: result });
  } catch (err: any) {
    if (err?.status === 404) return res.status(404).json({ error: 'Unknown source.' });
    console.error('[live-data] run', err?.message);
    res.status(500).json({ error: 'The source could not be checked.' });
  }
});

/** For Vercel cron: one due source per call, so it fits in the function time limit. */
export async function liveDataCron(req: Request, res: Response) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return res.status(503).json({ error: 'CRON_SECRET is not set.' });
  const given = Buffer.from(String(req.headers.authorization ?? ''));
  const want = Buffer.from(`Bearer ${secret}`);
  if (given.length !== want.length || !crypto.timingSafeEqual(given, want)) return res.status(401).json({ error: 'Unauthorized' });
  try {
    const results = await runDueLiveSources({ limit: 1, trigger: 'cron' });
    res.json({ data: results });
  } catch (err: any) {
    console.error('[live-data] cron', err?.message);
    res.status(500).json({ error: 'Cron run failed.' });
  }
}
