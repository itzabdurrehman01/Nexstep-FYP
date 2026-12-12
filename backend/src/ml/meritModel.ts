/**
 * Merit cutoff predictor and admission chance.
 *
 * Learns only from VERIFIED merit lists (official published closing merits), never from the sample
 * estimates. For each programme with at least MIN_YEARS real years it predicts next year's closing merit:
 *   - trend: a least-squares line through the years, with its slope shrunk toward zero (few points);
 *   - naive: the same as the latest year (the baseline every forecast must beat).
 * Both are backtested by predicting each programme's latest real year from its earlier years; the one with
 * the lower error is used, and the spread of its backtest errors becomes the prediction's uncertainty.
 * Admission chance = P(cutoff ≤ the student's aggregate) under that uncertainty (normal model).
 */
export const MIN_YEARS = 3;
const SHRINK = 2;          // ridge penalty on the slope, in "years²": small series get flatter trends
const MIN_SIGMA = 0.4;     // percentage points: never claim more precision than this

export interface MeritRow { university: string; program: string; test?: string | null; year: number; merit: number }
export interface SeriesForecast { key: string; university: string; program: string; test: string | null; years: number; lastYear: number; lastMerit: number; nextYear: number; predicted: number; sigma: number }
export interface MeritParams { method: 'trend' | 'naive'; sigma: number; series: SeriesForecast[] }

export const seriesKey = (university: string, program: string) => `${norm(university)}|${norm(program)}`;
const norm = (s: string) => String(s || '').toLowerCase().replace(/\(.*?\)/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();

/** Starting year of an academic year label: "2024-25" → 2024. */
export const yearOf = (label: string) => Number(String(label).slice(0, 4)) || NaN;

function fitTrend(pts: { x: number; y: number }[]) {
  const n = pts.length; const mx = pts.reduce((a, p) => a + p.x, 0) / n; const my = pts.reduce((a, p) => a + p.y, 0) / n;
  const sxy = pts.reduce((a, p) => a + (p.x - mx) * (p.y - my), 0); const sxx = pts.reduce((a, p) => a + (p.x - mx) ** 2, 0);
  const slope = sxy / (sxx + SHRINK);
  return (x: number) => my + slope * (x - mx);
}
const forecast = (pts: { x: number; y: number }[], x: number, method: 'trend' | 'naive') =>
  method === 'naive' ? pts[pts.length - 1].y : fitTrend(pts)(x);

/** One value per programme and year (the latest list of a year if there are several). */
export function groupSeries(rows: MeritRow[]) {
  const by = new Map<string, { university: string; program: string; test: string | null; pts: Map<number, number> }>();
  for (const r of rows) {
    if (!Number.isFinite(r.year) || !Number.isFinite(r.merit) || r.merit <= 0 || r.merit > 100) continue;
    const k = seriesKey(r.university, r.program);
    if (!by.has(k)) by.set(k, { university: r.university, program: r.program, test: r.test ?? null, pts: new Map() });
    by.get(k)!.pts.set(r.year, r.merit);
  }
  return [...by.entries()].map(([key, s]) => ({ key, ...s, pts: [...s.pts.entries()].sort((a, b) => a[0] - b[0]).map(([x, y]) => ({ x, y })) }));
}

/** Trains on verified rows; returns the parameters and honest backtest metrics. */
export function trainMerit(rows: MeritRow[]) {
  const series = groupSeries(rows);
  const usable = series.filter((s) => s.pts.length >= MIN_YEARS);
  // Backtest: predict each usable programme's latest year from the earlier ones.
  const errs: Record<'trend' | 'naive', number[]> = { trend: [], naive: [] };
  for (const s of usable) {
    const train = s.pts.slice(0, -1); const last = s.pts[s.pts.length - 1];
    if (train.length < MIN_YEARS - 1) continue;
    for (const m of ['trend', 'naive'] as const) errs[m].push(last.y - forecast(train, last.x, m));
  }
  const mae = (e: number[]) => (e.length ? e.reduce((a, v) => a + Math.abs(v), 0) / e.length : NaN);
  const rmse = (e: number[]) => (e.length ? Math.sqrt(e.reduce((a, v) => a + v * v, 0) / e.length) : NaN);
  const method: 'trend' | 'naive' = errs.trend.length && mae(errs.trend) < mae(errs.naive) ? 'trend' : 'naive';
  const sigma = Math.max(MIN_SIGMA, rmse(errs[method]) || MIN_SIGMA);
  // Share of backtest results inside the 80% range (±1.2816σ): checks the uncertainty is honest.
  const covered = errs[method].filter((e) => Math.abs(e) <= 1.2816 * sigma).length;
  const params: MeritParams = {
    method, sigma: round(sigma),
    series: usable.map((s) => {
      const last = s.pts[s.pts.length - 1]; const nextYear = last.x + 1;
      return { key: s.key, university: s.university, program: s.program, test: s.test, years: s.pts.length, lastYear: last.x, lastMerit: last.y,
        nextYear, predicted: round(Math.min(100, Math.max(0, forecast(s.pts, nextYear, method)))), sigma: round(sigma) };
    }),
  };
  const metrics = {
    backtestProgrammes: errs[method].length,
    chosenMethod: method,
    maeTrend: round(mae(errs.trend)), maeNaive: round(mae(errs.naive)),
    rmse: round(rmse(errs[method])),
    coverage80: errs[method].length ? round(covered / errs[method].length) : null,
    note: 'Mean absolute error in percentage points when predicting each programme\'s latest real year from its earlier years. naive = same as last year.',
  };
  const data = { verifiedRows: rows.length, programmes: series.length, programmesPredicted: usable.length, minYears: MIN_YEARS };
  return { params, metrics, data };
}

const round = (v: number) => (Number.isFinite(v) ? Math.round(v * 100) / 100 : v);

/** Standard normal CDF (Abramowitz–Stegun 26.2.17). */
export function phi(z: number) {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const d = 0.3989423 * Math.exp(-z * z / 2);
  const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return z > 0 ? 1 - p : p;
}

/** Prediction for one programme, and the chance a given aggregate clears it. */
export function predict(params: MeritParams, university: string, program: string, aggregate?: number) {
  const s = params.series.find((x) => x.key === seriesKey(university, program));
  if (!s) return null;
  const chance = Number.isFinite(aggregate) ? round(phi(((aggregate as number) - s.predicted) / s.sigma)) : null;
  return { ...s, low80: round(s.predicted - 1.2816 * s.sigma), high80: round(s.predicted + 1.2816 * s.sigma), chance };
}
