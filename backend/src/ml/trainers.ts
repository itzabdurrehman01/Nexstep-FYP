/**
 * Self-training models. The merit forecaster and the IRT model retrain themselves from the newest production
 * data (at most once a day, on first use) and switch to the new version on their own — but only when it passes
 * its automatic quality check on held-out data; otherwise the previous version stays in use. No admin step.
 * The job-field and semantic models are trained offline (Python / pretrained vectors) and ship with the code.
 */
import { query, queryOne } from '../routes/db.js';
import { approvedModel, decide, saveCandidate } from './registry.js';
import { seriesKey, trainMerit, yearOf, type MeritParams } from './meritModel.js';
import { trainIrt, type Response } from './irtModel.js';

export type SelfTrainingModel = 'merit-cutoff' | 'irt-ability';
const RETRAIN_MS = 24 * 60 * 60 * 1000;
export const MIN_IRT_ANSWERS = 200;

/** Verified merit lists only — the sample estimates are never used for training. */
async function trainMeritFromDb() {
  const rows = await query<any>(`SELECT university_name, program_name, entry_test, academic_year, merit_pct FROM merit_cutoffs
    WHERE verification_status = 'VERIFIED' AND COALESCE(is_sample, FALSE) = FALSE`);
  const m = trainMerit(rows.map((r) => ({ university: r.university_name, program: r.program_name, test: r.entry_test, year: yearOf(r.academic_year), merit: Number(r.merit_pct) })));
  const mt = m.metrics as any;
  // Learn from its own mistakes: score every earlier forecast whose real merit list has now been published.
  const live = await scoreForecastLog(rows);
  if (live.n) {
    Object.assign(mt, { liveForecasts: live.n, liveMae: live.mae, liveCoverage80: live.coverage80 });
    // Too confident in real use? Widen the uncertainty to the error it actually made.
    if (live.rmse > m.params.sigma) {
      m.params.sigma = live.rmse;
      for (const s of m.params.series) s.sigma = Math.max(s.sigma, live.rmse);
      mt.sigmaWidenedFromLiveErrors = live.rmse;
    }
  }
  // Check: at least one programme to forecast, backtested, with the chosen method no worse than "same as last year".
  const passed = m.params.series.length > 0 && mt.backtestProgrammes > 0 && (mt.chosenMethod === 'naive' || mt.maeTrend <= mt.maeNaive);
  return { ...m, passed };
}

async function ensureForecastLog() {
  await query(`CREATE TABLE IF NOT EXISTS ml_forecast_log (model VARCHAR(60) NOT NULL, series_key TEXT NOT NULL, target_year INT NOT NULL,
    predicted NUMERIC(6,2) NOT NULL, sigma NUMERIC(6,3) NOT NULL, version VARCHAR(40) NOT NULL, made_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    actual NUMERIC(6,2), PRIMARY KEY (model, series_key, target_year))`);
}

/** Fills in the real merit for logged forecasts and measures how wrong the model really was. */
async function scoreForecastLog(rows: any[]) {
  await ensureForecastLog();
  const actual = new Map<string, number>();
  for (const r of rows) actual.set(`${seriesKey(r.university_name, r.program_name)}#${yearOf(r.academic_year)}`, Number(r.merit_pct));
  const log = await query<any>(`SELECT series_key, target_year, predicted, sigma FROM ml_forecast_log WHERE model = 'merit-cutoff'`);
  const errs: number[] = []; let covered = 0;
  for (const f of log) {
    const a = actual.get(`${f.series_key}#${f.target_year}`);
    if (a === undefined) continue;
    await query(`UPDATE ml_forecast_log SET actual = $3 WHERE model = 'merit-cutoff' AND series_key = $1 AND target_year = $2`, [f.series_key, f.target_year, a]);
    const e = a - Number(f.predicted); errs.push(e);
    if (Math.abs(e) <= 1.2816 * Number(f.sigma)) covered += 1;
  }
  const n = errs.length; const r3 = (v: number) => Math.round(v * 1000) / 1000;
  return { n, mae: n ? r3(errs.reduce((s, e) => s + Math.abs(e), 0) / n) : 0, rmse: n ? r3(Math.sqrt(errs.reduce((s, e) => s + e * e, 0) / n)) : 0, coverage80: n ? r3(covered / n) : null };
}

/** Remembers each forecast the first time it is made, so it can be checked when the real list comes out. */
async function logForecasts(version: string, params: MeritParams) {
  await ensureForecastLog();
  for (const s of params.series) {
    await query(`INSERT INTO ml_forecast_log (model, series_key, target_year, predicted, sigma, version) VALUES ('merit-cutoff',$1,$2,$3,$4,$5)
      ON CONFLICT (model, series_key, target_year) DO NOTHING`, [s.key, s.nextYear, s.predicted, s.sigma, version]);
  }
}

/** Every completed answer, by student and test. */
async function trainIrtFromDb() {
  const rows = await query<any>(`SELECT s.user_id, s.test_type, a.question_id, a.is_correct FROM mock_test_answers a
    JOIN mock_test_sessions s ON s.id = a.session_id WHERE s.completed_at IS NOT NULL AND a.chosen IS NOT NULL`);
  const rs: Response[] = rows.map((r) => ({ person: `${r.user_id}|${r.test_type}`, question: String(r.question_id), correct: r.is_correct === true }));
  const m = trainIrt(rs);
  const mt = m.metrics as any;
  // Check: enough answers, and it must predict held-out answers better than each question's own success rate.
  const passed = m.data.answersUsed >= MIN_IRT_ANSWERS && mt.logLossModel < mt.logLossBaseline && mt.accuracyModel >= mt.accuracyBaseline;
  return { ...m, passed };
}

/** Trains now, stores the version, and puts it in use if it passed its check. */
export async function trainAndPublish(name: SelfTrainingModel) {
  const m = name === 'merit-cutoff' ? await trainMeritFromDb() : await trainIrtFromDb();
  // Too little data to fit anything: nothing worth storing yet.
  if (name === 'merit-cutoff' ? !(m.params as MeritParams).series.length : (m.data as any).answersUsed === 0) return { name, version: null, inUse: false };
  const version = await saveCandidate(name, m.params, m.metrics, m.data);
  await decide(name, version, m.passed, m.passed ? 'auto: passed its check' : 'auto: did not beat the baseline');
  if (m.passed && name === 'merit-cutoff') await logForecasts(version, m.params as MeritParams);
  return { name, version, inUse: m.passed };
}

const running = new Map<string, Promise<unknown>>();
const lastCheck = new Map<string, number>();
/** Retrains a model when its newest version is over a day old (or it has none). Never throws. */
export async function retrainIfStale(name: SelfTrainingModel) {
  if (running.has(name)) return running.get(name);
  if (Date.now() - (lastCheck.get(name) ?? 0) < 60 * 60 * 1000) return null; // checked within the hour on this server
  lastCheck.set(name, Date.now());
  const p = (async () => {
    try {
      const last = await queryOne<any>(`SELECT MAX(trained_at) AS at FROM ml_models WHERE name = $1`, [name]).catch(() => null);
      if (last?.at && Date.now() - new Date(last.at).getTime() < RETRAIN_MS) return null;
      return await trainAndPublish(name);
    } catch (err: any) { console.error('[ml] retrain', name, err?.message); return null; }
    finally { running.delete(name); }
  })();
  running.set(name, p);
  return p;
}

/** The model in use, retraining it first when it is stale. */
export async function liveModel<P>(name: SelfTrainingModel) {
  await retrainIfStale(name);
  return approvedModel<P>(name);
}
