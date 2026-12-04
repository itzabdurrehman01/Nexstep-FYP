import { Router } from 'express';
import { optionalAuth } from './auth.middleware.js';
import { recordCareerSearch, recordUsage, type UsageKind } from '../services/usageAnalytics.js';

export const usageRouter = Router();

usageRouter.post('/usage/track', optionalAuth(), async (req, res) => {
  try {
    const kind = String(req.body?.kind || '') as UsageKind;
    const userId = req.user?.id || null;
    if (kind === 'career_search' && req.body?.query && !req.body?.entityLabel) {
      await recordCareerSearch(req.body.query, userId);
      return res.json({ ok: true });
    }
    if (kind !== 'career_search' && kind !== 'university_view') {
      return res.status(400).json({ error: 'Unknown event type.' });
    }
    await recordUsage(kind, req.body?.entityId, req.body?.entityLabel, userId);
    res.json({ ok: true });
  } catch (err: any) {
    console.error('[usage] track', err?.message);
    res.status(500).json({ error: 'Could not record usage.' });
  }
});
