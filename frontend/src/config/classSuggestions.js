/**
 * classSuggestions.js — suggestions, starters and shortcuts tailored to the
 * student's class. Keep the level ids in sync with config/educationLevels.js.
 */

const GENERAL_SKILLS = ['Communication', 'Teamwork', 'Problem Solving', 'Time Management', 'Public Speaking', 'English Writing'];

const BY_LEVEL = {
  class8: {
    chat: {
      en: ['Which Matric group should I choose: Science or Arts?', 'What is the difference between Biology and Computer Science groups?', 'Which careers need the Science group?', 'How can I prepare for Class 9 board exams early?', 'What are O-Levels and how are they different from Matric?'],
      ur: ['مجھے میٹرک میں سائنس لینی چاہیے یا آرٹس؟', 'بائیولوجی اور کمپیوٹر گروپ میں کیا فرق ہے؟', 'کن کیریئرز کے لیے سائنس گروپ ضروری ہے؟', 'نویں جماعت کی تیاری ابھی سے کیسے کروں؟', 'او لیول اور میٹرک میں کیا فرق ہے؟'],
    },
    careers: ['Doctor (MBBS)', 'Software Engineer', 'Teacher / Lecturer', 'Armed Forces Officer', 'Civil Engineer', 'Graphic / UI Designer'],
    skills: ['Reading', 'Basic Computer Skills', 'Mathematics', 'Drawing', 'Typing', ...GENERAL_SKILLS],
    quickActions: ['entryTestPrep', 'quiz', 'grade8Matric', 'scholarships', 'courses'],
  },
  class9: {
    chat: {
      en: ['How do I score 1000+ marks in Matric?', 'Should I pick Biology or Computer Science?', 'What can I do after Matric besides FSc?', 'Which free courses help with Class 9 Physics?', 'What is DAE and who should choose it?'],
      ur: ['میٹرک میں ہزار سے زیادہ نمبر کیسے لوں؟', 'بائیولوجی لوں یا کمپیوٹر سائنس؟', 'میٹرک کے بعد ایف ایس سی کے علاوہ کیا راستے ہیں؟', 'نویں جماعت کی فزکس کے لیے مفت کورسز؟', 'ڈی اے ای کیا ہے اور کس کے لیے ہے؟'],
    },
    careers: ['Doctor (MBBS)', 'Software Engineer', 'Electrical Engineer', 'Pharmacist', 'Chartered Accountant', 'Web Developer'],
    skills: ['Basic Computer Skills', 'Mathematics', 'Scientific Reasoning', 'Typing', 'MS Office', ...GENERAL_SKILLS],
    quickActions: ['entryTestPrep', 'quiz', 'careerAi', 'grade8Matric', 'scholarships', 'courses'],
  },
  class10: {
    chat: {
      en: ['Pre-Medical, Pre-Engineering or ICS: which suits me?', 'Which colleges are best for FSc in my city?', 'Is DAE a good option after Matric?', 'Which scholarships can I get after Matric?', 'How is the Matric result used for admissions?'],
      ur: ['پری میڈیکل، پری انجینئرنگ یا آئی سی ایس: میرے لیے کیا بہتر ہے؟', 'میرے شہر میں ایف ایس سی کے لیے اچھے کالج کون سے ہیں؟', 'کیا میٹرک کے بعد ڈی اے ای اچھا ہے؟', 'میٹرک کے بعد کون سی اسکالرشپس مل سکتی ہیں؟', 'داخلوں میں میٹرک کا رزلٹ کیسے استعمال ہوتا ہے؟'],
    },
    careers: ['Doctor (MBBS)', 'Software Engineer', 'Civil Engineer', 'Chartered Accountant', 'Electrician / Electrical Technician', 'Data Scientist / AI Engineer'],
    skills: ['MS Office', 'Basic Programming', 'Mathematics', 'Typing', 'Graphic Design', ...GENERAL_SKILLS],
    quickActions: ['entryTestPrep', 'quiz', 'fscMapper', 'careerAi', 'scholarships'],
  },
  class11: {
    chat: {
      en: ['When should I start MDCAT or ECAT preparation?', 'What is the NUST NET pattern?', 'How is university merit calculated?', 'Which free online courses suit ICS students?', 'Which universities are best for my group?'],
      ur: ['ایم ڈی کیٹ یا ای کیٹ کی تیاری کب شروع کروں؟', 'نسٹ نیٹ ٹیسٹ کا پیٹرن کیا ہے؟', 'یونیورسٹی میرٹ کیسے بنتا ہے؟', 'آئی سی ایس طلباء کے لیے مفت آن لائن کورسز؟', 'میرے گروپ کے لیے بہترین یونیورسٹیاں کون سی ہیں؟'],
    },
    careers: ['Doctor (MBBS)', 'Software Engineer', 'Electrical Engineer', 'Chartered Accountant', 'Pharmacist', 'Architect'],
    skills: ['Python', 'MS Office', 'Mathematics', 'Physics Problem Solving', 'Research', ...GENERAL_SKILLS],
    quickActions: ['entryTestPrep', 'meritCalculator', 'universities', 'careerAi', 'scholarships'],
  },
  class12: {
    chat: {
      en: ['What is the MDCAT merit formula?', 'How many universities should I apply to?', 'Which scholarships can I apply for after FSc?', 'NUST, FAST or COMSATS for Computer Science?', 'What documents do I need for university admission?'],
      ur: ['ایم ڈی کیٹ کا میرٹ فارمولا کیا ہے؟', 'مجھے کتنی یونیورسٹیوں میں اپلائی کرنا چاہیے؟', 'ایف ایس سی کے بعد کون سی اسکالرشپس ملتی ہیں؟', 'کمپیوٹر سائنس کے لیے نسٹ، فاسٹ یا کامسیٹس؟', 'یونیورسٹی داخلے کے لیے کون سی دستاویزات چاہئیں؟'],
    },
    careers: ['Doctor (MBBS)', 'Software Engineer', 'Data Scientist / AI Engineer', 'Civil Engineer', 'Chartered Accountant', 'Lawyer'],
    skills: ['Python', 'MS Office', 'Research', 'Critical Thinking', 'Leadership', ...GENERAL_SKILLS],
    quickActions: ['entryTestPrep', 'meritCalculator', 'universities', 'scholarships', 'careerRoadmap'],
  },
  dae: {
    chat: {
      en: ['Can I do BSc Engineering after DAE?', 'Which jobs can I get with a DAE diploma?', 'How do I register with PEC or NAVTTC?', 'Which certifications help DAE Electrical students?', 'Can I work abroad with a DAE diploma?'],
      ur: ['کیا ڈی اے ای کے بعد بی ایس سی انجینئرنگ کر سکتا ہوں؟', 'ڈی اے ای ڈپلومہ کے ساتھ کون سی نوکریاں ملتی ہیں؟', 'پی ای سی یا ناوٹیک میں رجسٹریشن کیسے کروں؟', 'ڈی اے ای الیکٹریکل کے لیے کون سے سرٹیفکیٹ مفید ہیں؟', 'کیا ڈی اے ای کے ساتھ بیرون ملک کام کر سکتا ہوں؟'],
    },
    careers: ['Electrician / Electrical Technician', 'HVAC / Refrigeration Technician', 'Civil Engineer', 'Mechanical Engineer', 'Electrical Engineer', 'Software Engineer'],
    skills: ['AutoCAD', 'Electrical Wiring', 'PLC Programming', 'Preventive Maintenance', 'Welding', 'MS Excel', ...GENERAL_SKILLS],
    quickActions: ['entryTestPrep', 'jobs', 'skillGap', 'tevtaIt', 'universities'],
  },
  university: {
    chat: {
      en: ['How do I get my first internship?', 'How do I write a strong CV with no experience?', 'Which skills are in demand for my degree?', 'Which scholarships are there for an MS abroad?', 'How should I prepare for a technical interview?'],
      ur: ['پہلی انٹرن شپ کیسے حاصل کروں؟', 'تجربے کے بغیر اچھی سی وی کیسے بناؤں؟', 'میری ڈگری کے لیے کون سی مہارتیں ضروری ہیں؟', 'بیرون ملک ایم ایس کے لیے کون سی اسکالرشپس ہیں؟', 'ٹیکنیکل انٹرویو کی تیاری کیسے کروں؟'],
    },
    careers: ['Software Engineer', 'Data Scientist / AI Engineer', 'Cyber Security Analyst', 'Business / Marketing Manager', 'Finance / Banking Professional', 'Civil Services Officer (CSS / PMS)'],
    skills: ['Python', 'JavaScript', 'SQL', 'Data Analysis', 'Machine Learning', 'UI/UX Design', 'Project Management', 'Research', ...GENERAL_SKILLS],
    quickActions: ['entryTestPrep', 'jobs', 'resume', 'mockInterview', 'skillGap'],
  },
};

const FALLBACK = {
  chat: {
    en: ['What is the MDCAT merit formula?', 'Should I choose ICS or Pre-Engineering?', 'How do I apply for the Ehsaas Scholarship?', 'Top universities for Software Engineering in Pakistan?', 'What free IT courses are available in Pakistan?'],
    ur: ['ایم ڈی کیٹ کا میرٹ فارمولا کیا ہے؟', 'میٹرک کے بعد کون سا گروپ بہتر ہے؟', 'احساس اسکالرشپ کے لیے کون اہل ہے؟', 'بہترین آئی ٹی کیریئر کون سا ہے؟', 'ٹیوٹا کے مفت کورسز بتائیں'],
  },
  careers: ['Software Engineer', 'Doctor (MBBS)', 'Civil Engineer', 'Chartered Accountant', 'Data Scientist / AI Engineer', 'Teacher / Lecturer'],
  skills: ['Python', 'MS Office', 'Data Analysis', ...GENERAL_SKILLS],
  quickActions: ['entryTestPrep', 'quiz', 'careerAi', 'scholarships', 'courses'],
};

const forLevel = (level) => BY_LEVEL[level] || FALLBACK;

/** Starter questions for the AI chat. */
export const chatPromptsForLevel = (level, lang = 'en') => forLevel(level).chat[lang === 'ur' ? 'ur' : 'en'];
/** Career names to suggest in "target career" inputs. */
export const careerSuggestionsForLevel = (level) => forLevel(level).careers;
/** Skill names to suggest in skill inputs. */
export const skillSuggestionsForLevel = (level) => forLevel(level).skills;
/** Page ids for dashboard shortcuts, most useful first. */
export const quickActionsForLevel = (level) => forLevel(level).quickActions;
