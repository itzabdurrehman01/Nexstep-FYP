/** Mock-test questions: which tests each class sees, and how Gemini output is parsed and answer-checked. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { ALL_TEST_IDS, ENTRY_TESTS, entryTestsFor, testSpec } from '../src/data/mockTests.js';
import { checkPrompt, keepConfirmed, parseGenerated, targetFor, writePrompt } from '../src/services/aiQuestionBank.js';

test('each class and group sees the right entry tests', () => {
  const ids = (level: any, stream: any) => entryTestsFor(level, stream).map((t) => t.id);
  assert.deepEqual(ids('class8', null), ['CADET']);
  assert.ok(ids('class12', 'FSc Pre-Medical').includes('AKU'));
  assert.ok(ids('class12', 'FSc Pre-Engineering').includes('GIKI'));
  assert.ok(ids('class12', 'FA / Humanities').includes('LAT'));
  assert.ok(ids('university', null).includes('HAT') && ids('university', null).includes('CSS-MPT'));
  assert.equal(ids(null, null).length, Object.keys(ENTRY_TESTS).length);
  assert.ok(entryTestsFor('class12', 'ICS').every((t) => !('pattern' in t)), 'the Gemini pattern is not sent to students');
});

const sample = JSON.stringify([
  { question: 'What is 2 + 2?', options: ['3', '4', '5', '6'], answer: 1, difficulty: 'Easy', explanation: '2 + 2 = 4.' },
  { question: 'Which is a noble gas?', options: ['Argon', 'Oxygen', 'Nitrogen', 'Chlorine'], answer: 0, difficulty: 'Easy', explanation: 'Argon is in Group 18.' },
  { question: 'Bad: repeated options', options: ['A', 'A', 'B', 'C'], answer: 0 },
  { question: 'Bad: all of the above', options: ['x', 'y', 'z', 'All of the above'], answer: 3 },
  { question: 'Bad: key out of range', options: ['p', 'q', 'r', 's'], answer: 7 },
]);

test('Gemini output: only well-formed questions are kept', () => {
  const qs = parseGenerated('Here you go:\n```json\n' + sample + '\n```', 'Quantitative');
  assert.equal(qs.length, 2);
  assert.equal(qs[0].answer, 1);
  assert.equal(qs[0].subject, 'Quantitative');
  assert.deepEqual(parseGenerated('not json', 'X'), []);
});

test('the answer check keeps only questions whose key the second pass confirms', () => {
  const qs = parseGenerated(sample, 'Quantitative');
  // Second pass agrees on Q1 (B) and disagrees on Q2 (says C, key is A).
  assert.equal(keepConfirmed(qs, '[{"q":1,"answer":"B","sure":true},{"q":2,"answer":"C","sure":true}]').length, 1);
  // Not sure → dropped even if the letter matches.
  assert.equal(keepConfirmed(qs, '[{"q":1,"answer":"B","sure":false},{"q":2,"answer":"A","sure":true}]').length, 1);
  assert.equal(keepConfirmed(qs, 'garbage').length, 0);
});

test('prompts ask for past-paper style, not copies, and hide the key from the checker', () => {
  const p = writePrompt('MDCAT', 'Biology', 10, ['Which organelle makes ATP?']);
  assert.match(p, /past papers/);
  assert.match(p, /do not copy any real past-paper question/i);
  assert.match(p, /Which organelle makes ATP\?/);
  const c = checkPrompt('MDCAT', parseGenerated(sample, 'Biology'));
  assert.doesNotMatch(c, /"answer":\s*[0-3]/);
  assert.doesNotMatch(c, /explanation/);
});

test('every class starting test has an AI spec on its own syllabus', () => {
  const starting = ALL_TEST_IDS.filter((id) => id.startsWith('PLACEMENT_'));
  assert.deepEqual(starting, ['PLACEMENT_CLASS8', 'PLACEMENT_CLASS9', 'PLACEMENT_CLASS10', 'PLACEMENT_CLASS11', 'PLACEMENT_CLASS12', 'PLACEMENT_DAE', 'PLACEMENT_UNIVERSITY']);
  const s = testSpec('PLACEMENT_CLASS10')!;
  assert.equal(s.kind, 'placement');
  assert.match(s.pattern, /Class 10/);
  assert.ok(s.subjects.includes('Physics'));
  const p = writePrompt('PLACEMENT_CLASS10', 'Physics', 10, []);
  assert.match(p, /textbook syllabus/);
  assert.doesNotMatch(p, /past papers/);
  assert.equal(targetFor('PLACEMENT_CLASS10'), 45);
  assert.equal(targetFor('MDCAT'), 60);
  assert.equal(testSpec('NOPE'), null);
});

test('answer-key check: flags a likely wrong key from student answers, not a merely hard question', async () => {
  const { suspectReason } = await import('../src/services/aiQuestionBank.js');
  const c = (correct: string, A: number, B: number, C: number, D: number) => ({ correct, answers: A + B + C + D, right: ({ A, B, C, D } as any)[correct], byOption: { A, B, C, D } });
  assert.match(suspectReason(c('A', 2, 15, 2, 1))!, /key may be wrong/);          // 10% chose the key, 75% chose B
  assert.match(suspectReason(c('A', 1, 6, 7, 6))!, /Check the question/);         // 5% right, answers spread out
  assert.equal(suspectReason(c('A', 6, 5, 5, 4)), null);                          // hard but plausible (30% right)
  assert.equal(suspectReason(c('A', 0, 5, 1, 1)), null);                          // too few answers to judge
});
