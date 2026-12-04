/**
 * Starter questions per class, matching the website's config/classSuggestions.js.
 */
import type { EducationLevel } from './access';

type Prompts = { en: string[]; ur: string[] };

const CHAT: Record<EducationLevel, Prompts> = {
  class8: {
    en: ['Which Matric group should I choose: Science or Arts?', 'What is the difference between Biology and Computer Science groups?', 'Which careers need the Science group?', 'How can I prepare for Class 9 board exams early?', 'What are O-Levels and how are they different from Matric?'],
    ur: ['مجھے میٹرک میں سائنس لینی چاہیے یا آرٹس؟', 'بائیولوجی اور کمپیوٹر گروپ میں کیا فرق ہے؟', 'کن کیریئرز کے لیے سائنس گروپ ضروری ہے؟', 'نویں جماعت کی تیاری ابھی سے کیسے کروں؟', 'او لیول اور میٹرک میں کیا فرق ہے؟'],
  },
  class9: {
    en: ['How do I score 1000+ marks in Matric?', 'Should I pick Biology or Computer Science?', 'What can I do after Matric besides FSc?', 'Which free courses help with Class 9 Physics?', 'What is DAE and who should choose it?'],
    ur: ['میٹرک میں ہزار سے زیادہ نمبر کیسے لوں؟', 'بائیولوجی لوں یا کمپیوٹر سائنس؟', 'میٹرک کے بعد ایف ایس سی کے علاوہ کیا راستے ہیں؟', 'نویں جماعت کی فزکس کے لیے مفت کورسز؟', 'ڈی اے ای کیا ہے اور کس کے لیے ہے؟'],
  },
  class10: {
    en: ['Pre-Medical, Pre-Engineering or ICS: which suits me?', 'Which colleges are best for FSc in my city?', 'Is DAE a good option after Matric?', 'Which scholarships can I get after Matric?', 'How is the Matric result used for admissions?'],
    ur: ['پری میڈیکل، پری انجینئرنگ یا آئی سی ایس: میرے لیے کیا بہتر ہے؟', 'میرے شہر میں ایف ایس سی کے لیے اچھے کالج کون سے ہیں؟', 'کیا میٹرک کے بعد ڈی اے ای اچھا ہے؟', 'میٹرک کے بعد کون سی اسکالرشپس مل سکتی ہیں؟', 'داخلوں میں میٹرک کا رزلٹ کیسے استعمال ہوتا ہے؟'],
  },
  class11: {
    en: ['When should I start MDCAT or ECAT preparation?', 'What is the NUST NET pattern?', 'How is university merit calculated?', 'Which free online courses suit ICS students?', 'Which universities are best for my group?'],
    ur: ['ایم ڈی کیٹ یا ای کیٹ کی تیاری کب شروع کروں؟', 'نسٹ نیٹ ٹیسٹ کا پیٹرن کیا ہے؟', 'یونیورسٹی میرٹ کیسے بنتا ہے؟', 'آئی سی ایس طلباء کے لیے مفت آن لائن کورسز؟', 'میرے گروپ کے لیے بہترین یونیورسٹیاں کون سی ہیں؟'],
  },
  class12: {
    en: ['What is the MDCAT merit formula?', 'How many universities should I apply to?', 'Which scholarships can I apply for after FSc?', 'NUST, FAST or COMSATS for Computer Science?', 'What documents do I need for university admission?'],
    ur: ['ایم ڈی کیٹ کا میرٹ فارمولا کیا ہے؟', 'مجھے کتنی یونیورسٹیوں میں اپلائی کرنا چاہیے؟', 'ایف ایس سی کے بعد کون سی اسکالرشپس ملتی ہیں؟', 'کمپیوٹر سائنس کے لیے نسٹ، فاسٹ یا کامسیٹس؟', 'یونیورسٹی داخلے کے لیے کون سی دستاویزات چاہئیں؟'],
  },
  dae: {
    en: ['Can I do BSc Engineering after DAE?', 'Which jobs can I get with a DAE diploma?', 'How do I register with PEC or NAVTTC?', 'Which certifications help DAE Electrical students?', 'Can I work abroad with a DAE diploma?'],
    ur: ['کیا ڈی اے ای کے بعد بی ایس سی انجینئرنگ کر سکتا ہوں؟', 'ڈی اے ای ڈپلومہ کے ساتھ کون سی نوکریاں ملتی ہیں؟', 'پی ای سی یا ناوٹیک میں رجسٹریشن کیسے کروں؟', 'ڈی اے ای الیکٹریکل کے لیے کون سے سرٹیفکیٹ مفید ہیں؟', 'کیا ڈی اے ای کے ساتھ بیرون ملک کام کر سکتا ہوں؟'],
  },
  university: {
    en: ['How do I get my first internship?', 'How do I write a strong CV with no experience?', 'Which skills are in demand for my degree?', 'Which scholarships are there for an MS abroad?', 'How should I prepare for a technical interview?'],
    ur: ['پہلی انٹرن شپ کیسے حاصل کروں؟', 'تجربے کے بغیر اچھی سی وی کیسے بناؤں؟', 'میری ڈگری کے لیے کون سی مہارتیں ضروری ہیں؟', 'بیرون ملک ایم ایس کے لیے کون سی اسکالرشپس ہیں؟', 'ٹیکنیکل انٹرویو کی تیاری کیسے کروں؟'],
  },
};

const FALLBACK: Prompts = {
  en: ['Best CS universities in Pakistan?', 'Ehsaas Scholarship eligibility', 'FSc Pre-Medical vs Pre-Engineering', 'How do I build an ATS-friendly resume?'],
  ur: ['پاکستان میں کمپیوٹر سائنس کی بہترین یونیورسٹیاں؟', 'احساس اسکالرشپ کی اہلیت', 'پری میڈیکل یا پری انجینئرنگ؟', 'اچھی سی وی کیسے بنائیں؟'],
};

/** Dashboard shortcuts per class, most useful first (website ids mapped to phone routes). */
const QUICK_ACTIONS: Record<EducationLevel, string[]> = {
  class8: ['entryTestPrep', 'quiz', 'grade8Matric', 'scholarships', 'courses'],
  class9: ['entryTestPrep', 'quiz', 'career', 'grade8Matric', 'scholarships', 'courses'],
  class10: ['entryTestPrep', 'quiz', 'fscMapper', 'career', 'scholarships'],
  class11: ['entryTestPrep', 'meritCalculator', 'universities', 'career', 'scholarships'],
  class12: ['entryTestPrep', 'meritCalculator', 'universities', 'scholarships', 'roadmap'],
  dae: ['entryTestPrep', 'jobs', 'skillGap', 'tevtaIt', 'universities'],
  university: ['entryTestPrep', 'jobs', 'resume', 'mockInterview', 'skillGap'],
};

export function quickActionsForLevel(level: string | null | undefined): string[] {
  return (level && QUICK_ACTIONS[level as EducationLevel]) || ['entryTestPrep', 'quiz', 'career', 'scholarships', 'courses'];
}

export function chatPromptsForLevel(level: string | null | undefined, language: string = 'en'): string[] {
  const set = (level && CHAT[level as EducationLevel]) || FALLBACK;
  return language === 'ur' ? set.ur : set.en;
}

/** Skill names to suggest in skill inputs — same lists as the website's skillSuggestionsForLevel. */
const SKILLS: Record<string, string[]> = {"class8":["Reading","Basic Computer Skills","Mathematics","Drawing","Typing","Communication","Teamwork","Problem Solving","Time Management","Public Speaking","English Writing"],"class9":["Basic Computer Skills","Mathematics","Scientific Reasoning","Typing","MS Office","Communication","Teamwork","Problem Solving","Time Management","Public Speaking","English Writing"],"class10":["MS Office","Basic Programming","Mathematics","Typing","Graphic Design","Communication","Teamwork","Problem Solving","Time Management","Public Speaking","English Writing"],"class11":["Python","MS Office","Mathematics","Physics Problem Solving","Research","Communication","Teamwork","Problem Solving","Time Management","Public Speaking","English Writing"],"class12":["Python","MS Office","Research","Critical Thinking","Leadership","Communication","Teamwork","Problem Solving","Time Management","Public Speaking","English Writing"],"olevel":["Python","MS Office","Data Analysis","Communication","Teamwork","Problem Solving","Time Management","Public Speaking","English Writing"],"alevel":["Python","MS Office","Data Analysis","Communication","Teamwork","Problem Solving","Time Management","Public Speaking","English Writing"],"dae":["AutoCAD","Electrical Wiring","PLC Programming","Preventive Maintenance","Welding","MS Excel","Communication","Teamwork","Problem Solving","Time Management","Public Speaking","English Writing"],"university":["Python","JavaScript","SQL","Data Analysis","Machine Learning","UI/UX Design","Project Management","Research","Communication","Teamwork","Problem Solving","Time Management","Public Speaking","English Writing"],"graduate":["Python","MS Office","Data Analysis","Communication","Teamwork","Problem Solving","Time Management","Public Speaking","English Writing"],"__fallback":["Python","MS Office","Data Analysis","Communication","Teamwork","Problem Solving","Time Management","Public Speaking","English Writing"]};
export function skillSuggestionsForLevel(level: string | null | undefined): string[] {
  return SKILLS[level || ''] || SKILLS.__fallback;
}

/** Career names to suggest in "target career" inputs — same lists as the website's careerSuggestionsForLevel. */
const CAREERS: Record<string, string[]> = {"class8":["Doctor (MBBS)","Software Engineer","Teacher / Lecturer","Armed Forces Officer","Civil Engineer","Graphic / UI Designer"],"class9":["Doctor (MBBS)","Software Engineer","Electrical Engineer","Pharmacist","Chartered Accountant","Web Developer"],"class10":["Doctor (MBBS)","Software Engineer","Civil Engineer","Chartered Accountant","Electrician / Electrical Technician","Data Scientist / AI Engineer"],"class11":["Doctor (MBBS)","Software Engineer","Electrical Engineer","Chartered Accountant","Pharmacist","Architect"],"class12":["Doctor (MBBS)","Software Engineer","Data Scientist / AI Engineer","Civil Engineer","Chartered Accountant","Lawyer"],"olevel":["Software Engineer","Doctor (MBBS)","Civil Engineer","Chartered Accountant","Data Scientist / AI Engineer","Teacher / Lecturer"],"alevel":["Software Engineer","Doctor (MBBS)","Civil Engineer","Chartered Accountant","Data Scientist / AI Engineer","Teacher / Lecturer"],"dae":["Electrician / Electrical Technician","HVAC / Refrigeration Technician","Civil Engineer","Mechanical Engineer","Electrical Engineer","Software Engineer"],"university":["Software Engineer","Data Scientist / AI Engineer","Cyber Security Analyst","Business / Marketing Manager","Finance / Banking Professional","Civil Services Officer (CSS / PMS)"],"graduate":["Software Engineer","Doctor (MBBS)","Civil Engineer","Chartered Accountant","Data Scientist / AI Engineer","Teacher / Lecturer"],"__fallback":["Software Engineer","Doctor (MBBS)","Civil Engineer","Chartered Accountant","Data Scientist / AI Engineer","Teacher / Lecturer"]};
export function careerSuggestionsForLevel(level: string | null | undefined): string[] {
  return CAREERS[level || ''] || CAREERS.__fallback;
}
