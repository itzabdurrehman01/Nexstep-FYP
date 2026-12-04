/**
 * Tags careers and courses with the classes they are relevant to, so each
 * class sees options that suit it (e.g. Class 8 no longer sees AWS courses).
 *
 *   npm run data:tag-classes            # only rows with no classes yet
 *   npm run data:tag-classes -- --force # re-tag everything
 *
 * Rows tagged by an admin are left alone unless --force is passed.
 */
import { pool } from '../src/routes/db.js';

const SCHOOL = ['class8', 'class9', 'class10', 'class11', 'class12'];
const INTER = ['class11', 'class12'];
const AFTER_MATRIC = ['class10', 'class11', 'class12', 'dae', 'university'];
const ADVANCED = ['class12', 'dae', 'university'];
const BEGINNER_TECH = ['class11', 'class12', 'dae', 'university'];
const GENERAL = ['class9', 'class10', 'class11', 'class12', 'dae', 'university'];

/** First matching rule wins. Tested against "title provider". */
const COURSE_RULES: [RegExp, string[]][] = [
  [/mdcat|ecat|\bnet\b|entry test/i, INTER],
  [/khan academy/i, SCHOOL],
  [/learning how to learn/i, ['class8', ...GENERAL]],
  [/english for career|public speaking|elements of ai/i, GENERAL],
  [/hunarmand|navttc|prime minister youth/i, ['class10', 'class12', 'dae']],
  [/virtual university/i, ['class12', 'university']],
  [/cs50|freecodecamp|kaggle|cisco|networking basics|introduction to cybersecurity/i, BEGINNER_TECH],
  [/digiskills|freelanc|graphic design|wordpress|seo|e-?commerce|blogging|video|digital marketing|quickbooks|autocad|ignite/i, AFTER_MATRIC],
  [/google|aws|azure|microsoft|ibm|pseb|piaic|coursera|machine learning|python|full[- ]stack|cloud|devops|ui\/ux|data|financial|cyber/i, ADVANCED],
];

function careerLevels(streams: string[]): string[] {
  // Career exploration starts in Class 9 (the Career AI page); DAE only where the career has a DAE route.
  const levels = ['class9', 'class10', 'class11', 'class12', 'university'];
  if (streams.some((s) => /dae|technical/i.test(s))) levels.splice(4, 0, 'dae');
  return levels;
}

/** Field-of-study rules for scholarships, tested against "name category description". */
const FIELD_RULES: [RegExp, string][] = [
  [/mbbs|medical|health|nursing|pharm|dental|\bbds\b|doctor/i, 'Medical & Health'],
  [/engineer|ecat|technolog/i, 'Engineering & Technology'],
  [/computer|software|\bit\b|digital|google|digiskills|\bai\b|cyber/i, 'Computing & IT'],
  [/business|commerce|\bbba\b|accounting|finance|\bmba\b|startup|entrepreneur/i, 'Business & Commerce'],
  [/\blaw\b|\bllb\b|arts|humanities|media|social sciences/i, 'Arts, Law & Social Sciences'],
  [/vocational|skill|tevta|navttc|trade|diploma|\bdae\b|hunar/i, 'Vocational & Technical'],
  [/phd|research|postgraduate|\bms\b|mphil|master/i, 'Research & Postgraduate'],
];

const LEVEL_NAMES: Record<string, string> = {
  class8: 'Class 8', class9: 'Class 9', class10: 'Class 10', class11: 'Class 11', class12: 'Class 12', dae: 'DAE', university: 'University',
};

/** Fills fields_of_study and a plain eligibility summary for scholarships that have none. */
export async function tagScholarshipDetails(force = false) {
  const { rows } = await pool.query(`SELECT id, name, category, description, province, max_family_income, min_academic_pct,
      education_levels, fields_of_study, eligibility FROM scholarships`);
  let fields = 0, eligibility = 0;
  for (const s of rows) {
    const text = `${s.name} ${s.category || ''} ${s.description || ''}`;
    if (force || !Array.isArray(s.fields_of_study) || !s.fields_of_study.length) {
      const matched = FIELD_RULES.filter(([re]) => re.test(text)).map(([, f]) => f);
      await pool.query(`UPDATE scholarships SET fields_of_study = $2 WHERE id = $1`, [s.id, JSON.stringify(matched.length ? matched : ['All fields'])]);
      fields++;
    }
    if (force || !String(s.eligibility || '').trim()) {
      // Built only from the structured fields already stored for this scholarship.
      const parts: string[] = [];
      if (Number(s.max_family_income) > 0) parts.push(`Family income up to PKR ${Number(s.max_family_income).toLocaleString('en-PK')} a month`);
      if (Number(s.min_academic_pct) > 0) parts.push(`at least ${Number(s.min_academic_pct)}% in your last exam`);
      const levels = (s.education_levels || []).map((l: string) => LEVEL_NAMES[l]).filter(Boolean);
      if (levels.length) parts.push(`for ${levels.join(', ')} students`);
      if (s.province && !/pakistan|federal|all|national/i.test(s.province)) parts.push(`${s.province} domicile`);
      const summary = parts.length
        ? `${parts.join('; ')}. Confirm the full criteria on the official website.`
        : 'See the official website for the full eligibility criteria.';
      await pool.query(`UPDATE scholarships SET eligibility = $2 WHERE id = $1`, [s.id, summary.charAt(0).toUpperCase() + summary.slice(1)]);
      eligibility++;
    }
  }
  return { fields, eligibility };
}

export async function tagClassLevels(force = false) {
  const where = force ? '' : 'WHERE education_levels IS NULL OR cardinality(education_levels) = 0';
  let careers = 0;
  const { rows: careerRows } = await pool.query(`SELECT id, streams FROM careers ${where}`);
  for (const c of careerRows) {
    const streams = Array.isArray(c.streams) ? c.streams.map(String) : [];
    await pool.query(`UPDATE careers SET education_levels = $2 WHERE id = $1`, [c.id, careerLevels(streams)]);
    careers++;
  }

  let courses = 0;
  const unmatched: string[] = [];
  const { rows: courseRows } = await pool.query(`SELECT id, title, provider FROM courses ${where}`);
  for (const c of courseRows) {
    const text = `${c.title} ${c.provider}`;
    const rule = COURSE_RULES.find(([re]) => re.test(text));
    if (!rule) { unmatched.push(c.title); continue; }
    await pool.query(`UPDATE courses SET education_levels = $2 WHERE id = $1`, [c.id, rule[1]]);
    courses++;
  }
  return { careers, courses, unmatched };
}

if (process.argv[1]?.replace(/\\/g, '/').endsWith('scripts/tag_class_levels.ts')) {
  tagClassLevels(process.argv.includes('--force'))
    .then(async ({ careers, courses, unmatched }) => {
      const sch = await tagScholarshipDetails(process.argv.includes('--force'));
      console.log(`✓ Tagged ${careers} careers and ${courses} courses with relevant classes.`);
      console.log(`✓ Filled field of study for ${sch.fields} and eligibility for ${sch.eligibility} scholarships.`);
      if (unmatched.length) console.log(`  Left for everyone (no rule matched): ${unmatched.join('; ')}`);
    })
    .catch((err) => { console.error('Tagging failed:', err.message); process.exitCode = 1; })
    .finally(() => pool.end());
}
