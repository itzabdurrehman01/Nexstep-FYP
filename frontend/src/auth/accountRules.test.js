import assert from 'node:assert/strict';
import { checkGmail, parseGmail, parseEmail, emailProblem, nameProblem, passwordProblem, phoneProblem, percentProblem, passingPercentProblem, PASS_PERCENT, PASS_MARKS, passMarkFor, passResult, scoresProblem, entryTestKindForProgramme, amountProblem } from './accountRules.js';

assert.equal(parseGmail('').ok, false);
assert.equal(parseGmail('not-an-email').ok, false);
assert.equal(parseGmail('user@yahoo.com').ok, true);
assert.equal(parseGmail('user@yahoo.com').email, 'user@yahoo.com');
// Accounts: only the defined providers.
assert.equal(parseGmail('232486@students.au.edu.pk').ok, false);
assert.equal(parseGmail('1@g.com').ok, false);
assert.match(emailProblem('1@g.com'), /g\.com is not a valid email provider/);
assert.match(emailProblem('someone@gamil.com'), /Did you mean someone@gmail\.com/);
for (const ok of ['student@outlook.com', 'student@hotmail.com', 'student@icloud.com', 'student@live.com', 'student@ymail.com']) {
  assert.equal(parseGmail(ok).ok, true, ok);
}
// CV and contact forms can use any real domain.
assert.equal(parseEmail('232486@students.au.edu.pk', { anyProvider: true }).ok, true);
assert.equal(emailProblem('1@g.com', { anyProvider: true }), null);
// Existing accounts on other domains can still sign in and reset (checked before any network call).
assert.equal(parseEmail('232486@students.au.edu.pk', { anyProvider: true }).email, '232486@students.au.edu.pk');
assert.equal((await checkGmail('1@g.com', 'signup')).ok, false);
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
// Board marks: below the pass mark is a fail and is refused.
assert.equal(PASS_PERCENT, 40);
assert.equal(passingPercentProblem('', 'Matric percentage'), null);
assert.equal(passingPercentProblem('40', 'Matric percentage'), null);
assert.match(passingPercentProblem('35', 'Matric percentage'), /below the pass mark of 40%/);
assert.equal(passingPercentProblem(85, 'FSc percentage'), null);
assert.match(passingPercentProblem('39.5', 'Matric percentage'), /below the pass mark of 40%/);
assert.equal(passingPercentProblem(44, 'FSc', 'fsc'), null);
assert.match(passingPercentProblem(44, 'FSc', 'fscUniversity'), /at least 45% in Intermediate/);
assert.equal(passingPercentProblem(45, 'FSc', 'fscUniversity'), null);
assert.match(passingPercentProblem(0, 'FSc percentage'), /below the pass mark/);
assert.match(passingPercentProblem(120, 'FSc percentage'), /between 0 and 100/);
// Every score kind has a pass mark.
assert.equal(passMarkFor('fsc'), 40);
assert.equal(passMarkFor('fscUniversity'), 45);
assert.equal(passMarkFor('subject'), 40);
assert.equal(passMarkFor('grade8'), 40);
assert.equal(passMarkFor('olevel'), 40);
assert.equal(passMarkFor('mdcat'), 52);
assert.equal(passMarkFor('MDCAT-BDS'), 47);
assert.equal(passMarkFor('GAT'), 50);
assert.equal(passMarkFor('nts-nat'), 50);
assert.equal(passMarkFor('NSCT'), 50);
assert.equal(passMarkFor('PLACEMENT-CLASS-9'), PASS_MARKS.entryTest);
assert.equal(entryTestKindForProgramme('MBBS'), 'MDCAT');
assert.equal(entryTestKindForProgramme('BDS'), 'MDCAT-BDS');
assert.equal(entryTestKindForProgramme('BS Computer Science'), 'entryTest');
assert.match(passingPercentProblem(50, 'Entry test score', 'MDCAT'), /below the pass mark of 52%/);
assert.equal(passingPercentProblem(48, 'Entry test score', 'MDCAT-BDS'), null);
assert.match(passingPercentProblem(20, 'Entry test score', 'entryTest'), /pass mark of 33%/);
assert.equal(scoresProblem([['', 'Physics'], [80, 'Maths']], 'subject'), null);
assert.match(scoresProblem([[80, 'Maths'], [38, 'Urdu']], 'subject'), /^Urdu of 38%/);
assert.deepEqual(passResult(49, 'NSCT'), { passed: false, passMark: 50, label: 'Fail' });
assert.deepEqual(passResult(52, 'MDCAT'), { passed: true, passMark: 52, label: 'Pass' });
assert.equal(amountProblem(60000, 'Income'), null);
assert.match(amountProblem(-5, 'Income'), /negative/);

console.log('accountRules tests passed');
