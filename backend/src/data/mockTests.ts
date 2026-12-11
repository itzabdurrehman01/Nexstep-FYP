/**
 * Mock tests offered to each class.
 *
 * Every class gets a short starting (placement) test; Classes 11–12, DAE and
 * university students also see the entry tests that fit their group. The web
 * and mobile apps both render this list, so their options stay identical.
 */
import type { EducationLevel } from '../routes/education.routes.js';

export interface MockTestOption {
  id: string;
  label: string;
  desc: string;
  subjects: string[];
  kind: 'placement' | 'entry';
  questionCount?: number;
}

/**
 * Every entry test NexStep offers practice for. `pattern` describes the real test (sections, level, what its
 * past papers keep asking) and is given to Gemini when it writes practice questions for the test.
 */
export const ENTRY_TESTS: Record<string, Omit<MockTestOption, 'id' | 'kind'> & { pattern: string }> = {
  MDCAT: { label: 'MDCAT', desc: 'Medical & Dental College Admission Test (PMDC)', subjects: ['Biology', 'Chemistry', 'Physics', 'English', 'Logical Reasoning'],
    pattern: 'PMDC MDCAT for MBBS/BDS admission: single-best-answer MCQs on the FSc Pre-Medical (Part I and II) syllabus — Biology (largest share), Chemistry, Physics, English and Logical Reasoning.' },
  NUMS: { label: 'NUMS', desc: 'National University of Medical Sciences entry test', subjects: ['Biology', 'Chemistry', 'Physics', 'English'],
    pattern: 'NUMS MBBS/BDS entry test: MCQs on the FSc Pre-Medical syllabus — Biology, Chemistry, Physics and English, similar in level to MDCAT.' },
  ECAT: { label: 'ECAT', desc: 'Engineering College Admission Test (UET)', subjects: ['Mathematics', 'Physics', 'Chemistry', 'Computer Science', 'English'],
    pattern: 'UET ECAT for engineering admission: MCQs on FSc Pre-Engineering Mathematics and Physics, with Chemistry or Computer Science and English; negative marking.' },
  NET: { label: 'NUST NET', desc: 'NUST Entry Test', subjects: ['Mathematics', 'Physics', 'Intelligence'],
    pattern: 'NUST NET (engineering/computing): MCQs on FSc Mathematics, Physics, Chemistry or Computer Science, English and Intelligence/IQ.' },
  'NTS-NAT': { label: 'NTS-NAT', desc: 'National Aptitude Test for BS admissions', subjects: ['Quantitative', 'Verbal', 'Analytical'],
    pattern: 'NTS National Aptitude Test for BS admission: Verbal (synonyms, antonyms, analogies, sentence completion), Quantitative (Matric/Inter arithmetic and algebra) and Analytical reasoning.' },
  GAT: { label: 'GAT (General)', desc: 'Graduate Assessment Test for MS / MPhil admissions', subjects: ['Quantitative', 'Verbal', 'Analytical'],
    pattern: 'NTS GAT General for MS/MPhil admission: Verbal, Quantitative and Analytical reasoning at graduate level.' },
  CADET: { label: 'Cadet college test', desc: 'Written entry test for cadet colleges (Class 8 level)', subjects: ['Mathematics', 'English', 'General Science', 'Intelligence'],
    pattern: 'Cadet college written admission test (e.g. Hasan Abdal, Petaro, Kohat) for Class 7–8 students: Mathematics, English grammar and vocabulary, General Science and Intelligence at Class 7–8 level.' },
  USAT: { label: 'HEC USAT', desc: 'HEC Undergraduate Studies Admission Test', subjects: ['Quantitative', 'Verbal', 'Analytical', 'Science', 'General Knowledge'],
    pattern: 'HEC USAT for undergraduate admission: Verbal reasoning, Quantitative reasoning (Matric/Inter level) and a subject section matching the Inter group.' },
  'ETEA-ENG': { label: 'ETEA Engineering', desc: 'KP ETEA entry test for engineering', subjects: ['Mathematics', 'Physics', 'Chemistry', 'English'],
    pattern: 'Khyber Pakhtunkhwa ETEA engineering entry test (UET Peshawar and KP engineering colleges): MCQs on FSc Mathematics, Physics, Chemistry and English.' },
  FAST: { label: 'FAST-NU test', desc: 'FAST National University admission test', subjects: ['Advanced Mathematics', 'Basic Mathematics', 'IQ', 'English'],
    pattern: 'FAST-NUCES admission test (computing and engineering): Advanced Mathematics (FSc calculus, algebra, trigonometry), Basic Mathematics, IQ/analytical and English.' },
  GIKI: { label: 'GIKI test', desc: 'GIK Institute admission test', subjects: ['Mathematics', 'Physics', 'English'],
    pattern: 'GIKI undergraduate admission test: MCQs on FSc Mathematics and Physics with English, at a demanding level.' },
  PIEAS: { label: 'PIEAS test', desc: 'PIEAS BS admission test', subjects: ['Mathematics', 'Physics', 'English', 'Analytical'],
    pattern: 'PIEAS BS engineering/science admission test: FSc Mathematics and Physics (including modern physics), English and analytical reasoning.' },
  IBA: { label: 'IBA test', desc: 'IBA Karachi aptitude test (BBA / BS)', subjects: ['Mathematics', 'English'],
    pattern: 'IBA Karachi undergraduate aptitude test: Mathematics (arithmetic, algebra, percentages, word problems) and English (vocabulary, grammar, comprehension).' },
  AKU: { label: 'AKU test', desc: 'Aga Khan University MBBS entry test', subjects: ['Biology', 'Chemistry', 'Physics', 'Mathematics', 'English'],
    pattern: 'Aga Khan University MBBS admission test: science reasoning (Biology, Chemistry, Physics), Mathematics and English reading and comprehension.' },
  LAT: { label: 'HEC LAT', desc: 'HEC Law Admission Test (LLB)', subjects: ['English', 'General Knowledge', 'Pakistan Studies', 'Islamiat', 'Mathematics'],
    pattern: 'HEC Law Admission Test for LLB: English, General Knowledge, Islamiat and Pakistan Studies, and basic Mathematics (the essay and personal statement parts are not multiple choice).' },
  SAT: { label: 'SAT', desc: 'SAT for admission abroad and to some Pakistani universities', subjects: ['Math', 'Reading & Writing'],
    pattern: 'Digital SAT: Math (algebra, advanced math, problem solving, geometry) and Reading & Writing (words in context, grammar, transitions, concision).' },
  HAT: { label: 'HEC HAT', desc: 'HEC Aptitude Test for MS / MPhil / PhD', subjects: ['Verbal', 'Analytical', 'Quantitative'],
    pattern: 'HEC Aptitude Test (HAT) for MS/MPhil/PhD admission: Verbal, Analytical reasoning and Quantitative reasoning at graduate level.' },
  GRE: { label: 'GRE General', desc: 'GRE General Test for graduate study abroad', subjects: ['Verbal', 'Quantitative'],
    pattern: 'GRE General Test: Verbal Reasoning (vocabulary in context, sentence equivalence, text completion) and Quantitative Reasoning (arithmetic, algebra, geometry, data).' },
  'CSS-MPT': { label: 'CSS MPT', desc: 'FPSC MCQ-based Preliminary Test for CSS', subjects: ['English', 'General Ability', 'Pakistan Affairs', 'Islamic Studies', 'Everyday Science'],
    pattern: 'FPSC MCQ-based Preliminary Test (MPT) for the CSS exam: English, General Ability (maths and analytical), Pakistan Affairs, Islamic Studies and Everyday Science. Avoid current affairs that change over time.' },
};

/** Entry tests that matter for each Inter group, most relevant first. */
const ENTRY_BY_STREAM: Record<string, string[]> = {
  'FSc Pre-Medical': ['MDCAT', 'NUMS', 'AKU', 'USAT', 'NTS-NAT'],
  'FSc Pre-Engineering': ['ECAT', 'NET', 'ETEA-ENG', 'FAST', 'GIKI', 'PIEAS', 'USAT', 'NTS-NAT'],
  ICS: ['NET', 'FAST', 'ECAT', 'GIKI', 'IBA', 'USAT', 'NTS-NAT'],
  ICom: ['IBA', 'USAT', 'LAT', 'NTS-NAT'],
  'FA / Humanities': ['LAT', 'USAT', 'IBA', 'NTS-NAT'],
  'A-Levels': ['SAT', 'MDCAT', 'ECAT', 'NET', 'FAST', 'GIKI', 'AKU', 'IBA', 'NUMS', 'NTS-NAT'],
};

const PLACEMENT_SUBJECTS: Record<EducationLevel, string[]> = {
  class8: ['Mathematics', 'Science', 'English', 'Computer', 'General Knowledge'],
  class9: ['Mathematics', 'Physics', 'Chemistry', 'Biology', 'Computer Science', 'English'],
  class10: ['Mathematics', 'Physics', 'Chemistry', 'Biology', 'Computer Science', 'English'],
  class11: ['Mathematics', 'Physics', 'Chemistry', 'Biology', 'Computer Science', 'English'],
  class12: ['Mathematics', 'Physics', 'Chemistry', 'Biology', 'English', 'Logical Reasoning'],
  dae: ['Electrical', 'Mechanical', 'Civil', 'Computer', 'Mathematics', 'Safety'],
  university: ['Quantitative', 'Verbal', 'Analytical', 'Professional Skills'],
};

const LEVEL_NAMES: Record<EducationLevel, string> = {
  class8: 'Class 8', class9: 'Class 9', class10: 'Class 10', class11: 'Class 11', class12: 'Class 12', dae: 'DAE', university: 'University',
};

export const placementTestId = (level: EducationLevel) => `PLACEMENT_${level.toUpperCase()}`;

/** Questions in one starting test (drawn at random from that class's bank). */
export const PLACEMENT_SIZE = 15;

/** What each class's starting test covers, given to Gemini when it writes the questions. */
const PLACEMENT_PATTERN: Record<EducationLevel, string> = {
  class8: 'A short starting (diagnostic) test for a Pakistani Class 8 student on the national / Punjab textbook syllabus: Mathematics, General Science, English, Computer and General Knowledge.',
  class9: 'A short starting test for a Pakistani Class 9 (Matric Part I, SSC) student on the board textbook syllabus: Mathematics, Physics, Chemistry, Biology, Computer Science and English.',
  class10: 'A short starting test for a Pakistani Class 10 (Matric Part II, SSC) student on the board textbook syllabus: Mathematics, Physics, Chemistry, Biology, Computer Science and English.',
  class11: 'A short starting test for a Pakistani Class 11 (Intermediate Part I, HSSC) student on the FSc / ICS board syllabus: Mathematics, Physics, Chemistry, Biology, Computer Science and English.',
  class12: 'A short starting test for a Pakistani Class 12 (Intermediate Part II, HSSC) student on the FSc / ICS board syllabus: Mathematics, Physics, Chemistry, Biology, English and Logical Reasoning.',
  dae: 'A short starting test for a Pakistani DAE (Diploma of Associate Engineering) student: basic Electrical, Mechanical, Civil and Computer technology, applied Mathematics and workshop Safety.',
  university: 'A short starting test for a Pakistani university student: Quantitative, Verbal and Analytical reasoning and workplace / Professional Skills, at the level of BS students.',
};

/** Everything Gemini needs to write questions for a test: an entry test or a class starting test. */
export function testSpec(id: string): { label: string; desc: string; subjects: string[]; pattern: string; kind: 'entry' | 'placement' } | null {
  if (ENTRY_TESTS[id]) return { ...ENTRY_TESTS[id], kind: 'entry' };
  const level = id.startsWith('PLACEMENT_') ? (id.slice('PLACEMENT_'.length).toLowerCase() as EducationLevel) : null;
  if (!level || !PLACEMENT_PATTERN[level]) return null;
  return { label: `${LEVEL_NAMES[level]} starting test`, desc: `starting test for ${LEVEL_NAMES[level]} students`, subjects: PLACEMENT_SUBJECTS[level], pattern: PLACEMENT_PATTERN[level], kind: 'placement' };
}

/** Every test that has a question bank: entry tests, then each class's starting test. */
export const ALL_TEST_IDS = [...Object.keys(ENTRY_TESTS), ...(Object.keys(PLACEMENT_PATTERN) as EducationLevel[]).map(placementTestId)];

export function placementOption(level: EducationLevel): MockTestOption {
  return {
    id: placementTestId(level),
    label: `${LEVEL_NAMES[level]} starting test`,
    desc: 'A short test to see where you stand and what to practise next.',
    subjects: PLACEMENT_SUBJECTS[level],
    kind: 'placement',
  };
}

/** Entry tests that fit this class and group, most relevant first. */
export function entryTestsFor(level: EducationLevel | null, stream: string | null): MockTestOption[] {
  let ids: string[];
  if (level === 'class11' || level === 'class12') ids = (stream && ENTRY_BY_STREAM[stream]) || ['MDCAT', 'ECAT', 'NET', 'NUMS', 'USAT', 'NTS-NAT'];
  else if (level === 'class8') ids = ['CADET'];
  else if (level === 'dae') ids = ['ECAT', 'ETEA-ENG', 'USAT', 'NTS-NAT'];
  else if (level === 'university') ids = ['HAT', 'GAT', 'GRE', 'CSS-MPT', 'LAT', 'NTS-NAT'];
  else if (!level) ids = Object.keys(ENTRY_TESTS);
  else ids = [];
  return ids.map((id) => { const { pattern: _p, ...t } = ENTRY_TESTS[id]; return { id, kind: 'entry' as const, ...t }; });
}
