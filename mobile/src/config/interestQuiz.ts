/**
 * Interest quiz constants and scoring — a copy of the website's data/interestQuiz.js
 * (RIASEC types, Likert scale, study areas, level recommendations, scoreQuiz) so both apps
 * score and display the quiz the same way. Recommendation links use the website's page ids.
 */
export const RIASEC_TYPES: Record<string, { en: string; ur: string; desc: string; descUr: string }> = {
  R: { en: 'Realistic', ur: 'عملی', desc: 'You like hands-on work with tools, machines and practical tasks.', descUr: 'آپ اوزاروں، مشینوں اور عملی کاموں کو پسند کرتے ہیں۔' },
  I: { en: 'Investigative', ur: 'تحقیقی', desc: 'You enjoy science, research and solving problems by thinking them through.', descUr: 'آپ سائنس، تحقیق اور سوچ بچار سے مسائل حل کرنا پسند کرتے ہیں۔' },
  A: { en: 'Artistic', ur: 'تخلیقی', desc: 'You like creating, designing, writing and expressing ideas.', descUr: 'آپ تخلیق، ڈیزائن، تحریر اور خیالات کے اظہار کو پسند کرتے ہیں۔' },
  S: { en: 'Social', ur: 'سماجی', desc: 'You enjoy helping, teaching and caring for people.', descUr: 'آپ لوگوں کی مدد، تدریس اور خدمت کو پسند کرتے ہیں۔' },
  E: { en: 'Enterprising', ur: 'قائدانہ', desc: 'You like leading, persuading, selling and starting things.', descUr: 'آپ قیادت، قائل کرنے اور نئے کام شروع کرنے کو پسند کرتے ہیں۔' },
  C: { en: 'Conventional', ur: 'منظم', desc: 'You like organised work with data, numbers and clear rules.', descUr: 'آپ ڈیٹا، اعداد اور واضح اصولوں کے ساتھ منظم کام پسند کرتے ہیں۔' },
};

export const LIKERT = [
  { value: 1, en: 'Strongly disagree', ur: 'بالکل متفق نہیں' },
  { value: 2, en: 'Disagree', ur: 'متفق نہیں' },
  { value: 3, en: 'Not sure', ur: 'یقین نہیں' },
  { value: 4, en: 'Agree', ur: 'متفق' },
  { value: 5, en: 'Strongly agree', ur: 'بالکل متفق' },
];

/** The 8 study areas the quiz recommends. */
export const AREAS: Record<string, { en: string; ur: string; icon: string }> = {
  medical:     { en: 'Medicine & Health', ur: 'طب اور صحت', icon: 'Stethoscope' },
  engineering: { en: 'Engineering & Physical Sciences', ur: 'انجینئرنگ اور طبیعیاتی علوم', icon: 'Cog' },
  computing:   { en: 'Computing & IT', ur: 'کمپیوٹنگ اور آئی ٹی', icon: 'Laptop' },
  business:    { en: 'Business, Commerce & Finance', ur: 'کاروبار، کامرس اور مالیات', icon: 'Briefcase' },
  humanities:  { en: 'Law, Media & Public Service', ur: 'قانون، میڈیا اور سرکاری خدمات', icon: 'Scale' },
  creative:    { en: 'Art, Design & Architecture', ur: 'آرٹ، ڈیزائن اور آرکیٹیکچر', icon: 'Palette' },
  technical:   { en: 'Technical & Vocational Trades', ur: 'تکنیکی اور ہنرمندانہ شعبے', icon: 'Wrench' },
  social:      { en: 'Education, Psychology & Social Work', ur: 'تعلیم، نفسیات اور سماجی خدمت', icon: 'HeartHandshake' },
};

/** How each RIASEC type feeds the study areas (added to the area score). */
export const RIASEC_TO_AREAS: Record<string, Record<string, number>> = {
  R: { technical: 2, engineering: 1.5 },
  I: { medical: 1.5, engineering: 1.5, computing: 1.5 },
  A: { creative: 2, humanities: 1 },
  S: { social: 2, medical: 1 },
  E: { business: 2, humanities: 1.5 },
  C: { business: 1.5, computing: 1 },
};


export type Recommendation = { title: string; text: string; links: string[] };
export const RECOMMENDATIONS: Record<string, Record<string, Recommendation>> = {
  class8: {
    medical:     { title: 'Matric: Science (Biology) group', text: 'Biology, Chemistry and Physics keep the medical route open (FSc Pre-Medical → MBBS, BDS, Pharm-D, Nursing).', links: ['grade8Matric', 'degreeCareer'] },
    engineering: { title: 'Matric: Science group (Computer Science or Biology)', text: 'Take Mathematics and Physics seriously — they lead to FSc Pre-Engineering or DAE and then engineering.', links: ['grade8Matric', 'degreeCareer'] },
    computing:   { title: 'Matric: Science (Computer Science) group', text: 'Computer Science with Mathematics leads to ICS or Pre-Engineering and then BS Computer Science / Software Engineering.', links: ['grade8Matric', 'degreeCareer'] },
    business:    { title: 'Matric: Science (Computer) or Humanities with Mathematics', text: 'Keep Mathematics — it leads to ICom, then BBA, Accounting (CA/ACCA) or Economics.', links: ['grade8Matric', 'degreeCareer'] },
    humanities:  { title: 'Matric: Humanities / Arts group', text: 'Leads to FA and then law (LLB), media, international relations or civil services.', links: ['grade8Matric', 'degreeCareer'] },
    creative:    { title: 'Matric: Humanities / Arts group (with Art or Computer)', text: 'Leads to FA with Fine Arts or to A-Levels Art, then design, architecture or media.', links: ['grade8Matric', 'degreeCareer'] },
    technical:   { title: 'Matric: Technical group or Science', text: 'After Matric you can join DAE (3-year diploma) or a TEVTA trade course and start earning sooner.', links: ['grade8Matric', 'tevtaIt'] },
    social:      { title: 'Matric: Humanities or Science (Biology)', text: 'Leads to FA / Pre-Medical and then education, psychology, nursing or social work.', links: ['grade8Matric', 'degreeCareer'] },
  },
  matric: {
    medical:     { title: 'Inter: FSc Pre-Medical', text: 'Then MDCAT for MBBS / BDS, or Pharm-D, DPT, Nursing and allied health degrees.', links: ['fscMapper', 'careerAi', 'scholarships'] },
    engineering: { title: 'Inter: FSc Pre-Engineering (or DAE)', text: 'Then ECAT / NUST NET for BE / BSc Engineering. DAE is a practical 3-year route with lateral entry later.', links: ['fscMapper', 'careerAi', 'tevtaIt'] },
    computing:   { title: 'Inter: ICS (or FSc Pre-Engineering)', text: 'Then BS Computer Science, Software Engineering, AI or Data Science through NTS-NAT / NET / university tests.', links: ['fscMapper', 'careerAi'] },
    business:    { title: 'Inter: ICom (or ICS with Statistics)', text: 'Then BBA, BS Accounting & Finance, Economics, or CA / ACCA professional exams.', links: ['fscMapper', 'careerAi'] },
    humanities:  { title: 'Inter: FA / Humanities', text: 'Then LLB (5 years), Mass Communication, International Relations or BS English — and CSS later.', links: ['fscMapper', 'careerAi'] },
    creative:    { title: 'Inter: FA (Fine Arts) or A-Levels', text: 'Then BFA, Graphic Design or Architecture — most art schools hold an aptitude test.', links: ['fscMapper', 'careerAi'] },
    technical:   { title: 'DAE diploma or a TEVTA trade', text: 'A 3-year DAE or a 3–12 month TEVTA course (many pay a stipend) leads to skilled jobs quickly.', links: ['tevtaIt', 'careerAi', 'scholarships'] },
    social:      { title: 'Inter: FA (Psychology / Education) or Pre-Medical', text: 'Then BS Psychology, Education, Social Work or Nursing.', links: ['fscMapper', 'careerAi'] },
  },
  inter: {
    medical:     { title: 'Degrees: MBBS, BDS, Pharm-D, DPT, Nursing', text: 'Prepare for MDCAT (or NUMS). Check public and private medical college merit lists.', links: ['careerAi', 'universities', 'entryTestPrep', 'meritCalculator'] },
    engineering: { title: 'Degrees: BE / BSc Engineering (Civil, Electrical, Mechanical…)', text: 'Prepare for ECAT, NUST NET or ETEA and compare engineering universities.', links: ['careerAi', 'universities', 'entryTestPrep', 'meritCalculator'] },
    computing:   { title: 'Degrees: BS Computer Science, Software Engineering, AI, Data Science', text: 'Prepare for NTS-NAT, NUST NET or FAST tests. Start a small coding portfolio now.', links: ['careerAi', 'universities', 'entryTestPrep', 'courses'] },
    business:    { title: 'Degrees: BBA, Accounting & Finance, Economics, CA / ACCA', text: 'Compare business schools and professional routes; many have their own admission tests.', links: ['careerAi', 'universities', 'scholarships'] },
    humanities:  { title: 'Degrees: LLB, Mass Communication, International Relations, English', text: 'Law needs the LAT test. A strong English and general-knowledge base helps for CSS later.', links: ['careerAi', 'universities', 'scholarships'] },
    creative:    { title: 'Degrees: BFA, Design, Architecture, Media', text: 'Build a portfolio and prepare for aptitude tests (NCA, BNU, IVS and others).', links: ['careerAi', 'universities'] },
    technical:   { title: 'BSc Engineering Technology or a skills route', text: 'Engineering technology degrees and NAVTTC / TEVTA programmes lead to practical careers.', links: ['careerAi', 'universities', 'tevtaIt'] },
    social:      { title: 'Degrees: Psychology, Education, Social Work, Nursing', text: 'Look for universities offering these programmes and related scholarships.', links: ['careerAi', 'universities', 'scholarships'] },
  },
  dae: {
    medical:     { title: 'Allied health and lab technology', text: 'Consider medical lab, biomedical or health technology programmes and certifications.', links: ['careerAi', 'courses', 'jobs'] },
    engineering: { title: 'BSc Engineering Technology / BE (lateral entry)', text: 'DAE holders can join engineering technology degrees, or start as a sub-engineer.', links: ['careerAi', 'universities', 'jobs'] },
    computing:   { title: 'BS IT / Computer Science or IT certifications', text: 'Free certifications (Google, Cisco, DigiSkills) plus a degree open software and networking jobs.', links: ['careerAi', 'courses', 'jobs'] },
    business:    { title: 'Supervisory roles, BBA or your own workshop', text: 'Combine your technical diploma with business skills or a BBA.', links: ['careerAi', 'courses', 'jobs'] },
    humanities:  { title: 'Technical training, teaching or public sector', text: 'Consider technical teaching, training roles or public-sector technical jobs.', links: ['careerAi', 'jobs'] },
    creative:    { title: 'CAD, 3D design and drafting', text: 'AutoCAD, 3D modelling and product design build on a DAE well.', links: ['careerAi', 'courses'] },
    technical:   { title: 'Skilled jobs and advanced trade certificates', text: 'Look at jobs for technicians and advanced TEVTA / NAVTTC certifications.', links: ['jobs', 'tevtaIt', 'courses'] },
    social:      { title: 'Technical teaching and training', text: 'Instructor roles at technical institutes suit people who like helping others learn.', links: ['careerAi', 'jobs'] },
  },
  university: {
    medical:     { title: 'Health careers, house job, FCPS / MS', text: 'Plan your specialisation and look at postgraduate scholarships.', links: ['careerAi', 'scholarships', 'jobs'] },
    engineering: { title: 'Engineering jobs, PEC registration, MS', text: 'Build internships and consider MS abroad with funded scholarships.', links: ['careerAi', 'jobs', 'scholarships'] },
    computing:   { title: 'Software, data and cloud careers', text: 'Add free certifications and a project portfolio; apply for internships.', links: ['careerAi', 'courses', 'jobs', 'skillGap'] },
    business:    { title: 'Finance, marketing and management careers', text: 'Consider CA/ACCA, MBA later and management trainee programmes.', links: ['careerAi', 'jobs', 'courses'] },
    humanities:  { title: 'Law, media, policy and CSS', text: 'Prepare for CSS/PMS or the bar; build writing and research experience.', links: ['careerAi', 'jobs', 'scholarships'] },
    creative:    { title: 'Design, architecture and media careers', text: 'Grow your portfolio; freelancing and studio jobs are common starts.', links: ['careerAi', 'courses', 'jobs'] },
    technical:   { title: 'Technical specialist and field roles', text: 'Professional certifications and field experience lead to senior technical roles.', links: ['careerAi', 'courses', 'jobs'] },
    social:      { title: 'Teaching, counselling and development work', text: 'Look at MPhil options, NGO roles and teaching positions.', links: ['careerAi', 'jobs', 'scholarships'] },
  },
};

export const recommendationGroup = (level?: string | null) =>
  level === 'class8' ? 'class8' : level === 'class9' || level === 'class10' ? 'matric'
    : level === 'class11' || level === 'class12' ? 'inter' : level === 'dae' ? 'dae' : level === 'university' ? 'university' : 'matric';


export type QuizResult = { riasecPct: Record<string, number>; code: string; areaPct: Record<string, number>; ranked: string[]; pathway: string | null };

/** Scores the RIASEC questions the student answered (the website passes no subject questions). */
export function scoreQuiz(riasecAnswers: Record<string, number>, riasecQuestions: { id: string | number; category: string }[]): QuizResult {
  const riasec: Record<string, number> = { R: 0, I: 0, A: 0, S: 0, E: 0, C: 0 };
  const counts: Record<string, number> = { R: 0, I: 0, A: 0, S: 0, E: 0, C: 0 };
  for (const q of riasecQuestions) {
    const v = riasecAnswers[q.id];
    if (v && q.category in riasec) { riasec[q.category] += v; counts[q.category] += 1; }
  }
  const riasecPct = Object.fromEntries(Object.keys(riasec).map((k) => [k, counts[k] ? Math.round((riasec[k] / (counts[k] * 5)) * 100) : 0]));
  const code = Object.keys(riasecPct).sort((a, b) => riasecPct[b] - riasecPct[a]).slice(0, 3).join('');
  const areas: Record<string, number> = Object.fromEntries(Object.keys(AREAS).map((k) => [k, 0]));
  for (const [type, map] of Object.entries(RIASEC_TO_AREAS)) {
    for (const [a, w] of Object.entries(map)) areas[a] += (riasecPct[type] / 100) * w * 2;
  }
  const max = Math.max(...Object.values(areas), 1);
  const areaPct = Object.fromEntries(Object.entries(areas).map(([k, v]) => [k, Math.round((v / max) * 100)]));
  const ranked = Object.keys(areaPct).sort((a, b) => areaPct[b] - areaPct[a]);
  return { riasecPct, code, areaPct, ranked, pathway: null };
}
