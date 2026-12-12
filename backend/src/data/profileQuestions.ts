/**
 * The psychology and technical parts of the interest test (after the 30 RIASEC statements).
 *
 * Psychology: two agree/disagree statements for each of six O*NET work styles (the personality side the
 * career-field model was trained on). Technical: two short aptitude questions for each of six areas, each with
 * one right answer; the key stays on the server (publicTechnical leaves it out).
 */
export const PSYCH_TRAITS = {
  detail: { en: 'Attention to detail', ur: 'باریکی پر توجہ' },
  innovation: { en: 'New ideas', ur: 'نئے خیالات' },
  leadership: { en: 'Leadership', ur: 'قیادت' },
  empathy: { en: 'Understanding others', ur: 'دوسروں کو سمجھنا' },
  stress: { en: 'Calm under pressure', ur: 'دباؤ میں پُرسکون' },
  cooperation: { en: 'Teamwork', ur: 'مل کر کام' },
} as const;
export type PsychTrait = keyof typeof PSYCH_TRAITS;

export const TECH_AREAS = {
  logical: { en: 'Logical reasoning', ur: 'منطقی سوچ' },
  numerical: { en: 'Numbers', ur: 'اعداد' },
  verbal: { en: 'Language', ur: 'زبان' },
  spatial: { en: 'Shapes and space', ur: 'شکلیں اور سمتیں' },
  mechanical: { en: 'Machines', ur: 'مشینیں' },
  computing: { en: 'Computers', ur: 'کمپیوٹر' },
} as const;
export type TechArea = keyof typeof TECH_AREAS;

export interface PsychQuestion { id: string; trait: PsychTrait; textEn: string; textUr: string }
export interface TechQuestion { id: string; area: TechArea; textEn: string; textUr: string; options: { en: string; ur: string }[]; answer: number }

export const PSYCH_QUESTIONS: PsychQuestion[] = [
  { id: 'p1', trait: 'detail', textEn: 'I check my work carefully for small mistakes before I hand it in.', textUr: 'کام جمع کرانے سے پہلے میں چھوٹی غلطیوں کے لیے اسے غور سے دیکھتا/دیکھتی ہوں۔' },
  { id: 'p2', trait: 'detail', textEn: 'I notice small details that other people often miss.', textUr: 'میں وہ چھوٹی باتیں دیکھ لیتا/لیتی ہوں جو دوسرے اکثر نظرانداز کر دیتے ہیں۔' },
  { id: 'p3', trait: 'innovation', textEn: 'I like finding a new way to do something instead of the usual way.', textUr: 'مجھے کسی کام کو معمول کے بجائے نئے طریقے سے کرنا اچھا لگتا ہے۔' },
  { id: 'p4', trait: 'innovation', textEn: 'I often come up with ideas that nobody else thought of.', textUr: 'مجھے اکثر ایسے خیال آتے ہیں جو کسی اور نے نہیں سوچے۔' },
  { id: 'p5', trait: 'leadership', textEn: 'In group work, I usually take charge and organise the others.', textUr: 'گروپ کے کام میں عموماً میں ذمہ داری لے کر باقیوں کو منظم کرتا/کرتی ہوں۔' },
  { id: 'p6', trait: 'leadership', textEn: 'I like being responsible for decisions that affect a team.', textUr: 'مجھے ٹیم پر اثر ڈالنے والے فیصلوں کی ذمہ داری لینا اچھا لگتا ہے۔' },
  { id: 'p7', trait: 'empathy', textEn: 'I can tell when a friend is upset, even if they do not say so.', textUr: 'دوست پریشان ہو تو میں بغیر بتائے بھی جان لیتا/لیتی ہوں۔' },
  { id: 'p8', trait: 'empathy', textEn: 'I think about how my choices will make other people feel.', textUr: 'میں سوچتا/سوچتی ہوں کہ میرے فیصلوں سے دوسروں کو کیسا محسوس ہوگا۔' },
  { id: 'p9', trait: 'stress', textEn: 'I stay calm and think clearly under pressure, for example just before an exam.', textUr: 'دباؤ میں، مثلاً امتحان سے ذرا پہلے، میں پُرسکون رہ کر صاف سوچ سکتا/سکتی ہوں۔' },
  { id: 'p10', trait: 'stress', textEn: 'When something goes wrong, I recover quickly and keep going.', textUr: 'کچھ غلط ہو جائے تو میں جلد سنبھل کر آگے بڑھتا/بڑھتی ہوں۔' },
  { id: 'p11', trait: 'cooperation', textEn: 'I enjoy working with others towards a shared goal.', textUr: 'مجھے دوسروں کے ساتھ مل کر ایک مشترکہ مقصد کے لیے کام کرنا اچھا لگتا ہے۔' },
  { id: 'p12', trait: 'cooperation', textEn: 'I am happy to help a classmate even when it does not help me.', textUr: 'میں ہم جماعت کی مدد خوشی سے کرتا/کرتی ہوں، چاہے مجھے اس کا فائدہ نہ ہو۔' },
];

const o = (en: string, ur: string) => ({ en, ur });
export const TECH_QUESTIONS: TechQuestion[] = [
  { id: 't1', area: 'logical', answer: 0,
    textEn: 'Everyone in the robotics team can code. Ali is in the robotics team. Which must be true?',
    textUr: 'روبوٹکس ٹیم کا ہر رکن کوڈ کر سکتا ہے۔ علی روبوٹکس ٹیم میں ہے۔ کون سی بات لازماً درست ہے؟',
    options: [o('Ali can code', 'علی کوڈ کر سکتا ہے'), o('Everyone who can code is in the team', 'کوڈ کرنے والا ہر شخص ٹیم میں ہے'), o('Ali leads the team', 'علی ٹیم کا سربراہ ہے'), o('Ali cannot draw', 'علی ڈرائنگ نہیں کر سکتا')] },
  { id: 't2', area: 'logical', answer: 1,
    textEn: 'What comes next? A, C, F, J, O, …',
    textUr: 'اگلا حرف کیا ہوگا؟ A, C, F, J, O, …',
    options: [o('T', 'T'), o('U', 'U'), o('V', 'V'), o('S', 'S')] },
  { id: 't3', area: 'numerical', answer: 2,
    textEn: 'A shirt costs Rs 800 and is on 25% discount. What is the sale price?',
    textUr: 'ایک قمیض 800 روپے کی ہے اور اس پر 25% رعایت ہے۔ رعایتی قیمت کیا ہے؟',
    options: [o('Rs 575', '575 روپے'), o('Rs 625', '625 روپے'), o('Rs 600', '600 روپے'), o('Rs 200', '200 روپے')] },
  { id: 't4', area: 'numerical', answer: 3,
    textEn: '3 workers build a wall in 12 days. Working at the same speed, how many days do 6 workers take?',
    textUr: '3 مزدور ایک دیوار 12 دن میں بناتے ہیں۔ اسی رفتار سے 6 مزدور کتنے دن لیں گے؟',
    options: [o('24 days', '24 دن'), o('9 days', '9 دن'), o('4 days', '4 دن'), o('6 days', '6 دن')] },
  { id: 't5', area: 'verbal', answer: 1,
    textEn: 'Which word is closest in meaning to "reluctant"?',
    textUr: 'انگریزی لفظ "reluctant" کے قریب ترین معنی کون سا ہے؟',
    options: [o('Eager', 'Eager (بےتاب)'), o('Unwilling', 'Unwilling (ہچکچاتا ہوا)'), o('Angry', 'Angry (غصے میں)'), o('Tired', 'Tired (تھکا ہوا)')] },
  { id: 't6', area: 'verbal', answer: 2,
    textEn: 'Doctor is to hospital as teacher is to …',
    textUr: 'ڈاکٹر کا تعلق ہسپتال سے ہے، تو استاد کا تعلق … سے ہے',
    options: [o('Book', 'کتاب'), o('Student', 'طالب علم'), o('School', 'اسکول'), o('Chalk', 'چاک')] },
  { id: 't7', area: 'spatial', answer: 3,
    textEn: 'A cube is painted on all six sides and then cut into 27 equal small cubes. How many small cubes have paint on exactly one face?',
    textUr: 'ایک مکعب کے چھے رخ رنگے گئے، پھر اسے 27 برابر چھوٹے مکعبوں میں کاٹا گیا۔ کتنے چھوٹے مکعبوں کے صرف ایک رخ پر رنگ ہے؟',
    options: [o('8', '8'), o('12', '12'), o('1', '1'), o('6', '6')] },
  { id: 't8', area: 'spatial', answer: 1,
    textEn: 'You face north. You turn 90° clockwise twice, then 90° anticlockwise once. Which way are you facing?',
    textUr: 'آپ کا رخ شمال کی طرف ہے۔ آپ دو بار گھڑی کی سمت 90° مڑتے ہیں، پھر ایک بار الٹی سمت 90°۔ اب آپ کا رخ کس طرف ہے؟',
    options: [o('North', 'شمال'), o('East', 'مشرق'), o('South', 'جنوب'), o('West', 'مغرب')] },
  { id: 't9', area: 'mechanical', answer: 2,
    textEn: 'Two gears are meshed together. The first one turns clockwise. Which way does the second one turn?',
    textUr: 'دو گراریاں آپس میں جڑی ہیں۔ پہلی گھڑی کی سمت گھومتی ہے۔ دوسری کس سمت گھومے گی؟',
    options: [o('Clockwise', 'گھڑی کی سمت'), o('It does not turn', 'نہیں گھومے گی'), o('Anticlockwise', 'گھڑی کی الٹی سمت'), o('It depends on its colour', 'اس کے رنگ پر منحصر ہے')] },
  { id: 't10', area: 'mechanical', answer: 0,
    textEn: 'You lift a heavy rock with a long bar (a lever). Where should the pivot be so you need the least force?',
    textUr: 'آپ ایک لمبی سلاخ (لیور) سے بھاری پتھر اٹھاتے ہیں۔ سب سے کم زور لگانے کے لیے سہارا (پِوٹ) کہاں ہونا چاہیے؟',
    options: [o('Close to the rock', 'پتھر کے قریب'), o('Close to your hands', 'ہاتھوں کے قریب'), o('Exactly in the middle', 'بالکل درمیان میں'), o('It makes no difference', 'کوئی فرق نہیں پڑتا')] },
  { id: 't11', area: 'computing', answer: 3,
    textEn: 'The binary number 101 is which ordinary (decimal) number?',
    textUr: 'بائنری عدد 101 عام (اعشاری) عدد میں کتنا ہے؟',
    options: [o('3', '3'), o('101', '101'), o('6', '6'), o('5', '5')] },
  { id: 't12', area: 'computing', answer: 2,
    textEn: 'Which of these is an input device?',
    textUr: 'ان میں سے کون سا اِن پُٹ (داخل کرنے والا) آلہ ہے؟',
    options: [o('Monitor', 'مانیٹر'), o('Printer', 'پرنٹر'), o('Keyboard', 'کی بورڈ'), o('Speaker', 'اسپیکر')] },
];

/** What the student sees: no answer key. */
export const publicTechnical = () => TECH_QUESTIONS.map(({ answer: _a, ...q }) => q);

const pct = (n: number) => Math.round(Math.max(0, Math.min(100, n)));

/** 1–5 agreement per statement -> 0–100 per trait (average of the trait's statements). */
export function scorePsych(answers: Record<string, unknown>): Record<PsychTrait, number> {
  const out = {} as Record<PsychTrait, number>;
  for (const t of Object.keys(PSYCH_TRAITS) as PsychTrait[]) {
    const vals = PSYCH_QUESTIONS.filter((q) => q.trait === t).map((q) => Number(answers?.[q.id])).filter((v) => v >= 1 && v <= 5);
    out[t] = vals.length ? pct(((vals.reduce((a, b) => a + b, 0) / vals.length - 1) / 4) * 100) : 50;
  }
  return out;
}

/** Chosen option index per question -> % right per area. */
export function scoreTech(answers: Record<string, unknown>): Record<TechArea, number> {
  const out = {} as Record<TechArea, number>;
  for (const a of Object.keys(TECH_AREAS) as TechArea[]) {
    const qs = TECH_QUESTIONS.filter((q) => q.area === a);
    out[a] = pct((qs.filter((q) => answers?.[q.id] !== undefined && answers?.[q.id] !== null && Number(answers[q.id]) === q.answer).length / qs.length) * 100);
  }
  return out;
}

/** Every question answered (psychology 1–5, technical a valid option). */
export function missingProfileAnswers(psych: Record<string, unknown>, tech: Record<string, unknown>): string[] {
  return [
    ...PSYCH_QUESTIONS.filter((q) => !(Number(psych?.[q.id]) >= 1 && Number(psych?.[q.id]) <= 5)).map((q) => q.id),
    ...TECH_QUESTIONS.filter((q) => { const v = tech?.[q.id]; return v === undefined || v === null || !(Number(v) >= 0 && Number(v) < q.options.length); }).map((q) => q.id),
  ];
}
