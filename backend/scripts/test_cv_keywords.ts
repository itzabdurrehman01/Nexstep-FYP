/** CV keyword matching: role words → job titles, and CV words → degrees to study next. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { extractExperience, fittingTitleHits, extractSkills, recommendDegreesFromCv, roleTitle, roleWordSet, titleHits } from '../src/routes/cv.routes.js';
import DEGREES from '../src/data/degreesSeed.json';

test('a web developer CV matches web developer job titles', () => {
  const roles = roleWordSet(['Junior Web Developer, Arbisoft (2022 - 2024)']);
  assert.deepEqual(titleHits('Web Developer (React)', roles), ['web', 'developer']);
  assert.deepEqual(titleHits('Senior Software Developer', roles), ['developer']);
  assert.deepEqual(titleHits('Web Developers Needed', roles), ['web', 'developers']);
  assert.deepEqual(titleHits('Business Development Manager', roles), []); // development ≠ developer
});

test('generic words alone do not tie a CV to a job title', () => {
  const roles = roleWordSet(['Senior Accounts Officer']);
  assert.deepEqual(titleHits('Senior Security Officer', roles), []);
  assert.deepEqual(titleHits('Accountant', roles), []); // different word, no false link
  assert.deepEqual(titleHits('Accounts Assistant', roles), ['accounts']);
});

test('the wished-for title counts as a role', () => {
  const roles = roleWordSet(['Data Analyst']);
  assert.deepEqual(titleHits('Data Analyst – Lahore', roles), ['data', 'analyst']);
});

test('degrees to study next follow the CV words, and skip the degree already studied', () => {
  const cv = `Ali Khan\nBS Computer Science, FAST-NUCES 2021\nSkills: Python, SQL, statistics, machine learning, data analysis\nData Analyst Intern 2022 - 2023`;
  const skills = extractSkills(cv, ['python', 'sql', 'statistics', 'machine learning', 'data analysis']);
  const { roles } = extractExperience(cv);
  const recs = recommendDegreesFromCv(cv, skills, roles, DEGREES as any);
  const ids = recs.map((d) => d.id);
  assert.ok(!ids.includes('bs-cs'), 'already studied');
  assert.ok(ids.includes('bs-ds') || ids.includes('bs-ai'), `expected a data or AI degree, got ${ids.join(', ')}`);
  assert.ok(recs.every((d) => d.reasons.length > 0));
});

test('a commerce CV points to business and accounting degrees, not engineering', () => {
  const cv = `Sara Ahmed\nI.Com, Punjab College 2023\nSkills: accounting, QuickBooks, Excel, tax returns\nAccounts Assistant 2023 - present`;
  const skills = extractSkills(cv, ['accounting', 'quickbooks', 'excel']);
  const recs = recommendDegreesFromCv(cv, skills, extractExperience(cv).roles, DEGREES as any);
  assert.ok(recs.length > 0);
  assert.equal(recs[0].field, 'Business, Accounting & Finance');
  assert.ok(!recs.some((d) => /Engineering/.test(d.field)));
});

test('a CV with nothing degree-related recommends nothing', () => {
  const cv = 'Name: Bilal\nPhone 0300 1234567\nHobbies: cricket and reading novels with friends on weekends';
  assert.deepEqual(recommendDegreesFromCv(cv, [], [], DEGREES as any), []);
});

test('the company and years on a role line are not role keywords', () => {
  assert.equal(roleTitle('Junior Web Developer · Systems Ltd · 2023 - 2024'), 'Junior Web Developer');
  assert.equal(roleTitle('Data Analyst at Jazz, 2021 – present'), 'Data Analyst');
  const roles = roleWordSet(['Junior Web Developer · Systems Ltd · 2023 - 2024']);
  assert.deepEqual(titleHits('Systems Administrator', roles), []); // "Systems" was the company, not the job
});

test('one ambiguous word is not enough for a degree ("CSS" the web skill is not the CSS exam)', () => {
  const cv = `Ayesha\nWeb Developer\nBS Software Engineering, COMSATS University 2024\nSkills: JavaScript, React, HTML, CSS, SQL`;
  const skills = extractSkills(cv, ['javascript', 'react', 'html', 'css', 'sql']);
  const recs = recommendDegreesFromCv(cv, skills, extractExperience(cv).roles, DEGREES as any);
  assert.ok(!recs.some((d) => d.id === 'bs-ir'), recs.map((d) => d.id).join(', '));
  assert.ok(recs.every((d) => /Computing|Data|Electrical/.test(d.field)), recs.map((d) => d.field).join(', '));
});

test('sharing only the word "engineer" or "technician" is not a match when the fields differ', () => {
  const frontend = roleWordSet(['Frontend Engineer']);
  const cv = 'Frontend Engineer JavaScript React HTML CSS Git SQL';
  const fit = (job: string, skills = '') => fittingTitleHits(titleHits(job, frontend), `${job} ${skills}`, cv);
  assert.deepEqual(fit('Assistant Engineer / Sdo Civil'), []);
  assert.deepEqual(fit('Sub-Engineer Electrical/ Mechanical/ HVAC/ Civil'), []);
  assert.deepEqual(fit('Junior Full-Stack Software Engineer', 'BS CS / Software Engineering Proficiency in JavaScript / React / Node'), ['engineer']);
  const tech = roleWordSet(['Electrical Technician']);
  const techCv = 'Electrical Technician Wiring PLC Electrical Maintenance Safety';
  assert.deepEqual(fittingTitleHits(titleHits('Junior Technician OT', tech), 'Junior Technician OT', techCv), []);
  assert.deepEqual(fittingTitleHits(titleHits('Power Technician', tech), 'Power Technician', techCv), ['technician']);
  // Same field: the civil CV keeps the civil post.
  const civil = roleWordSet(['Site Engineer (Civil)']);
  const civilCv = 'Site Engineer AutoCAD Surveying Construction Project Management';
  assert.deepEqual(fittingTitleHits(titleHits('Assistant Engineer / Sdo Civil', civil), 'Assistant Engineer / Sdo Civil', civilCv), ['engineer']);
});

test('"Software Engineering" in the CV does not keep a civil "engineer" post', () => {
  const roles = roleWordSet(['Frontend Engineer']);
  const cv = 'Frontend Engineer JavaScript React HTML CSS Git SQL Software Engineering Web Development';
  for (const job of ['Sub-Engineer Electrical/ Mechanical/ HVAC/ Civil', 'Civil Site Engineer'])
    assert.deepEqual(fittingTitleHits(titleHits(job, roles), job, cv), [], job);
});
