/**
 * Parser tests for the live-data scrapers, run against saved official pages in
 * scripts/__fixtures__/scrapers. No network.  Run: npm run test:scrapers
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { findDates } from '../src/scrapers/dates.js';
import { extractTestDates, findMeritListLinks, fixMojibake, nameKey, parseDigiSkillsCourses, parseFpscAdvertisements, parseKppscPosts, parseNavttcCourses, parseSpscAdvertisements, parseHecScholarships, parseHecUniversities, parseMeritTable, parseNjpJobs, parsePeefScholarships, universityKey } from '../src/scrapers/parsers.js';
import { fakeJobProbability, fakeJobModelInfo } from '../src/ml/fakeJobModel.js';
import { assessSync } from '../src/ml/fraudCheck.js';
import { diffRecords } from '../src/scrapers/diff.js';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '__fixtures__', 'scrapers');
const fixture = (f: string) => fs.readFileSync(path.join(dir, f), 'utf8');
const NOW = new Date('2026-12-08T00:00:00Z');

test('findDates reads the formats official Pakistani pages use', () => {
  assert.deepEqual(findDates('Last Date: 19 Nov 2026').map((d) => d.date), ['2026-11-19']);
  assert.deepEqual(findDates('starts from 20-Apr-2027').map((d) => d.date), ['2027-04-20']);
  assert.deepEqual(findDates('Test Date: October 19-20, 2024').map((d) => d.date), ['2024-10-19']);
  assert.deepEqual(findDates('Last Updated: 07/12/2026').map((d) => d.date), ['2026-12-07']); // day first
  assert.deepEqual(findDates('31 Feb 2026 and 2026-13-01'), []); // impossible dates are dropped
});

test('HEC recognised universities: cards become universities with city, province and sector', () => {
  const rows = parseHecUniversities(fixture('hec-universities.html'), 'https://www.hec.gov.pk/english/universities/pages/recognised.aspx');
  assert.equal(rows.length, 6);
  const aust = rows.find((r) => r.shortName === 'AUST');
  assert.ok(aust);
  assert.equal(aust.city, 'Abbottabad');
  assert.equal(aust.province, 'Khyber Pakhtunkhwa');
  assert.equal(aust.type, 'Public');
  assert.equal(aust.hecPageUrl, 'https://www.hec.gov.pk/english/universities/Pages/KPK/AUST.aspx'); // "//" collapsed
  assert.ok(rows.every((r) => r.isHecRecognized && r.name && r.city && r.province));
});

test('HEC universities: a changed layout gives no records instead of wrong ones', () => {
  assert.deepEqual(parseHecUniversities('<html><body><ul><li>Something else</li></ul></body></html>', 'https://www.hec.gov.pk/'), []);
});

test('HEC scholarships: name, group and absolute link; leading dashes trimmed', () => {
  const rows = parseHecScholarships(fixture('hec-scholarships.html'), 'https://www.hec.gov.pk/english/scholarshipsgrants/Pages/default.aspx', NOW);
  assert.equal(rows.length, 4);
  assert.equal(rows[0].name, 'Faculty Development Programme for Pakistani Universities');
  assert.equal(rows[0].category, 'National Opportunities');
  assert.equal(rows[0].officialUrl, 'https://www.hec.gov.pk/english/scholarshipsgrants/Pages/FDP.aspx');
  assert.ok(rows[1].name.startsWith('Provision of Higher Education'));
  assert.ok(rows.every((r) => r.provider.includes('HEC')));
});

test('NUST: registration deadline found; ACT/SAT box and script text are not taken as NET dates', () => {
  const r = extractTestDates(fixture('nust-ugadmissions.html'), ['NET', 'Entry Test'], { now: NOW });
  assert.equal(r.registrationDeadline, '2026-11-19');
  assert.match(r.notice!, /Series-1/);
  assert.ok(!r.evidence.some((e) => e.date === '2027-07-25'), 'ACT/SAT deadline must not count');
  assert.ok(!r.evidence.some((e) => e.date === '2027-01-01'), 'text inside <script> must be ignored');
});

test('ETEA: a 2024 test date is too old to publish', () => {
  const r = extractTestDates(fixture('etea-home.html'), ['ETEA'], { now: NOW, pageIsForTest: true });
  assert.equal(r.testDate, undefined);
  assert.equal(r.registrationDeadline, undefined);
});

test('merit-list links are collected, merit criteria pages are not', () => {
  const links = findMeritListLinks(fixture('etea-home.html'), 'https://etea.edu.pk/');
  assert.ok(links.some((l) => l.url === 'https://etea.edu.pk/merit_list.php'));
  assert.ok(!links.some((l) => /criteria/i.test(l.url)));
});

test('closing-merit table: valid percentages only', () => {
  const rows = parseMeritTable(fixture('merit-table.html'));
  assert.deepEqual(rows, [
    { programName: 'BS Computer Science', meritPct: 84.512 },
    { programName: 'BS Electrical Engineering', meritPct: 81.07 },
  ]);
});

test('nameKey matches the same university written differently', () => {
  assert.equal(nameKey('Abbottabad University of Science and Technology (AUST)'), nameKey('Abbottabad University of Science & Technology'));
});

test('universityKey keeps same-name universities in different cities apart', () => {
  const lahore = universityKey({ name: 'Government College University, Lahore', city: 'Lahore' });
  const fsd = universityKey({ name: 'Government College University, Faisalabad', city: 'Faisalabad' });
  assert.notEqual(lahore, fsd);
  assert.equal(lahore, universityKey({ name: 'Government College University', city: 'Lahore' }));
});

test('diffRecords: same university under another city matches by name when the name is unique', () => {
  const published = [
    { id: 'm', name: 'University of Malakand', city: 'Chakdara', province: 'Khyber Pakhtunkhwa', type: 'Public' },
    { id: 'l', name: 'Government College University', city: 'Lahore', province: 'Punjab', type: 'Public' },
  ];
  const scraped = [
    { name: 'University of Malakand', city: 'Malakand', province: 'Khyber Pakhtunkhwa', type: 'Public' },
    { name: 'Government College University, Faisalabad', city: 'Faisalabad', province: 'Punjab', type: 'Public' },
    { name: 'Government College University, Lahore', city: 'Lahore', province: 'Punjab', type: 'Public' },
  ];
  const d = diffRecords(scraped, published, { key: universityKey, fallbackKey: (r) => nameKey(r.name), fields: ['province', 'type'] });
  assert.deepEqual(d.unchangedIds.sort(), ['l', 'm']);
  assert.deepEqual(d.creates.map((c) => c.city), ['Faisalabad']); // GCU Faisalabad is a different university
});

test('diffRecords: new, changed and unchanged records', () => {
  const published = [
    { id: 'a', name: 'Air University', city: 'Islamabad', province: 'Islamabad Capital Territory', type: 'Public' },
    { id: 'b', name: 'Aga Khan University', city: 'Karachi', province: 'Sindh', type: null },
  ];
  const scraped = [
    { name: 'Air University', city: 'Islamabad', province: 'Islamabad Capital Territory', type: 'Public' },
    { name: 'Aga Khan University', city: 'Karachi', province: 'Sindh', type: 'Private' },
    { name: 'Abasyn University', city: 'Peshawar', province: 'Khyber Pakhtunkhwa', type: 'Private' },
  ];
  const d = diffRecords(scraped, published, { key: (r) => nameKey(r.name), fields: ['city', 'province', 'type'] });
  assert.deepEqual(d.unchangedIds, ['a']);
  assert.equal(d.updates.length, 1);
  assert.equal(d.updates[0].targetId, 'b');
  assert.deepEqual(d.updates[0].changes, { type: { from: null, to: 'Private' } });
  assert.deepEqual(d.creates.map((c) => c.name), ['Abasyn University']);
});

test('NJP live jobs: title, employer, grade, vacancies, closing date and next page', () => {
  const { jobs, nextPage } = parseNjpJobs(fixture('njp-live-jobs.html'), 'https://www.njp.gov.pk/jobs/live');
  assert.equal(jobs.length, 3);
  for (const j of jobs) {
    assert.match(j.externalRef, /^njp:\d+$/);
    assert.match(j.applicationUrl, /^https:\/\/www\.njp\.gov\.pk\/jobs\/\d+$/);
    assert.ok(j.title && j.company);
    assert.match(j.expiresAt ?? '', /^\d{4}-\d{2}-\d{2}$/);
  }
  assert.equal(nextPage, 'https://www.njp.gov.pk/jobs/live?page=2'); // http:// link upgraded to https
});

test('PEEF: scholarship tiles, commented-out programmes ignored', () => {
  const rows = parsePeefScholarships(fixture('peef-scholarships.html'), 'https://www.peef.org.pk/scholarships');
  assert.deepEqual(rows.map((r) => r.name), ['PEEF Scholarships', 'CMMS Scholarships', 'HR & MA Scholarships', 'AJK Scholarships']);
  assert.equal(rows[1].officialUrl, 'https://www.peef.org.pk/cmms');
  assert.ok(!rows.some((r) => /FCDO/.test(r.name)));
});

test('DigiSkills: course cards with code and link', () => {
  const rows = parseDigiSkillsCourses(fixture('digiskills-home.html'), 'https://digiskills.pk/');
  assert.equal(rows.length, 3);
  assert.ok(rows.every((r) => /^digiskills:[A-Z]{3}\d{3}$/.test(r.externalRef) && r.enrollmentUrl.startsWith('https://digiskills.pk/CourseDetails.aspx?Id=') && r.pricePkr === 0));
});

test('fake-job model: TypeScript matches the Python training code', () => {
  const samples: { text: string; prob: number }[] = JSON.parse(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src', 'ml', 'fakeJobModel.parity.json'), 'utf8'));
  assert.ok(samples.length >= 25);
  for (const s of samples) assert.ok(Math.abs(fakeJobProbability(s.text).prob - s.prob) < 1e-4, `parity: ${s.text.slice(0, 60)}`);
});

test('fake-job model beat its baseline and is registered pending approval', () => {
  const b = fakeJobModelInfo.baselineComparison as any;
  assert.ok(b.challengerMetricValue > b.baselineMetricValue);
  assert.equal(fakeJobModelInfo.registeredStatus, 'PENDING');
});

test('fake-data check: Pakistani scam job is blocked, a real government ad is not', () => {
  const scam = { title: 'Online job for students', company: 'Digital Earning Hub', description: 'Earn 5000 daily from mobile. Pay 1500 registration fee on Easypaisa and send CNIC copy on WhatsApp.' };
  const real = { title: 'Junior Clerk (BPS-11)', company: 'Pakistan Railways', description: 'BPS-11 · 5 vacancies · Contract' };
  assert.equal(assessSync('jobs', scam, { modelApproved: false }).verdict, 'fake'); // hard rule, model or not
  assert.equal(assessSync('jobs', real, { modelApproved: true, officialSource: true }).verdict, 'clean');
});

test('fake-data check: model alone is advisory until approved, and never blocks official sources', () => {
  const spammy = { title: 'Data entry typing job', company: 'Home Jobs', description: 'Work from home, weekly payment, apply now. Typing job, no experience needed.' };
  assert.equal(assessSync('jobs', spammy, { modelApproved: false }).verdict, 'suspicious'); // one rule + pending model
  assert.equal(assessSync('jobs', spammy, { modelApproved: true }).verdict, 'fake'); // approved model blocks it
  const modelOnly = { title: 'Administrative assistant', company: 'Ace staffing', description: 'Work from home administrative assistant. Earn extra income. Data entry.' };
  const pending = assessSync('jobs', modelOnly, { modelApproved: false });
  assert.notEqual(pending.verdict, 'fake');
  assert.notEqual(assessSync('jobs', modelOnly, { modelApproved: true, officialSource: true }).verdict, 'fake');
});

test('fake-data check: universities must be on HEC\'s list; scholarship fee scams are blocked', () => {
  assert.equal(assessSync('universities', { name: 'Global Imperial University of Lahore', city: 'Lahore' }, { hecKnown: false }).verdict, 'suspicious');
  assert.equal(assessSync('universities', { name: 'Air University', city: 'Islamabad' }, { hecKnown: true }).verdict, 'clean');
  assert.equal(assessSync('scholarships', { name: 'PM Laptop & Scholarship 2027', provider: 'Govt', description: 'Pay Rs 2000 processing fee via JazzCash to confirm your scholarship.' }).verdict, 'fake');
});

test('diffRecords reports every match (for removal tracking)', () => {
  const d = diffRecords([{ externalRef: 'njp:1', title: 'A' }, { externalRef: 'njp:3', title: 'C' }], [{ id: '1', external_id: 'njp:1', title: 'A' }, { id: '2', external_id: 'njp:2', title: 'B' }],
    { key: (r) => String(r.externalRef ?? r.external_id ?? ''), fields: ['title'] });
  assert.deepEqual(d.matched.map((m) => m.targetId), ['1']);
  assert.deepEqual(d.creates.map((c) => c.externalRef), ['njp:3']); // njp:2 is the one that went missing
});

test('KPPSC: each post becomes a job with grade, vacancies, department and the advertisement closing date', () => {
  const jobs = parseKppscPosts(fixture('kppsc-advertisement.html'), 'https://www.kppsc.gov.pk/advertisement');
  assert.equal(jobs.length, 25);
  const acc = jobs.find((j) => j.title === 'Sub Accountant')!;
  assert.equal(acc.grade, 'BPS-16');
  assert.equal(acc.vacancies, 49);
  assert.equal(acc.expiresAt, '2026-12-17');
  assert.match(acc.company, /^Finance Department, Government of Khyber Pakhtunkhwa/);
  assert.equal(acc.externalRef, 'kppsc:10/2026:2');
  assert.ok(jobs.every((j) => !/[\u00e2][\u20ac]/.test(j.description)), 'double-encoded punctuation is repaired');
  assert.ok(jobs.every((j) => !/jazz\s*cash|easy\s*paisa/i.test(j.description)), 'the fee paragraph is not copied');
});

test('KPPSC posts: none blocked by the approved model (official source); an odd one only waits for review', () => {
  const jobs = parseKppscPosts(fixture('kppsc-advertisement.html'), 'https://www.kppsc.gov.pk/advertisement');
  const verdicts = jobs.map((j) => assessSync('jobs', { title: j.title, company: j.company, description: j.description, applicationUrl: j.applicationUrl }, { modelApproved: true, officialSource: true }).verdict);
  assert.equal(verdicts.filter((v) => v === 'fake').length, 0);
  assert.ok(verdicts.filter((v) => v === 'suspicious').length <= 2, verdicts.join(','));
});

test('SPSC: only advertisements still open, with the closing date and PDF', () => {
  const ads = parseSpscAdvertisements(fixture('spsc-advertisement.html'), 'https://spsc.gov.pk/advertisement.php', new Date('2026-12-11'));
  assert.deepEqual(ads.map((a) => a.externalRef), ['spsc:09/2026', 'spsc:07/2026']);
  assert.equal(ads[0].expiresAt, '2026-12-28');
  assert.equal(ads[0].applicationUrl, 'https://spsc.gov.pk/advertisement/2026/adv-09-2026.pdf');
  // A week later the one closing on 14 Dec is gone.
  assert.equal(parseSpscAdvertisements(fixture('spsc-advertisement.html'), 'https://spsc.gov.pk/advertisement.php', new Date('2026-12-20')).length, 1);
});

test('FPSC: consolidated advertisements with their PDFs', () => {
  const ads = parseFpscAdvertisements(fixture('fpsc-jobs.html'), 'https://www.fpsc.gov.pk/Jobs?section=GR');
  assert.deepEqual(ads.map((a) => a.externalRef), ['fpsc:4A/2026', 'fpsc:4B/2026']);
  assert.match(ads[0].applicationUrl, /^https:\/\/www\.fpsc\.gov\.pk\/uploads\/.+4A-2026\.pdf$/);
});

test('NAVTTC: courses with level or length in the title, junk rows skipped, repeats kept once', () => {
  const cbt = parseNavttcCourses(fixture('navttc-cbt.html'), 'https://navttc.gov.pk/cbt-courses/', 'cbt');
  assert.ok(cbt.length >= 20);
  assert.equal(cbt[0].title, '3D Modelling and Game Development (Level 5)');
  assert.ok(cbt.every((c) => /\(Level \d+\)$/.test(c.title) && c.enrollmentUrl.startsWith('https://navttc.gov.pk/qualifications/')));
  assert.ok(!cbt.some((c) => /^a b/.test(c.title)), 'placeholder rows are skipped');
  assert.equal(cbt[0].pricePkr, null, 'price is not invented');
  const conv = parseNavttcCourses(fixture('navttc-conventional.html'), 'https://navttc.gov.pk/conventional-courses/', 'conventional');
  const titles = conv.map((c) => c.title);
  assert.equal(new Set(titles.map((t) => t.toLowerCase())).size, titles.length);
  assert.ok(titles.includes('3D Animation (6 Months)'));
  const refs = [...cbt, ...conv].map((c) => c.externalRef);
  assert.equal(new Set(refs).size, refs.length, 'every course has its own reference');
});

test('fixMojibake repairs double-encoded quotes and dashes', () => {
  assert.equal(fixMojibake('Master\u00e2\u20ac\u2122s'), 'Master’s');
});
