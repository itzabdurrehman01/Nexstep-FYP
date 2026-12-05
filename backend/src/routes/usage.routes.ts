import { Router } from 'express';
import { optionalAuth } from './auth.middleware.js';
import { recordCareerSearch, recordUsage, USAGE_KINDS, type UsageKind } from '../services/usageAnalytics.js';

export const usageRouter = Router();

/**
 * POST /api/usage/track  { kind, entityId } or { kind: 'career_search', query }
 * Only signed-in users are counted, and only for items that exist in the catalogue;
 * the item name is looked up on the server, so the browser cannot invent entries.
 */
usageRouter.post('/usage/track', optionalAuth(), async (req, res) => {
  try {
    const kind = String(req.body?.kind || '') as UsageKind;
    if (!USAGE_KINDS.includes(kind)) return res.status(400).json({ error: 'Unknown event type.' });
    const userId = req.user?.id || null;
    if (!userId) return res.json({ ok: true, counted: false });
    if (kind === 'career_search' && req.body?.query && !req.body?.entityId) {
      await recordCareerSearch(req.body.query, userId);
    } else {
      await recordUsage(kind, req.body?.entityId, null, userId);
    }
    res.json({ ok: true });
  } catch (err: any) {
    console.error('[usage] track', err?.message);
    res.status(500).json({ error: 'Could not record usage.' });
  }
});
