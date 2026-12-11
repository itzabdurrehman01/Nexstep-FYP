/**
 * Live data endpoints.
 *   Public:  GET  /api/live-data/status            each official source, when it was last checked
 *   Admin:   GET  /api/admin/live-sources          sources + recent runs
 *            POST /api/admin/live-sources/:slug/run run one source now (changes still wait for review)
 *            GET  /api/admin/live-sources/entry-tests      entry tests with their dates
 *            PUT  /api/admin/live-sources/entry-tests/:id  set dates by hand (sites that cannot be scraped)
 *            GET  /api/admin/live-sources/fraud-model           fake-job model metrics + approval
 *            POST /api/admin/live-sources/fraud-model/approve   { approve: true|false }
 *            GET  /api/admin/live-sources/flagged               content the fake-data check flagged
 *            POST /api/admin/live-sources/flagged/rescan        check every published item again
 *            POST /api/admin/live-sources/flagged/:type/:id/clear | hide
 *   Cron:    GET  /api/cron/live-data              Vercel cron (Authorization: Bearer CRON_SECRET); runs one due source
 */
import { Router, Request, Response } from 'express';
import crypto from 'node:crypto';
import { clearFlag, hideFlagged, listEntryTests, listFlagged, liveSourceStatus, recentRuns, rescanPublished, runDueLiveSources, runLiveSource, updateEntryTestDates } from '../services/liveData.service.js';
import { fakeJobModelStatus, setFakeJobModelApproval } from '../ml/fraudCheck.js';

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

const adminEmail = (req: Request) => (req as any).admin?.email || 'admin';
const fail = (res: Response, err: any, what: string) => {
  if (err?.status === 400 || err?.status === 404) return res.status(err.status).json({ error: err.message });
  console.error(`[live-data] ${what}`, err?.message);
  return res.status(500).json({ error: 'Something went wrong. Please try again.' });
};

liveDataAdminRouter.get('/fraud-model', async (_req, res) => {
  try { res.json({ data: await fakeJobModelStatus() }); } catch (err) { fail(res, err, 'model status'); }
});

// ML guardrail: the model only blocks jobs after an admin approves it (and can be put back on hold).
liveDataAdminRouter.post('/fraud-model/approve', async (req, res) => {
  try {
    await setFakeJobModelApproval(req.body?.approve === false ? 'PENDING' : 'APPROVED', adminEmail(req));
    await rescanPublished({ all: true }); // re-judge jobs with the new setting
    res.json({ data: await fakeJobModelStatus() });
  } catch (err) { fail(res, err, 'model approval'); }
});

liveDataAdminRouter.get('/flagged', async (_req, res) => {
  try { res.json({ data: await listFlagged() }); } catch (err) { fail(res, err, 'flagged list'); }
});

liveDataAdminRouter.post('/flagged/rescan', async (_req, res) => {
  try { res.json({ data: await rescanPublished({ all: true, limit: 2000 }) }); } catch (err) { fail(res, err, 'rescan'); }
});

liveDataAdminRouter.post('/flagged/:type/:id/clear', async (req, res) => {
  try { res.json({ data: await clearFlag(String(req.params.type), String(req.params.id), adminEmail(req)) }); } catch (err) { fail(res, err, 'clear flag'); }
});

liveDataAdminRouter.post('/flagged/:type/:id/hide', async (req, res) => {
  try { res.json({ data: await hideFlagged(String(req.params.type), String(req.params.id)) }); } catch (err) { fail(res, err, 'hide flagged'); }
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
    // Once a day: every due source that fits in about 3 minutes (the function may run for 5).
    const results = await runDueLiveSources({ limit: 8, budgetMs: 180_000, trigger: 'cron' });
    const scan = await rescanPublished({ limit: 300 }).catch(() => null);
    res.json({ data: results, scan });
  } catch (err: any) {
    console.error('[live-data] cron', err?.message);
    res.status(500).json({ error: 'Cron run failed.' });
  }
}
