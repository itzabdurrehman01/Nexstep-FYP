/** Career-field model (random forest on RIASEC + psychology + technical) and the two new test parts. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { predictFields, predictProba, profileForestInfo, profileForestParity } from '../src/ml/profileForest.js';
import { PSYCH_QUESTIONS, TECH_QUESTIONS, publicTechnical, scorePsych, scoreTech, missingProfileAnswers } from '../src/data/profileQuestions.js';
import { careerField, matchCareer } from '../src/routes/careerAi.routes.js';

test('the TypeScript forest gives the same probabilities as scikit-learn', () => {
  for (const c of profileForestParity()) {
    const p = predictProba(c.x);
    for (const [k, v] of Object.entries(c.proba)) assert.ok(Math.abs(p[k] - v) < 0.002, `${c.title} ${k}: ${p[k]} vs ${v}`);
  }
  const info = profileForestInfo();
  assert.ok(info.metrics.accuracy > info.metrics.baseline.accuracy + 0.3, 'beats always-the-commonest-field by a wide margin');
  assert.ok(info.metrics.macroF1 > info.metrics.riasecOnly.macroF1, 'psychology + technical add to RIASEC alone');
});

test('technical answers are scored against the key, which students never receive', () => {
  const right = Object.fromEntries(TECH_QUESTIONS.map((q) => [q.id, q.answer]));
  assert.deepEqual(Object.values(scoreTech(right)), [100, 100, 100, 100, 100, 100]);
  const wrong = Object.fromEntries(TECH_QUESTIONS.map((q) => [q.id, (q.answer + 1) % q.options.length]));
  assert.deepEqual(Object.values(scoreTech(wrong)), [0, 0, 0, 0, 0, 0]);
  assert.ok(publicTechnical().every((q) => !('answer' in q)));
  // Right answers are spread over the four positions (no "always A").
  assert.ok(new Set(TECH_QUESTIONS.map((q) => q.answer)).size === 4);
});

test('psychology statements become 0-100 per trait, and unanswered questions are reported', () => {
  const all5 = Object.fromEntries(PSYCH_QUESTIONS.map((q) => [q.id, 5]));
  const all1 = Object.fromEntries(PSYCH_QUESTIONS.map((q) => [q.id, 1]));
  assert.ok(Object.values(scorePsych(all5)).every((v) => v === 100));
  assert.ok(Object.values(scorePsych(all1)).every((v) => v === 0));
  const tech = Object.fromEntries(TECH_QUESTIONS.map((q) => [q.id, 0]));
  assert.deepEqual(missingProfileAnswers(all5, tech), []);
  assert.deepEqual(missingProfileAnswers({ ...all5, p3: 9 }, { ...tech, t2: 7 }), ['p3', 't2']);
});

const profiles = {
  coder: { riasecPct: { R: 40, I: 85, A: 50, S: 30, E: 35, C: 70 }, psychPct: { detail: 80, innovation: 75, leadership: 40, empathy: 40, stress: 60, cooperation: 50 }, techPct: { logical: 100, numerical: 100, verbal: 50, spatial: 50, mechanical: 50, computing: 100 } },
  carer: { riasecPct: { R: 45, I: 60, A: 30, S: 90, E: 40, C: 50 }, psychPct: { detail: 70, innovation: 40, leadership: 45, empathy: 95, stress: 75, cooperation: 85 }, techPct: { logical: 50, numerical: 50, verbal: 100, spatial: 50, mechanical: 0, computing: 50 } },
  mechanic: { riasecPct: { R: 90, I: 55, A: 30, S: 30, E: 40, C: 50 }, psychPct: { detail: 70, innovation: 50, leadership: 40, empathy: 40, stress: 70, cooperation: 60 }, techPct: { logical: 50, numerical: 50, verbal: 0, spatial: 100, mechanical: 100, computing: 50 } },
  artist: { riasecPct: { R: 40, I: 45, A: 95, S: 50, E: 45, C: 25 }, psychPct: { detail: 50, innovation: 95, leadership: 45, empathy: 60, stress: 50, cooperation: 50 }, techPct: { logical: 50, numerical: 0, verbal: 100, spatial: 100, mechanical: 0, computing: 50 } },
  business: { riasecPct: { R: 30, I: 40, A: 40, S: 60, E: 95, C: 70 }, psychPct: { detail: 50, innovation: 60, leadership: 95, empathy: 50, stress: 70, cooperation: 60 }, techPct: { logical: 50, numerical: 100, verbal: 100, spatial: 0, mechanical: 0, computing: 50 } },
};

test('typical students get the field you would expect, with rules from the trees', () => {
  const expect: Record<keyof typeof profiles, string> = { coder: 'IT & Software', carer: 'Health & Medicine', mechanic: 'Engineering & Technical', artist: 'Media, Arts & Design', business: 'Business & Management' };
  for (const [name, p] of Object.entries(profiles)) {
    const { fields } = predictFields(p);
    assert.equal(fields[0].field, expect[name as keyof typeof profiles], name);
    assert.ok(fields[0].rules.length > 0 && fields[0].votes > 0, `${name} has rules`);
    assert.ok(fields[0].rules.some((r) => r.high), `${name}: at least one strength in its rule`);
  }
  // The mechanic's technical answers matter: "Machines" appears among the reasons.
  assert.ok(predictFields(profiles.mechanic).fields[0].rules.some((r) => r.feature === 'tech.mechanical' && r.high));
});

test('career matching blends in the field model for students who took all three parts', () => {
  assert.equal(careerField('Software Engineer'), 'IT & Software');
  assert.equal(careerField('Nurse'), 'Health & Medicine');
  const career = (title: string, code: string) => ({ id: title, title, category: '', riasecCode: code, description: '', streams: [], degrees: [], requiredSkills: [], pathway: '', demandLevel: null, startingSalaryPkr: null, avgSalaryPkr: null, educationLevels: [], typicalCutoffPct: null });
  const student = { level: 'class12', stream: 'FSc Pre-Engineering', riasec: 'ICR', skills: [], bestMarks: 80, targetCareer: null };
  const proba = { 'IT & Software': 0.6, 'Health & Medicine': 0.05, 'Engineering & Technical': 0.2 };
  const without = matchCareer(student, career('Nurse', 'SIR') as any);
  const withModel = matchCareer({ ...student, fieldProba: proba }, career('Nurse', 'SIR') as any);
  const se = matchCareer({ ...student, fieldProba: proba }, career('Software Engineer', 'ICR') as any);
  const seWithout = matchCareer(student, career('Software Engineer', 'ICR') as any);
  const interest = (m: any) => m.factors.find((f: any) => f.key === 'interests' || f.key === 'riasec').score;
  assert.ok(interest(withModel) < interest(without), 'a field the model rates low lowers the interest score');
  assert.ok(interest(se) >= interest(seWithout), 'the student\'s top field gets full marks on its share, so it does not drop');
  assert.ok(interest(se) > interest(withModel), 'the top field now ranks above a field the model rates low');
});

test('a career code that repeats a letter ("RCR") counts and names it once', () => {
  const career = (code: string) => ({ id: 'x', title: 'HVAC Technician', category: '', riasecCode: code, description: '', streams: [], degrees: [], requiredSkills: [], pathway: '', demandLevel: null, startingSalaryPkr: null, avgSalaryPkr: null, educationLevels: [], typicalCutoffPct: null });
  const student = { level: 'dae', stream: 'Electronics', riasec: 'RIC', skills: [], bestMarks: 70, targetCareer: null };
  const f = (code: string) => matchCareer(student, career(code) as any).factors.find((x: any) => x.key === 'interests' || x.key === 'riasec');
  assert.equal((f('RCR').note.match(/Realistic/g) || []).length, 1, f('RCR').note);
  assert.ok(f('RCR').score <= f('RC').score + 1, 'a repeated letter does not add points');
});

test('an even profile or a near tie is reported as a close call, a clear profile is not', async () => {
  const { resultConfidence } = await import('../src/ml/profileForest.js');
  const clear = predictFields(profiles.business);
  assert.equal(resultConfidence(profiles.business, clear.fields).level, 'clear');
  // Like a real result: everything rated high, every technical question right.
  const even = { riasecPct: { R: 100, I: 84, A: 64, S: 76, E: 80, C: 84 }, psychPct: { detail: 75, innovation: 75, leadership: 50, empathy: 50, stress: 75, cooperation: 50 }, techPct: { logical: 100, numerical: 100, verbal: 100, spatial: 100, mechanical: 100, computing: 100 } };
  const c = resultConfidence(even, [{ probability: 0.329 }, { probability: 0.285 }]);
  assert.equal(c.level, 'close');
  assert.ok(c.reasons.some((r) => /4 points apart/.test(r.en)), JSON.stringify(c.reasons));
  assert.ok(c.reasons.some((r) => /every technical question right/.test(r.en)));
  assert.ok(c.tip && /Strongly agree/.test(c.tip.en));
  const flat = resultConfidence({ ...even, riasecPct: { R: 60, I: 62, A: 58, S: 60, E: 61, C: 59 } }, [{ probability: 0.2 }, { probability: 0.18 }]);
  assert.ok(flat.reasons.some((r) => /all six interest types/.test(r.en)));
});
