import { normalizeStream } from '../config/educationLevels.js';

/** Keywords used to show universities / scholarships that match a student's stream. */
const STREAM_KEYWORDS = {
  'Science (Biology)': ['biology', 'medical', 'science', 'pre-medical', 'mbbs', 'health'],
  'Science (Computer Science)': ['computer', 'software', 'it', 'ics', 'cs', 'programming'],
  'Humanities / Arts': ['arts', 'humanities', 'fa', 'law', 'media', 'social'],
  Technical: ['technical', 'dae', 'polytechnic', 'vocational', 'engineering'],
  'O-Levels': ['o-level', 'cambridge', 'gcse'],
  'FSc Pre-Medical': ['medical', 'mbbs', 'bds', 'pharmacy', 'nursing', 'biology', 'health', 'pre-medical', 'doctor'],
  'FSc Pre-Engineering': ['engineering', 'civil', 'mechanical', 'electrical', 'pre-engineering', 'physics'],
  ICS: ['computer', 'software', 'it', 'ics', 'cs', 'data', 'ai'],
  'ICS (Comp Sci)': ['computer', 'software', 'it', 'ics', 'cs', 'data', 'ai'],
  ICom: ['commerce', 'bba', 'accounting', 'business', 'icom', 'finance'],
  'ICOM (Commerce)': ['commerce', 'bba', 'accounting', 'business', 'icom', 'finance'],
  'FA / Humanities': ['arts', 'humanities', 'law', 'media', 'fa', 'social'],
  'Arts/FA': ['arts', 'humanities', 'law', 'media', 'fa'],
  'A-Levels': ['a-level', 'cambridge', 'as-level'],
  'DAE (Diploma)': ['dae', 'diploma', 'polytechnic', 'technical'],
  'Computer Science': ['computer', 'software', 'it', 'cs', 'ai'],
  Engineering: ['engineering', 'civil', 'mechanical', 'electrical'],
  'Medical / Health': ['medical', 'mbbs', 'health', 'pharmacy', 'nursing'],
  Business: ['business', 'bba', 'commerce', 'management', 'finance'],
  'Arts / Social Sciences': ['arts', 'social', 'media', 'law'],
  'Software Engineering': ['software', 'computer', 'programming', 'developer', 'it'],
  'Information Technology': ['it', 'information technology', 'computer', 'network', 'software'],
  'Data Science / AI': ['data', 'ai', 'machine learning', 'statistics', 'computer'],
  'Cyber Security': ['cyber', 'security', 'network', 'computer', 'it'],
  'Electrical Engineering': ['electrical', 'electronics', 'power', 'engineering'],
  'Mechanical Engineering': ['mechanical', 'automotive', 'manufacturing', 'engineering'],
  'Civil Engineering': ['civil', 'construction', 'structural', 'engineering'],
  'Chemical Engineering': ['chemical', 'process', 'engineering'],
  'Computer Engineering': ['computer', 'hardware', 'embedded', 'engineering'],
  'Dentistry (BDS)': ['dental', 'bds', 'dentist', 'medical', 'health'],
  'Pharmacy (Pharm-D)': ['pharmacy', 'pharm', 'medicine', 'health'],
  Nursing: ['nursing', 'nurse', 'health', 'medical'],
  'Physiotherapy (DPT)': ['physiotherapy', 'dpt', 'rehabilitation', 'health'],
  'Medical Lab Technology': ['laboratory', 'lab', 'mlt', 'pathology', 'health'],
  Biotechnology: ['biotech', 'biology', 'genetics', 'research'],
  'Accounting & Finance': ['accounting', 'finance', 'audit', 'ca', 'acca', 'business'],
  Economics: ['economics', 'economist', 'finance', 'policy'],
  'Law (LLB)': ['law', 'llb', 'legal', 'lawyer'],
  Architecture: ['architecture', 'architect', 'design', 'urban'],
  Psychology: ['psychology', 'counselling', 'mental health', 'social'],
  'Mass Communication / Media': ['media', 'journalism', 'communication', 'marketing'],
  'English / Languages': ['english', 'language', 'literature', 'teaching', 'writing'],
  'Education (B.Ed)': ['education', 'teaching', 'teacher', 'b.ed'],
  'Mathematics / Statistics': ['mathematics', 'statistics', 'data', 'actuarial'],
  'Physics / Chemistry': ['physics', 'chemistry', 'research', 'science'],
  Agriculture: ['agriculture', 'agri', 'food', 'farming'],
  'Fine Arts / Design': ['design', 'arts', 'graphic', 'creative'],
};

export function streamKeywords(stream) {
  if (!stream) return [];
  const canon = normalizeStream(stream) || stream;
  if (STREAM_KEYWORDS[canon]) return STREAM_KEYWORDS[canon];
  if (STREAM_KEYWORDS[stream]) return STREAM_KEYWORDS[stream];
  return String(canon).toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2);
}

export function matchesStream(text, stream) {
  const keys = streamKeywords(stream);
  if (!keys.length) return true;
  const hay = String(text || '').toLowerCase();
  return keys.some((k) => hay.includes(k));
}

export function profileStream(profile) {
  return normalizeStream(profile?.education?.stream || profile?.preferredStream || profile?.stream || '');
}

const MEDICAL_PROGRAMME = /mbbs|bds|pharm|dpt|doctor of physical|nursing|medical|dental|physiotherapy/i;
const ENGINEERING_PROGRAMME = /engineering/i;
const MEDICAL_STREAMS = ['FSc Pre-Medical', 'A-Levels', 'Science (Biology)', 'Medical / Health', 'Dentistry (BDS)', 'Pharmacy (Pharm-D)', 'Nursing', 'Physiotherapy (DPT)', 'Medical Lab Technology'];
const ENGINEERING_STREAMS = ['FSc Pre-Engineering', 'ICS', 'A-Levels', 'Science (Computer Science)', 'Engineering', 'Computer Science',
  'Civil', 'Electrical', 'Mechanical', 'Computer / IT', 'Electronics', 'Software Engineering', 'Electrical Engineering', 'Mechanical Engineering',
  'Civil Engineering', 'Chemical Engineering', 'Computer Engineering'];

/** Can a student from this group apply to this programme? (Unknown group → yes.) Same rule on mobile. */
export function programmeEligible(programme, stream) {
  const canon = normalizeStream(stream);
  if (!canon) return true;
  if (MEDICAL_PROGRAMME.test(programme)) return MEDICAL_STREAMS.includes(canon);
  if (ENGINEERING_PROGRAMME.test(programme)) return ENGINEERING_STREAMS.includes(canon);
  return true;
}

/**
 * Every programme, those this group can apply to directly first, best matches first. Nothing is hidden:
 * a group is a route, not a wall (an Arts student can reach Software Engineering with a bridge).
 */
export function programmesForStream(programmes, stream, nameOf = (p) => p) {
  const rank = (p) => (programmeEligible(nameOf(p), stream) ? 2 : 0) + (matchesStream(nameOf(p), stream) ? 1 : 0);
  return [...programmes].sort((a, b) => rank(b) - rank(a));
}

/** Short note for a programme the group cannot enter directly ('' when it can). */
export function programmeRouteNote(programme, stream) {
  if (programmeEligible(programme, stream)) return '';
  return MEDICAL_PROGRAMME.test(programme) ? 'needs Pre-Medical subjects — long route' : 'needs Maths/Physics — bridge route';
}
