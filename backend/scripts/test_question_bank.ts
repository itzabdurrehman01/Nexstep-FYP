/** Mock-test question banks: the hand-written sets are well formed, and Gemini output is parsed and answer-checked. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { MORE_BANK } from '../src/data/entryTestBankMore.js';
import { ENTRY_TESTS, entryTestsFor } from '../src/data/mockTests.js';
import { checkPrompt, keepConfirmed, parseGenerated, writePrompt } from '../src/services/aiQuestionBank.js';

test('every new test has 20 well-formed questions in its own sections', () => {
  for (const [id, qs] of Object.entries(MORE_BANK)) {
    assert.ok(ENTRY_TESTS[id], `${id} is a known test`);
    assert.equal(qs.length, 20, `${id} has 20 questions`);
    const stems = new Set<string>();
    for (const [subject, difficulty, question, a, b, c, d, key] of qs) {
      assert.ok(ENTRY_TESTS[id].subjects.includes(subject), `${id}: "${subject}" is one of its sections`);
      assert.ok(['Easy', 'Medium', 'Hard'].includes(difficulty));
      assert.equal(new Set([a, b, c, d].map((o) => o.toLowerCase())).size, 4, `${id}: four different options for "${question}"`);
      assert.ok('ABCD'.includes(key));
      assert.ok(!stems.has(question), `${id}: "${question}" appears once`);
      stems.add(question);
    }
  }
});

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
