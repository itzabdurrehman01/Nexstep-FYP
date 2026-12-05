import assert from 'node:assert/strict';
import { parseGmail, nameProblem, passwordProblem, phoneProblem, percentProblem, amountProblem } from './accountRules.js';

assert.equal(parseGmail('').ok, false);
assert.equal(parseGmail('not-an-email').ok, false);
assert.equal(parseGmail('user@yahoo.com').ok, true);
assert.equal(parseGmail('user@yahoo.com').email, 'user@yahoo.com');
assert.equal(parseGmail('232486@students.au.edu.pk').ok, true);
assert.equal(parseGmail('real.student@gmail.com').ok, true);
assert.equal(parseGmail('real.student@gmail.com').email, 'real.student@gmail.com');

assert.equal(nameProblem(''), 'Enter your name.');
assert.match(nameProblem('A'), /at least 2/);
assert.match(nameProblem('John123'), /numbers/);
assert.match(nameProblem('John@Doe'), /symbols/);
assert.equal(nameProblem('Maryam Bibi'), null);
assert.equal(nameProblem("O'Connor"), null);
assert.equal(nameProblem('Fatima-Zahra'), null);

assert.match(passwordProblem('short'), /at least 10 characters/i);
assert.match(passwordProblem('password1!'), /uppercase letter/i);
assert.match(passwordProblem('PASSWORD1!'), /lowercase letter/i);
assert.match(passwordProblem('Password!!'), /a number/i);
assert.match(passwordProblem('Password12'), /special character/i);
assert.equal(passwordProblem('Password1!'), null);

// Email format edge cases.
assert.equal(parseGmail('abdur@gmail').ok, false);
assert.equal(parseGmail('abdur@@gmail.com').ok, false);
assert.equal(parseGmail('ab..c@gmail.com').ok, false);
assert.equal(parseGmail('abdur gmail.com').ok, false);
assert.equal(parseGmail('  Abdurrehman@Gmail.COM ').email, 'abdurrehman@gmail.com');

// Phone: 11 digits starting with 03; spaces and dashes allowed; empty is allowed.
for (const ok of ['', '0300 1234567', '03001234567', '0300-1234567']) {
  assert.equal(phoneProblem(ok), null, ok);
}
for (const bad of ['0300 12345', '030012345678', 'abc', '300 1234567', '+92 300 1234567', '042 35761234', '0300abc4567']) {
  assert.ok(phoneProblem(bad), bad);
}

assert.equal(percentProblem('85', 'Marks'), null);
assert.equal(percentProblem('', 'Marks'), null);
assert.match(percentProblem(101, 'Marks'), /between 0 and 100/);
assert.match(percentProblem('x', 'Marks'), /number/);
assert.equal(amountProblem(60000, 'Income'), null);
assert.match(amountProblem(-5, 'Income'), /negative/);

console.log('accountRules tests passed');
