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
import { extractTestDates, findMeritListLinks, nameKey, parseHecScholarships, parseHecUniversities, parseMeritTable, universityKey } from '../src/scrapers/parsers.js';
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
