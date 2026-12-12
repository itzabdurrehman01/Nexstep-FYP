/** Pass criteria for choosing a class (src/services/passMarks.ts): 40% pass mark, 45% Intermediate for university. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BOARD_PASS_PCT, HEC_BACHELOR_MIN_PCT, passProblem } from '../src/services/passMarks.js';

test('the pass mark is 40% and university needs 45% in Intermediate', () => {
  assert.equal(BOARD_PASS_PCT, 40);
  assert.equal(HEC_BACHELOR_MIN_PCT, 45);
});

test('a failed last exam blocks Classes 8–10; 40% and above passes', () => {
  for (const level of ['class8', 'class9', 'class10']) {
    assert.match(passProblem(level, { matricPct: 39.9 })!, /below the 40% pass mark/);
    assert.equal(passProblem(level, { matricPct: 40 }), null);
    assert.equal(passProblem(level, { matricPct: 85 }), null);
  }
});

test('failed Matric blocks Class 11, Class 12 and DAE', () => {
  for (const level of ['class11', 'class12', 'dae']) {
    assert.match(passProblem(level, { matricPct: 35 })!, /Matric is below the 40% pass mark/);
    assert.equal(passProblem(level, { matricPct: 60 }), null);
  }
  assert.match(passProblem('class12', { matricPct: 70, fscPct: 30 })!, /FSc Part 1 is below/);
  assert.equal(passProblem('class11', { matricPct: 70, fscPct: 10 }), null, 'FSc is not judged for 1st year');
});

test('university needs a passed Matric and at least 45% in Intermediate', () => {
  assert.match(passProblem('university', { matricPct: 30, fscPct: 70 })!, /Matric/);
  assert.match(passProblem('university', { matricPct: 70, fscPct: 38 })!, /below the 40% pass mark/);
  assert.match(passProblem('university', { matricPct: 70, fscPct: 44 })!, /at least 45% in Intermediate/);
  assert.equal(passProblem('university', { matricPct: 70, fscPct: 45 }), null);
});

test('missing marks or no class are not judged (the form asks for them separately)', () => {
  assert.equal(passProblem('class11', {}), null);
  assert.equal(passProblem('class11', { matricPct: '' }), null);
  assert.equal(passProblem(null, { matricPct: 10 }), null);
  assert.match(passProblem('class11', { matricPct: '25' })!, /25%/);
});

test('the website and app copies use the same thresholds', () => {
  for (const f of ['../../frontend/src/utils/passMarks.js', '../../mobile/src/utils/passMarks.ts']) {
    const src = readFileSync(new URL(f, import.meta.url), 'utf8');
    assert.match(src, /BOARD_PASS_PCT = 40;/, f);
    assert.match(src, /HEC_BACHELOR_MIN_PCT = 45;/, f);
  }
});
