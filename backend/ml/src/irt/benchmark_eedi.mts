/**
 * Benchmarks NexStep's IRT trainer (src/ml/irtModel.ts — the exact code the API runs) on real student answers:
 * the Eedi NeurIPS 2020 Education Challenge, task 3/4 (1.38M answers to 948 maths questions; CC BY-NC-ND 4.0,
 * used here only for evaluation, never shipped). Same 20% hold-out and metrics as production training.
 *
 * Run (from backend/):  npx tsx ml/src/irt/benchmark_eedi.mts [path to train_task_3_4.csv]
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { trainIrt, type Response } from '../../../src/ml/irtModel.ts';

const file = process.argv[2] ?? `${process.env.NEXSTEP_DATASETS ?? '../datasets'}/eedi-neurips-2020/data/train_data/train_task_3_4.csv`;
const lines = readFileSync(file, 'utf8').split(/\r?\n/);
const head = lines[0].split(',');
const qi = head.indexOf('QuestionId'), ui = head.indexOf('UserId'), ci = head.indexOf('IsCorrect');
const rs: Response[] = [];
for (let i = 1; i < lines.length; i++) {
  const p = lines[i].split(','); if (p.length < head.length) continue;
  rs.push({ person: p[ui], question: p[qi], correct: p[ci] === '1' });
}
const t0 = Date.now();
const m = trainIrt(rs);
const secs = (Date.now() - t0) / 1000;
console.log(JSON.stringify({ answers: rs.length, seconds: secs, metrics: m.metrics, data: m.data }, null, 1));
const r = m.metrics as any;
writeFileSync(new URL('../../reports/irt_eedi_benchmark.md', import.meta.url), `# IRT trainer — benchmark on real student answers

NexStep's own IRT (Rasch) trainer, \`src/ml/irtModel.ts\`, run unchanged on the Eedi NeurIPS 2020 Education Challenge data
(task 3/4: ${rs.length.toLocaleString()} answers to maths questions by real students; Eedi / Microsoft Research, CC BY-NC-ND 4.0 —
used only to evaluate the method; nothing from it is shipped or stored in NexStep). Same 20% hold-out as production training.

\`\`\`
${JSON.stringify(m.metrics, null, 2)}
\`\`\`

Trained on ${JSON.stringify(m.data)} in ${secs.toFixed(1)} s.
`);
