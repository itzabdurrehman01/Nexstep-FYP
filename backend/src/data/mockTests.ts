/**
 * Mock tests offered to each class.
 *
 * Every class gets a short starting (placement) test; Classes 11–12, DAE and
 * university students also see the entry tests that fit their group. The web
 * and mobile apps both render this list, so their options stay identical.
 */
import { pool, queryOne } from '../routes/db.js';
import { balanceOptions } from './answerBalance.js';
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

// [subject, difficulty, question, A, B, C, D, correct, explanation]
type Q = [string, string, string, string, string, string, string, 'A' | 'B' | 'C' | 'D', string];

const PLACEMENT_QUESTIONS: Record<EducationLevel, Q[]> = {
  class8: [
    ['Mathematics', 'Easy', 'What is 15% of 200?', '20', '25', '30', '35', 'C', '15/100 × 200 = 30.'],
    ['Mathematics', 'Easy', 'What is 3² + 4²?', '12', '25', '49', '7', 'B', '9 + 16 = 25.'],
    ['Mathematics', 'Easy', 'Simplify 2(x + 3).', '2x + 3', 'x + 6', '2x + 6', '2x + 5', 'C', 'Multiply both terms by 2.'],
    ['Mathematics', 'Easy', 'What is the perimeter of a square with side 5 cm?', '10 cm', '20 cm', '25 cm', '15 cm', 'B', 'Perimeter = 4 × 5 = 20 cm.'],
    ['Science', 'Easy', 'At sea level, water boils at:', '90°C', '100°C', '110°C', '120°C', 'B', 'Pure water boils at 100°C at normal pressure.'],
    ['Science', 'Easy', 'Plants make their food by:', 'Respiration', 'Digestion', 'Photosynthesis', 'Transpiration', 'C', 'Plants use sunlight, water and CO₂ to make glucose.'],
    ['Science', 'Easy', 'The SI unit of force is the:', 'Joule', 'Newton', 'Watt', 'Pascal', 'B', 'Force is measured in newtons (N).'],
    ['Science', 'Easy', 'Which gas do plants take in for photosynthesis?', 'Oxygen', 'Nitrogen', 'Carbon dioxide', 'Hydrogen', 'C', 'Plants absorb carbon dioxide and release oxygen.'],
    ['English', 'Easy', 'The plural of "child" is:', 'Childs', 'Children', 'Childes', 'Childrens', 'B', '"Children" is an irregular plural.'],
    ['English', 'Easy', 'A synonym of "rapid" is:', 'Slow', 'Fast', 'Late', 'Weak', 'B', 'Rapid means fast.'],
    ['Computer', 'Easy', 'Which of these is an input device?', 'Monitor', 'Printer', 'Keyboard', 'Speaker', 'C', 'A keyboard sends input to the computer.'],
    ['General Knowledge', 'Easy', 'What is the capital of Pakistan?', 'Karachi', 'Lahore', 'Islamabad', 'Peshawar', 'C', 'Islamabad is the federal capital.'],
  ],
  class9: [
    ['Physics', 'Easy', 'The SI unit of length is the:', 'Centimetre', 'Metre', 'Kilometre', 'Inch', 'B', 'The metre is the SI base unit of length.'],
    ['Physics', 'Easy', 'A car covers 120 km in 2 hours. Its average speed is:', '40 km/h', '60 km/h', '80 km/h', '240 km/h', 'B', 'Speed = 120 ÷ 2 = 60 km/h.'],
    ['Physics', 'Medium', 'The acceleration due to gravity near the Earth\'s surface is about:', '9.8 m/s²', '8.9 m/s²', '10.8 m/s²', '1.6 m/s²', 'A', 'g ≈ 9.8 m/s².'],
    ['Chemistry', 'Easy', 'The atomic number of carbon is:', '4', '6', '8', '12', 'B', 'Carbon has 6 protons.'],
    ['Chemistry', 'Easy', 'The chemical formula of water is:', 'H₂O₂', 'HO', 'H₂O', 'OH₂', 'C', 'Two hydrogen atoms and one oxygen atom.'],
    ['Chemistry', 'Medium', 'The pH of pure water at 25°C is:', '0', '5', '7', '14', 'C', 'Pure water is neutral, pH 7.'],
    ['Biology', 'Easy', 'The basic unit of life is the:', 'Tissue', 'Organ', 'Cell', 'Atom', 'C', 'All living things are made of cells.'],
    ['Biology', 'Easy', 'The study of plants is called:', 'Zoology', 'Botany', 'Ecology', 'Anatomy', 'B', 'Botany is the study of plants.'],
    ['Mathematics', 'Easy', 'Solve 2x − 5 = 9.', '2', '5', '7', '14', 'C', '2x = 14, so x = 7.'],
    ['Mathematics', 'Medium', '(a + b)² equals:', 'a² + b²', 'a² + 2ab + b²', 'a² − 2ab + b²', '2a + 2b', 'B', 'Expand (a + b)(a + b).'],
    ['Computer Science', 'Easy', 'One byte is equal to:', '4 bits', '8 bits', '16 bits', '1024 bits', 'B', '1 byte = 8 bits.'],
    ['English', 'Medium', 'The passive form of "She writes a letter" is:', 'A letter was written by her.', 'A letter is written by her.', 'A letter is being written by her.', 'A letter has written by her.', 'B', 'Simple present passive: is + past participle.'],
  ],
  class10: [
    ['Physics', 'Easy', 'A 5 Ω resistor carries a current of 2 A. The voltage across it is:', '2.5 V', '7 V', '10 V', '3 V', 'C', 'V = IR = 2 × 5 = 10 V.'],
    ['Physics', 'Easy', 'The speed of light in a vacuum is about:', '3 × 10⁶ m/s', '3 × 10⁸ m/s', '3 × 10¹⁰ m/s', '340 m/s', 'B', 'c ≈ 3 × 10⁸ m/s.'],
    ['Physics', 'Easy', 'The SI unit of power is the:', 'Joule', 'Watt', 'Newton', 'Volt', 'B', 'Power is measured in watts.'],
    ['Chemistry', 'Medium', 'The most electronegative element is:', 'Oxygen', 'Chlorine', 'Fluorine', 'Nitrogen', 'C', 'Fluorine has the highest electronegativity.'],
    ['Chemistry', 'Easy', 'Acids turn blue litmus paper:', 'Red', 'Green', 'Yellow', 'Colourless', 'A', 'Acids turn blue litmus red.'],
    ['Biology', 'Medium', 'Insulin is produced by the:', 'Liver', 'Pancreas', 'Kidney', 'Stomach', 'B', 'Beta cells of the pancreas make insulin.'],
    ['Biology', 'Easy', 'Which blood cells fight infection?', 'Red blood cells', 'Platelets', 'White blood cells', 'Plasma', 'C', 'White blood cells are part of the immune system.'],
    ['Mathematics', 'Medium', 'The roots of x² − 5x + 6 = 0 are:', '1 and 6', '2 and 3', '−2 and −3', '5 and 6', 'B', '(x − 2)(x − 3) = 0.'],
    ['Mathematics', 'Easy', 'sin 30° equals:', '1', '√3/2', '1/2', '0', 'C', 'sin 30° = 1/2.'],
    ['Mathematics', 'Medium', 'How many subsets does the set {1, 2, 3} have?', '3', '6', '8', '9', 'C', 'A set with n elements has 2ⁿ subsets: 2³ = 8.'],
    ['Computer Science', 'Easy', 'HTML is mainly used to:', 'Create web pages', 'Edit photos', 'Manage databases', 'Compile programs', 'A', 'HTML structures web pages.'],
    ['English', 'Easy', 'The antonym of "ancient" is:', 'Old', 'Historic', 'Modern', 'Aged', 'C', 'Modern is the opposite of ancient.'],
  ],
  class11: [
    ['Physics', 'Medium', 'The dimensions of velocity are:', '[LT]', '[LT⁻¹]', '[L²T⁻¹]', '[MLT⁻²]', 'B', 'Velocity = length ÷ time.'],
    ['Physics', 'Easy', 'Which of these is a scalar quantity?', 'Velocity', 'Force', 'Displacement', 'Speed', 'D', 'Speed has magnitude only.'],
    ['Physics', 'Easy', 'A 10 N force moves an object 3 m in its direction. The work done is:', '3.3 J', '13 J', '30 J', '300 J', 'C', 'W = F × d = 30 J.'],
    ['Chemistry', 'Easy', 'Avogadro\'s number is approximately:', '6.02 × 10²³', '3.0 × 10⁸', '1.6 × 10⁻¹⁹', '9.8 × 10²³', 'A', 'One mole contains 6.02 × 10²³ particles.'],
    ['Chemistry', 'Medium', 'The hybridisation of carbon in methane (CH₄) is:', 'sp', 'sp²', 'sp³', 'dsp²', 'C', 'Four sigma bonds → sp³.'],
    ['Biology', 'Easy', 'Most enzymes are:', 'Lipids', 'Proteins', 'Carbohydrates', 'Vitamins', 'B', 'Enzymes are mostly globular proteins.'],
    ['Biology', 'Medium', 'The sugar found in DNA is:', 'Ribose', 'Glucose', 'Deoxyribose', 'Fructose', 'C', 'DNA = deoxyribonucleic acid.'],
    ['Mathematics', 'Easy', 'The derivative of x³ is:', 'x²', '3x²', '3x', 'x⁴/4', 'B', 'd/dx xⁿ = nxⁿ⁻¹.'],
    ['Mathematics', 'Easy', 'log₁₀(1000) equals:', '2', '3', '10', '100', 'B', '10³ = 1000.'],
    ['Mathematics', 'Easy', 'i² equals:', '1', '0', '−1', 'i', 'C', 'i = √−1, so i² = −1.'],
    ['Computer Science', 'Easy', 'The binary form of decimal 5 is:', '100', '101', '110', '111', 'B', '5 = 4 + 1 = 101₂.'],
    ['English', 'Medium', '"Neither of the boys ___ present." Choose the correct verb.', 'are', 'were', 'is', 'have', 'C', '"Neither" takes a singular verb.'],
  ],
  class12: [
    ['Physics', 'Easy', 'The SI unit of capacitance is the:', 'Henry', 'Farad', 'Tesla', 'Ohm', 'B', 'Capacitance is measured in farads.'],
    ['Physics', 'Medium', 'The photoelectric effect was explained by:', 'Newton', 'Bohr', 'Einstein', 'Faraday', 'C', 'Einstein explained it using photons (1905).'],
    ['Physics', 'Medium', 'A transformer works on the principle of:', 'Self-induction', 'Mutual induction', 'Electrostatic induction', 'Thermionic emission', 'B', 'A changing current in one coil induces an emf in the other.'],
    ['Chemistry', 'Easy', 'The IUPAC name of CH₃CH₂OH is:', 'Methanol', 'Ethanol', 'Ethanal', 'Propanol', 'B', 'Two carbons with an –OH group.'],
    ['Chemistry', 'Easy', 'Which of these is a noble gas?', 'Nitrogen', 'Chlorine', 'Argon', 'Oxygen', 'C', 'Argon is in Group 18.'],
    ['Biology', 'Easy', 'Proteins are made at the:', 'Nucleus', 'Ribosome', 'Lysosome', 'Vacuole', 'B', 'Ribosomes translate mRNA into protein.'],
    ['Biology', 'Easy', 'A normal human body cell has how many chromosomes?', '23', '44', '46', '48', 'C', '23 pairs = 46 chromosomes.'],
    ['Mathematics', 'Easy', '∫ 2x dx equals:', 'x² + C', '2x² + C', 'x + C', '2 + C', 'A', 'The integral of 2x is x² + C.'],
    ['Mathematics', 'Easy', 'The slope of the line y = 3x + 2 is:', '2', '3', '5', '1/3', 'B', 'In y = mx + c, m is the slope.'],
    ['Mathematics', 'Medium', 'lim (x→0) of (sin x)/x equals:', '0', '1', '∞', 'Undefined', 'B', 'A standard limit.'],
    ['English', 'Medium', 'A synonym of "meticulous" is:', 'Careless', 'Careful', 'Quick', 'Noisy', 'B', 'Meticulous means very careful.'],
    ['Logical Reasoning', 'Medium', 'What comes next: 2, 6, 12, 20, ?', '24', '28', '30', '32', 'C', 'Differences are 4, 6, 8, so next is +10.'],
  ],
  dae: [
    ['Electrical', 'Easy', 'The unit of electrical resistance is the:', 'Volt', 'Ampere', 'Ohm', 'Watt', 'C', 'Resistance is measured in ohms (Ω).'],
    ['Electrical', 'Easy', 'Total resistance of 4 Ω and 6 Ω in series is:', '2.4 Ω', '10 Ω', '24 Ω', '1.5 Ω', 'B', 'Series resistances add: 4 + 6 = 10 Ω.'],
    ['Electrical', 'Easy', 'Electric current is measured with an:', 'Ammeter', 'Voltmeter', 'Ohmmeter', 'Wattmeter', 'A', 'An ammeter measures current.'],
    ['Electrical', 'Easy', 'A diode allows current to flow:', 'In both directions', 'In one direction', 'Only when cold', 'Only as AC', 'B', 'A diode conducts in forward bias only.'],
    ['Mechanical', 'Easy', 'Which tool measures internal and external diameters accurately?', 'Spirit level', 'Vernier caliper', 'Try square', 'Hacksaw', 'B', 'A vernier caliper has jaws for both.'],
    ['Mechanical', 'Medium', 'One horsepower is approximately:', '476 W', '746 W', '1000 W', '674 W', 'B', '1 hp ≈ 746 W.'],
    ['Civil', 'Medium', 'The nominal mix ratio for M15 concrete is:', '1 : 1 : 2', '1 : 1.5 : 3', '1 : 2 : 4', '1 : 3 : 6', 'C', 'M15 ≈ 1 cement : 2 sand : 4 aggregate.'],
    ['Civil', 'Easy', 'Which instrument is used for levelling in surveying?', 'Dumpy level', 'Compass', 'Theodolite only', 'Planimeter', 'A', 'A dumpy level measures height differences.'],
    ['Computer', 'Easy', 'RAM stands for:', 'Read Access Memory', 'Random Access Memory', 'Rapid Action Memory', 'Run All Memory', 'B', 'RAM = Random Access Memory.'],
    ['Computer', 'Easy', 'In AutoCAD, which command draws a straight line?', 'CIRCLE', 'TRIM', 'LINE', 'OFFSET', 'C', 'LINE draws straight segments.'],
    ['Mathematics', 'Easy', 'The area of a circle with radius 7 (π = 22/7) is:', '44', '154', '22', '49', 'B', 'πr² = 22/7 × 49 = 154.'],
    ['Safety', 'Easy', 'Before working on an electrical circuit, you should first:', 'Wear gloves only', 'Switch off and isolate the supply', 'Test with a finger', 'Work quickly', 'B', 'Always isolate the supply first.'],
  ],
  university: [
    ['Quantitative', 'Easy', 'What is 20% of 50 plus 10% of 30?', '10', '13', '15', '16', 'B', '10 + 3 = 13.'],
    ['Quantitative', 'Easy', 'A worker earns Rs 1,500 a day. How much in 6 days?', 'Rs 7,500', 'Rs 9,000', 'Rs 10,500', 'Rs 6,000', 'B', '1,500 × 6 = 9,000.'],
    ['Quantitative', 'Easy', 'The average of 10, 20, 30 and 40 is:', '20', '25', '30', '35', 'B', '100 ÷ 4 = 25.'],
    ['Quantitative', 'Medium', 'Simple interest on Rs 10,000 at 10% a year for 2 years is:', 'Rs 1,000', 'Rs 2,000', 'Rs 2,100', 'Rs 200', 'B', 'SI = 10,000 × 0.10 × 2 = 2,000.'],
    ['Analytical', 'Easy', 'Which is the odd one out?', 'Apple', 'Mango', 'Carrot', 'Banana', 'C', 'A carrot is a vegetable; the rest are fruits.'],
    ['Analytical', 'Medium', 'All A are B, and all B are C. Therefore:', 'All C are A', 'All A are C', 'No A is C', 'Some C are not B', 'B', 'The relation is transitive.'],
    ['Analytical', 'Easy', 'What comes next: 3, 9, 27, ?', '36', '54', '81', '108', 'C', 'Each term is multiplied by 3.'],
    ['Verbal', 'Easy', 'A synonym of "abundant" is:', 'Scarce', 'Plentiful', 'Rare', 'Empty', 'B', 'Abundant means plentiful.'],
    ['Verbal', 'Easy', 'The antonym of "transparent" is:', 'Clear', 'Opaque', 'Bright', 'Thin', 'B', 'Opaque things do not let light through.'],
    ['Verbal', 'Easy', 'Which spelling is correct?', 'Accomodate', 'Acommodate', 'Accommodate', 'Acomodate', 'C', 'Double "c" and double "m".'],
    ['Professional Skills', 'Easy', 'In Excel, which function adds a range of cells?', 'COUNT', 'SUM', 'AVERAGE', 'MAX', 'B', 'SUM adds values.'],
    ['Professional Skills', 'Easy', 'For a fresh graduate, a CV should usually be:', '1–2 pages', '5–6 pages', 'Half a page', '10 pages', 'A', 'Recruiters prefer short, focused CVs.'],
  ],
};

/** Inserts the starting-test questions once (idempotent per class). */
export async function ensurePlacementQuestions(): Promise<number> {
  let added = 0;
  for (const [level, questions] of Object.entries(PLACEMENT_QUESTIONS) as [EducationLevel, Q[]][]) {
    const testType = placementTestId(level);
    const existing = await queryOne<any>(`SELECT COUNT(*)::int AS n FROM entry_test_questions WHERE test_type = $1`, [testType]);
    if ((existing?.n ?? 0) > 0) continue;
    for (const [i, [subject, difficulty, question, ...rest]] of questions.entries()) {
      // Spread the answer key across A–D so guessing one letter doesn't pay off.
      const [a0, b0, c0, d0, key, explanation] = rest as [string, string, string, string, Q[7], string];
      const { options: [a, b, c, d], correct } = balanceOptions([a0, b0, c0, d0], key, i);
      await pool.query(
        `INSERT INTO entry_test_questions (test_type, subject, difficulty, question, option_a, option_b, option_c, option_d, correct, explanation, chapter, marks, negative_marks, is_sample)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'Starting test',1,0,TRUE)`,
        [testType, subject, difficulty, question, a, b, c, d, correct, explanation]);
      added++;
    }
  }
  return added;
}
