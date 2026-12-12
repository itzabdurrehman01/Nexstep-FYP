/**
 * Trained models, public side (/api/ml). The models train and update themselves (src/ml/trainers.ts).
 */
import { Router } from 'express';
import { liveModel } from '../ml/trainers.js';
import { predict, type MeritParams } from '../ml/meritModel.js';

export function createMlPublicRouter() {
  const router = Router();
  /** Next year's merit forecast (and admission chance for ?aggregate=) for every programme the model covers. */
  router.get('/merit-forecast', async (req, res) => {
    try {
      const m = await liveModel<MeritParams>('merit-cutoff');
      if (!m) return res.json({ data: [], model: null });
      const aggregate = req.query.aggregate !== undefined ? Number(req.query.aggregate) : undefined;
      const uni = String(req.query.university ?? ''); const prog = String(req.query.program ?? '');
      const data = uni && prog
        ? [predict(m.params, uni, prog, aggregate)].filter(Boolean)
        : m.params.series.map((s) => predict(m.params, s.university, s.program, aggregate));
      res.json({ data, model: { version: m.version, method: m.params.method, metrics: m.metrics, trainedOn: m.data } });
    } catch (err: any) { console.error('[ml] merit forecast', err?.message); res.status(500).json({ error: 'Forecast unavailable.' }); }
  });
  return router;
}
