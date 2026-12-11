/**
 * Which screens a student sees, matching the website's educationLevels.js.
 * Mentors only see the mentor workspace and the few tools the website allows them.
 * Clerk ADMIN users use the student portal here, same as getUserRole() on the website.
 */

export type EducationLevel = 'class8' | 'class9' | 'class10' | 'class11' | 'class12' | 'dae' | 'university';

export const LEVELS: { id: EducationLevel; label: string; labelUr: string; sub: string; streams: string[] }[] = [
  { id: 'class8', label: 'Class 8', labelUr: 'جماعت ہشتم', sub: 'Middle school', streams: ['Science (Biology)', 'Science (Computer Science)', 'Humanities / Arts', 'Technical'] },
  { id: 'class9', label: 'Class 9', labelUr: 'جماعت نہم', sub: 'Matric Part I / O-Levels', streams: ['Science (Biology)', 'Science (Computer Science)', 'Humanities / Arts', 'Technical', 'O-Levels'] },
  { id: 'class10', label: 'Class 10', labelUr: 'جماعت دہم', sub: 'Matric Part II / O-Levels', streams: ['Science (Biology)', 'Science (Computer Science)', 'Humanities / Arts', 'Technical', 'O-Levels'] },
  { id: 'class11', label: 'Class 11', labelUr: 'گیارہویں جماعت', sub: 'Inter Part I (1st year) / AS-Level', streams: ['FSc Pre-Medical', 'FSc Pre-Engineering', 'ICS', 'ICom', 'FA / Humanities', 'A-Levels'] },
  { id: 'class12', label: 'Class 12', labelUr: 'بارہویں جماعت', sub: 'Inter Part II (2nd year) / A-Level', streams: ['FSc Pre-Medical', 'FSc Pre-Engineering', 'ICS', 'ICom', 'FA / Humanities', 'A-Levels'] },
  { id: 'dae', label: 'DAE / Polytechnic', labelUr: 'ڈی اے ای / پولی ٹیکنک', sub: '3-year diploma of associate engineer', streams: ['Civil', 'Electrical', 'Mechanical', 'Computer / IT', 'Electronics'] },
  { id: 'university', label: 'University', labelUr: 'یونیورسٹی', sub: 'BS / undergraduate degree', streams: ['Computer Science', 'Software Engineering', 'Information Technology', 'Data Science / AI', 'Cyber Security', 'Electrical Engineering', 'Mechanical Engineering', 'Civil Engineering', 'Chemical Engineering', 'Computer Engineering', 'Engineering', 'Medical / Health', 'Dentistry (BDS)', 'Pharmacy (Pharm-D)', 'Nursing', 'Physiotherapy (DPT)', 'Medical Lab Technology', 'Biotechnology', 'Business', 'Accounting & Finance', 'Economics', 'Law (LLB)', 'Architecture', 'Psychology', 'Mass Communication / Media', 'English / Languages', 'Education (B.Ed)', 'Mathematics / Statistics', 'Physics / Chemistry', 'Agriculture', 'Fine Arts / Design', 'Arts / Social Sciences'] },
];

export const LEVEL_BY_ID = Object.fromEntries(LEVELS.map((level) => [level.id, level]));

const EXTRA_STREAMS: Record<string, string[]> = {
  class8: ['Science (Biology)', 'Science (Computer Science)', 'Humanities / Arts', 'Technical'],
  dae: ['Civil', 'Electrical', 'Mechanical', 'Computer / IT', 'Electronics'],
  university: ['Computer Science', 'Software Engineering', 'Information Technology', 'Data Science / AI', 'Cyber Security', 'Electrical Engineering', 'Mechanical Engineering', 'Civil Engineering', 'Chemical Engineering', 'Computer Engineering', 'Engineering', 'Medical / Health', 'Dentistry (BDS)', 'Pharmacy (Pharm-D)', 'Nursing', 'Physiotherapy (DPT)', 'Medical Lab Technology', 'Biotechnology', 'Business', 'Accounting & Finance', 'Economics', 'Law (LLB)', 'Architecture', 'Psychology', 'Mass Communication / Media', 'English / Languages', 'Education (B.Ed)', 'Mathematics / Statistics', 'Physics / Chemistry', 'Agriculture', 'Fine Arts / Design', 'Arts / Social Sciences'],
};

const STREAM_ALIASES: Record<string, string> = {
  'pre_medical': 'FSc Pre-Medical',
  'pre-medical': 'FSc Pre-Medical',
  'pre medical': 'FSc Pre-Medical',
  'pre_engineering': 'FSc Pre-Engineering',
  'pre-engineering': 'FSc Pre-Engineering',
  'ics (comp sci)': 'ICS',
  'ics (computer science)': 'ICS',
  'commerce': 'ICom',
  'icom (commerce)': 'ICom',
  'arts/fa': 'FA / Humanities',
  'arts': 'FA / Humanities',
  fa: 'FA / Humanities',
  'science_bio': 'Science (Biology)',
  'science (biology)': 'Science (Biology)',
  'science_cs': 'Science (Computer Science)',
  'science (computer)': 'Science (Computer Science)',
  'science (computer science)': 'Science (Computer Science)',
};

export function normalizeStream(value?: string | null) {
  if (!value) return '';
  const raw = String(value).trim();
  return STREAM_ALIASES[raw.toLowerCase()] || raw;
}

const PROVINCE_ALIASES: Record<string, string> = {
  punjab: 'Punjab',
  sindh: 'Sindh',
  kpk: 'KPK',
  kp: 'KPK',
  'khyber pakhtunkhwa': 'KPK',
  balochistan: 'Balochistan',
  islamabad: 'Islamabad',
  'ajk/gb': 'AJK/GB',
  ajk: 'AJK/GB',
  gb: 'AJK/GB',
};

export function normalizeProvince(value?: string | null) {
  if (!value) return '';
  const raw = String(value).trim();
  return PROVINCE_ALIASES[raw.toLowerCase()] || raw;
}

export function streamsForLevel(level?: string | null) {
  const listed = LEVEL_BY_ID[level || '']?.streams;
  if (listed?.length) return listed;
  return EXTRA_STREAMS[level || ''] || ['FSc Pre-Medical', 'FSc Pre-Engineering', 'ICS', 'ICom', 'FA / Humanities', 'A-Levels'];
}

const COMMON = [
  'home', 'entryTestPrep', 'progressTracker', 'pathway', 'quiz', 'calendarNotif', 'scholarships', 'courses',
  'chatbot', 'voiceAssistant', 'community', 'mentorship',
];

const BY_LEVEL: Record<EducationLevel, string[]> = {
  class8: ['grade8Matric'],
  class9: ['career', 'careerComparison', 'grade8Matric', 'degreeCareer', 'tevtaIt'],
  class10: ['career', 'careerComparison', 'grade8Matric', 'fscMapper', 'degreeCareer', 'tevtaIt'],
  class11: ['career', 'careerComparison', 'roadmap', 'fscMapper', 'degreeCareer', 'universities', 'meritCalculator', 'transnational', 'analytics'],
  class12: ['career', 'careerComparison', 'roadmap', 'fscMapper', 'degreeCareer', 'universities', 'meritCalculator', 'mockInterview', 'transnational', 'analytics'],
  dae: ['career', 'careerComparison', 'roadmap', 'skillGap', 'universities', 'meritCalculator', 'jobs', 'tevtaIt', 'cvMatch', 'resume', 'mockInterview', 'analytics'],
  university: ['career', 'careerComparison', 'roadmap', 'degreeCareer', 'skillGap', 'nsct', 'indusTech', 'jobs', 'cvMatch', 'resume', 'mockInterview', 'universities', 'transnational', 'analytics'],
};

export const LEVEL_PRIMARY_TAB: Record<EducationLevel, string> = {
  class8: 'quiz',
  class9: 'quiz',
  class10: 'fscMapper',
  class11: 'universities',
  class12: 'entryTestPrep',
  dae: 'jobs',
  university: 'jobs',
};

const ALWAYS = new Set(['onboarding', 'settings', 'helpCenter', 'about', 'privacy', 'terms', 'contact', 'pricing', 'profile', 'services', 'home', 'roleSelect']);

export function pagesForLevel(level?: string | null) {
  if (!level || !(level in BY_LEVEL)) return null;
  return new Set([...COMMON, ...BY_LEVEL[level as EducationLevel], ...ALWAYS]);
}

export function isPageAllowedForLevel(pageId: string, level?: string | null) {
  if (ALWAYS.has(pageId)) return true;
  const pages = pagesForLevel(level);
  return !pages || pages.has(pageId);
}

export const MENTOR_PAGES = new Set([
  'workspace', 'mentorPortal', 'calendarNotif', 'community', 'chatbot', 'settings', 'helpCenter', 'services',
  'about', 'privacy', 'terms', 'contact',
]);

export function getAppRole(role?: string | null) {
  return String(role || 'STUDENT').trim().toUpperCase() === 'MENTOR' ? 'MENTOR' : 'STUDENT';
}

export function isPageAllowed(pageId: string, role: string, level?: string | null) {
  if (getAppRole(role) === 'MENTOR') return MENTOR_PAGES.has(pageId);
  return isPageAllowedForLevel(pageId, level);
}
