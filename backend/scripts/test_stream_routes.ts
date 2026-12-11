/**
 * Interest-first career matching: a student's group is a route, never a wall.
 * Run: npm run test:routes
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { careerRoute, careerNeed } from '../src/services/streamRoutes.js';
import { matchCareer } from '../src/routes/careerAi.routes.js';

const SWE = { title: 'Software Engineer', streams: ['ICS', 'FSc Pre-Engineering', 'A-Levels', 'DAE'] };
const MBBS = { title: 'Doctor (MBBS)', streams: ['FSc Pre-Medical', 'A-Levels'] };
const CIVIL = { title: 'Civil Engineer', streams: ['FSc Pre-Engineering', 'A-Levels', 'DAE'] };
const LAWYER = { title: 'Lawyer', streams: [] as string[] };
const CA = { title: 'Chartered Accountant', streams: ['ICom', 'A-Levels', 'ICS', 'FA / Humanities'] };

test('career needs are read from their usual groups', () => {
  assert.equal(careerNeed(SWE.streams), 'computing');
  assert.equal(careerNeed(MBBS.streams), 'medical');
  assert.equal(careerNeed(CIVIL.streams), 'engineering');
  assert.equal(careerNeed(CA.streams), 'commerce');
  assert.equal(careerNeed([]), 'open');
});

test('Arts (FA) student interested in Computer Science gets a bridge, not a block', () => {
  const r = careerRoute({ level: 'class12', stream: 'FA / Humanities' }, SWE);
  assert.equal(r.kind, 'bridge');
  assert.ok(r.steps.some((s) => /additional subject/i.test(s)), 'explains additional Mathematics');
  assert.ok(r.points > 5);
});

test('first-year students are told to change group early', () => {
  const r = careerRoute({ level: 'class11', stream: 'FA / Humanities' }, SWE);
  assert.ok(r.steps.some((s) => /changing group now/i.test(s)));
});

test('Pre-Medical to computing is an easier bridge (deficiency courses)', () => {
  const r = careerRoute({ level: 'class12', stream: 'FSc Pre-Medical' }, SWE);
  assert.equal(r.kind, 'bridge');
  assert.equal(r.difficulty, 1);
  assert.ok(r.steps.some((s) => /deficiency/i.test(s)));
});

test('FA to MBBS is an honest hard switch with alternatives', () => {
  const r = careerRoute({ level: 'class12', stream: 'FA / Humanities' }, MBBS);
  assert.equal(r.kind, 'switch');
  assert.ok(r.steps.some((s) => /Psychology/.test(s)));
});

test('usual and open routes', () => {
  assert.equal(careerRoute({ level: 'class12', stream: 'ICS' }, SWE).kind, 'direct');
  assert.equal(careerRoute({ level: 'class12', stream: 'FA / Humanities' }, LAWYER).kind, 'open');
  assert.equal(careerRoute({ level: 'class10', stream: 'Science (Computer Science)' }, SWE).kind, 'via');
  assert.equal(careerRoute({ level: 'class8', stream: null }, MBBS).kind, 'via');
  assert.equal(careerRoute({ level: 'dae', stream: 'DAE' }, CIVIL).kind, 'direct');
});

test('ranking is interest-first: an FA student who loves tech sees Software Engineer above a group-matched career they do not enjoy', () => {
  const student = { level: 'class12', stream: 'FA / Humanities', riasec: 'ICR', skills: [], bestMarks: 80, targetCareer: null };
  const career = (title: string, riasecCode: string, streams: string[]) => ({
    id: title, title, category: 'x', riasecCode, description: '', streams, degrees: [], requiredSkills: [], pathway: '',
    demandLevel: null, startingSalaryPkr: null, avgSalaryPkr: null, educationLevels: [], typicalCutoffPct: null,
  });
  const swe = matchCareer(student, career('Software Engineer', 'ICR', SWE.streams));
  const journalist = matchCareer(student, career('Journalist', 'AES', []));
  assert.ok(swe.score > journalist.score, `${swe.score} > ${journalist.score}`);
  assert.equal(swe.route.kind, 'bridge');
  assert.equal(swe.factors.reduce((a, f) => a + f.max, 0), 100);
});
