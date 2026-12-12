/**
 * Item Response Theory (Rasch / 1-parameter logistic) model of the mock tests.
 *
 *   P(student s answers question q correctly) = σ(θ_s − b_q)
 *
 * θ_s is the student's ability on one test, b_q the question's difficulty, both learnt from logged
 * answers by maximum a-posteriori estimation (standard-normal priors keep estimates sane with little
 * data). Accuracy is measured on 20% of answers held out from training, against the baseline of each
 * question's own success rate. Uses: questions chosen near the student's level, a predicted score on the
 * full test, and questions whose difficulty suggests a wrong answer key.
 */
export interface Response { person: string; question: string; correct: boolean }
export interface IrtParams { difficulty: Record<string, number>; ability: Record<string, number>; counts: Record<string, number> }

export const MIN_PER_QUESTION = 5;
export const MIN_PER_PERSON = 5;
const sigmoid = (z: number) => 1 / (1 + Math.exp(-z));

/** Deterministic split, so the reported accuracy does not change between identical runs. */
const hashFrac = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return ((h >>> 0) % 1000) / 1000; };

export function fitRasch(rs: Response[], iters = 60) {
  const theta = new Map<string, number>(); const b = new Map<string, number>();
  for (const r of rs) { theta.set(r.person, 0); b.set(r.question, 0); }
  const byP = new Map<string, Response[]>(); const byQ = new Map<string, Response[]>();
  for (const r of rs) { (byP.get(r.person) ?? byP.set(r.person, []).get(r.person)!).push(r); (byQ.get(r.question) ?? byQ.set(r.question, []).get(r.question)!).push(r); }
  for (let it = 0; it < iters; it++) {
    // One Newton step per parameter, alternating, with N(0,1) priors (prior adds −x to the gradient, −1 to the Hessian).
    for (const [p, list] of byP) {
      const t = theta.get(p)!; let g = -t; let h = -1;
      for (const r of list) { const pr = sigmoid(t - b.get(r.question)!); g += (r.correct ? 1 : 0) - pr; h -= pr * (1 - pr); }
      theta.set(p, clamp(t - g / h));
    }
    for (const [q, list] of byQ) {
      const d = b.get(q)!; let g = -d; let h = -1;
      for (const r of list) { const pr = sigmoid(theta.get(r.person)! - d); g += pr - (r.correct ? 1 : 0); h -= pr * (1 - pr); }
      b.set(q, clamp(d - g / h));
    }
  }
  return { theta, b };
}
const clamp = (v: number) => Math.max(-6, Math.min(6, v));

/** Keeps questions and students with enough answers (repeated, because dropping one can drop the other). */
export function filterResponses(rs: Response[]) {
  let cur = rs;
  for (let i = 0; i < 5; i++) {
    const nq = new Map<string, number>(); const np = new Map<string, number>();
    for (const r of cur) { nq.set(r.question, (nq.get(r.question) ?? 0) + 1); np.set(r.person, (np.get(r.person) ?? 0) + 1); }
    const next = cur.filter((r) => (nq.get(r.question) ?? 0) >= MIN_PER_QUESTION && (np.get(r.person) ?? 0) >= MIN_PER_PERSON);
    if (next.length === cur.length) break;
    cur = next;
  }
  return cur;
}

export function trainIrt(all: Response[]) {
  const rs = filterResponses(all);
  const test = rs.filter((r) => hashFrac(`${r.person}|${r.question}`) < 0.2);
  const train = rs.filter((r) => hashFrac(`${r.person}|${r.question}`) >= 0.2);
  const fitted = fitRasch(train);
  // Baseline: each question's success rate in training (smoothed toward 50%).
  const rate = new Map<string, [number, number]>();
  for (const r of train) { const v = rate.get(r.question) ?? [1, 2]; v[0] += r.correct ? 1 : 0; v[1] += 1; rate.set(r.question, v); }
  const scored = test.filter((r) => fitted.theta.has(r.person) && fitted.b.has(r.question));
  const ll = (p: number, y: boolean) => -Math.log(Math.min(1 - 1e-6, Math.max(1e-6, y ? p : 1 - p)));
  let llModel = 0; let llBase = 0; let accModel = 0; let accBase = 0;
  const pairs: [number, boolean][] = [];
  for (const r of scored) {
    const pm = sigmoid(fitted.theta.get(r.person)! - fitted.b.get(r.question)!); const [c, n] = rate.get(r.question) ?? [1, 2]; const pb = c / n;
    llModel += ll(pm, r.correct); llBase += ll(pb, r.correct);
    accModel += (pm >= 0.5) === r.correct ? 1 : 0; accBase += (pb >= 0.5) === r.correct ? 1 : 0;
    pairs.push([pm, r.correct]);
  }
  const n = scored.length || 1;
  // Final parameters use every answer.
  const full = fitRasch(rs);
  const counts: Record<string, number> = {};
  for (const r of rs) counts[r.question] = (counts[r.question] ?? 0) + 1;
  const params: IrtParams = {
    difficulty: Object.fromEntries([...full.b].map(([k, v]) => [k, round(v)])),
    ability: Object.fromEntries([...full.theta].map(([k, v]) => [k, round(v)])),
    counts,
  };
  const metrics = {
    heldOutAnswers: scored.length,
    logLossModel: round(llModel / n), logLossBaseline: round(llBase / n),
    accuracyModel: round(accModel / n), accuracyBaseline: round(accBase / n),
    auc: round(auc(pairs)),
    note: 'On 20% of answers held out from training. Baseline = each question\'s own success rate. Lower log-loss is better.',
  };
  const data = { answersLogged: all.length, answersUsed: rs.length, questions: full.b.size, studentTests: full.theta.size, minPerQuestion: MIN_PER_QUESTION, minPerStudent: MIN_PER_PERSON };
  return { params, metrics, data };
}

function auc(pairs: [number, boolean][]) {
  const pos = pairs.filter((p) => p[1]).map((p) => p[0]); const neg = pairs.filter((p) => !p[1]).map((p) => p[0]);
  if (!pos.length || !neg.length) return NaN;
  let win = 0; for (const a of pos) for (const c of neg) win += a > c ? 1 : a === c ? 0.5 : 0;
  return win / (pos.length * neg.length);
}
const round = (v: number) => (Number.isFinite(v) ? Math.round(v * 1000) / 1000 : v);

/** Chance a student of ability θ answers a question of difficulty b correctly. */
export const pCorrect = (theta: number, b: number) => sigmoid(theta - b);

/**
 * Picks `n` questions for a student of ability θ: those whose difficulty is close to θ are most likely
 * (that is where a test learns the most about the student); questions with no estimate count as average.
 */
export function pickAdaptive<T extends { id: string }>(pool: T[], n: number, theta: number, difficulty: Record<string, number>, rand = Math.random) {
  const items = pool.map((q) => ({ q, w: Math.exp(-(((difficulty[q.id] ?? 0) - theta) ** 2) / 2) + 0.05 }));
  const out: T[] = [];
  while (out.length < n && items.length) {
    const total = items.reduce((a, x) => a + x.w, 0); let r = rand() * total; let i = 0;
    while (i < items.length - 1 && r > items[i].w) { r -= items[i].w; i += 1; }
    out.push(items.splice(i, 1)[0].q);
  }
  return out;
}

/** Expected score (%) on a whole question bank for ability θ. */
export function expectedScore(theta: number, difficulties: number[]) {
  if (!difficulties.length) return null;
  return Math.round((difficulties.reduce((a, b) => a + pCorrect(theta, b), 0) / difficulties.length) * 100);
}
