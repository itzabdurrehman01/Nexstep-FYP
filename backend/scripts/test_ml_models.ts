/** NexStep's trained models: merit forecast, IRT, job field and semantic matching (no database needed). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { predict, trainMerit, type MeritRow } from '../src/ml/meritModel.js';
import { expectedScore, pickAdaptive, trainIrt, type Response } from '../src/ml/irtModel.js';
import { classifyJobField, jobFieldModelInfo } from '../src/ml/jobFieldModel.js';
import { semanticModelInfo, similarity } from '../src/ml/semanticModel.js';

// Deterministic random numbers so the tests never flake.
function rng(seed: number) { return () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; }; }
const gauss = (r: () => number) => Math.sqrt(-2 * Math.log(r() + 1e-12)) * Math.cos(2 * Math.PI * r());

test('merit model: a steadily rising cutoff is forecast to keep rising, with a sensible chance', () => {
  const rows: MeritRow[] = [];
  for (let y = 2017; y <= 2024; y++) rows.push({ university: 'Test Medical College', program: 'MBBS', year: y, merit: 88 + (y - 2017) * 0.8 });
  for (let y = 2017; y <= 2024; y++) rows.push({ university: 'Flat College', program: 'BDS', year: y, merit: 85 + ((y % 2) ? 0.2 : -0.2) });
  rows.push({ university: 'Two Years Only', program: 'BS', year: 2023, merit: 70 }, { university: 'Two Years Only', program: 'BS', year: 2024, merit: 71 });
  const m = trainMerit(rows);
  assert.equal(m.params.series.length, 2, 'programmes with under 3 years are left out');
  const p = predict(m.params, 'Test Medical College', 'MBBS', 95)!;
  assert.equal(p.nextYear, 2025);
  assert.ok(p.predicted > 93 && p.predicted < 95.5, `forecast ${p.predicted}`);
  assert.ok(p.low80 < p.predicted && p.predicted < p.high80);
  assert.ok(predict(m.params, 'Test Medical College', 'MBBS', 99)!.chance! > 0.9);
  assert.ok(predict(m.params, 'Test Medical College', 'MBBS', 80)!.chance! < 0.05);
  assert.equal(predict(m.params, 'Nowhere', 'MBBS', 90), null);
});

test('IRT: recovers simulated difficulty and beats the per-question baseline on held-out answers', () => {
  const r = rng(7); const rs: Response[] = [];
  const b = Array.from({ length: 60 }, () => gauss(r) * 1.2);
  for (let s = 0; s < 300; s++) {
    const theta = gauss(r);
    for (let q = 0; q < 60; q++) if (r() < 0.5) rs.push({ person: `s${s}|ECAT`, question: `q${q}`, correct: r() < 1 / (1 + Math.exp(-(theta - b[q]))) });
  }
  const m = trainIrt(rs);
  const est = b.map((_, q) => m.params.difficulty[`q${q}`]);
  const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
  const mb = mean(b), me = mean(est);
  const corr = b.reduce((s, x, i) => s + (x - mb) * (est[i] - me), 0) / Math.sqrt(b.reduce((s, x) => s + (x - mb) ** 2, 0) * est.reduce((s, x) => s + (x - me) ** 2, 0));
  assert.ok(corr > 0.9, `difficulty recovery r = ${corr}`);
  const mt = m.metrics as any;
  assert.ok(mt.logLossModel < mt.logLossBaseline && mt.accuracyModel > mt.accuracyBaseline, JSON.stringify(mt));
});

test('IRT: adaptive picks favour questions near the student, and the predicted score is a percentage', () => {
  const pool = Array.from({ length: 200 }, (_, i) => ({ id: `q${i}` }));
  const diff: Record<string, number> = Object.fromEntries(pool.map((q, i) => [q.id, (i - 100) / 25]));
  const picked = pickAdaptive(pool, 20, 2, diff, rng(3));
  assert.equal(picked.length, 20);
  assert.equal(new Set(picked.map((q) => q.id)).size, 20);
  const avg = picked.reduce((s, q) => s + diff[q.id], 0) / 20;
  assert.ok(avg > 0.8, `average difficulty ${avg} should be near ability 2`);
  const score = expectedScore(0, [-1, 0, 1])!;
  assert.ok(score > 40 && score < 60, String(score));
});

test('job field: TypeScript matches the Python model exactly and beats the baseline', () => {
  for (const p of jobFieldModelInfo.parity) {
    const r = classifyJobField(p.text);
    assert.equal(r.field, p.label, p.text);
    assert.ok(Math.abs(r.prob - p.prob) < 1e-4, `${p.text}: ${r.prob} vs ${p.prob}`);
  }
  assert.ok(jobFieldModelInfo.metrics.cvMacroF1 > jobFieldModelInfo.metrics.baselineMacroF1 + 0.3);
  assert.equal(classifyJobField('Medical Officer (BPS-17)', 'Health Department').field, 'Health & Medicine');
});

test('semantic match: TypeScript matches Python, and related titles are closer than unrelated ones', (t) => {
  const info = semanticModelInfo();
  if (!info) { t.skip('semanticVectors.json not built yet (ml/src/semantic/build_vectors.py)'); return; }
  for (const p of info.parity) assert.ok(Math.abs(similarity(p.a, p.b) - p.sim) < 1e-3, `${p.a} ~ ${p.b}`);
  assert.ok(similarity('Staff Nurse', 'Registered Nurse') > similarity('Staff Nurse', 'Software Engineer'));
  assert.ok(similarity('Frontend Engineer', 'React Developer') > similarity('Frontend Engineer', 'Accountant'));
  assert.equal(similarity('zzqx', 'Nurse'), 0);
  assert.ok(info.metrics.relatedOccupationsAuc > 0.7);
});

test('career fit: DAE trades are read from the stream text', async () => {
  const { tradeOf } = await import('../src/ml/careerFitModel.js');
  assert.equal(tradeOf('Electronics'), 'Electronics');
  assert.equal(tradeOf('DAE Electrical Technology'), 'Electrical');
  assert.equal(tradeOf('Computer / IT'), 'Computer / IT');
  assert.equal(tradeOf('Civil'), 'Civil');
  assert.equal(tradeOf('FA / Humanities'), null);
});

test('career fit: a DAE Electronics student is routed to electrical careers before web development', async () => {
  const { careerRoute, studentTrade } = await import('../src/services/streamRoutes.js');
  const student = { level: 'dae', stream: 'Electronics' };
  assert.equal(studentTrade(student), 'Electronics');
  assert.equal(studentTrade({ level: 'class12', stream: 'ICS' }), null);
  const allGroups = ['FSc Pre-Medical', 'FSc Pre-Engineering', 'ICS', 'ICom', 'FA / Humanities', 'A-Levels', 'DAE'];
  const ee = careerRoute(student, { title: 'Electrical Engineer', streams: ['FSc Pre-Engineering', 'A-Levels', 'DAE'] });
  const web = careerRoute(student, { title: 'Web Developer', streams: allGroups });
  const chef = careerRoute(student, { title: 'Chef / Culinary Professional', streams: allGroups });
  assert.equal(ee.kind, 'direct');
  assert.ok(ee.points > web.points + 15, `electrical ${ee.points} vs web ${web.points}`);
  assert.ok(chef.points < 5 && chef.kind === 'switch', `chef ${chef.kind} ${chef.points}`);
  // An FSc student's routes are unchanged by the trade model.
  assert.equal(careerRoute({ level: 'class12', stream: 'ICS' }, { title: 'Web Developer', streams: allGroups }).kind, 'open');
});

test('career fit: degrees for DAE Electronics and DAE Civil', async () => {
  const { rankDegreesForTrade } = await import('../src/ml/careerFitModel.js');
  const { default: degrees } = await import('../src/data/degreesSeed.json', { with: { type: 'json' } });
  const top = (t: string) => rankDegreesForTrade(t, degrees as any[], 3).map((r) => r.degree.id);
  assert.ok(top('Electronics').includes('be-ee'), top('Electronics').join(','));
  assert.ok(!top('Electronics').some((id) => /^bs-(cs|it|se)$|mbbs|bba/.test(id)));
  assert.equal(top('Civil')[0], 'be-civil');
  const civil = rankDegreesForTrade('Civil', degrees as any[], 1)[0];
  assert.equal(civil.daeRoute, true); // eligibility says "DAE Civil"
});
