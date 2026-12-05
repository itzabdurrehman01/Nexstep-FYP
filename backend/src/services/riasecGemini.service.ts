/**
 * Gemini-backed Holland RIASEC question packs.
 * Generates different interest statements for each Pakistani education class
 * and preferred stream/interest, with a static fallback when AI is offline.
 */
import { personalRiasecQuestions } from '../data/quizPersonalize.js';

export type EducationLevel = 'class8' | 'class9' | 'class10' | 'class11' | 'class12' | 'dae' | 'university';
export type RiasecLetter = 'R' | 'I' | 'A' | 'S' | 'E' | 'C';
export interface RiasecQuestion {
  id: number | string;
  category: RiasecLetter;
  textEn: string;
  textUr: string;
}

const EDUCATION_LEVELS: EducationLevel[] = ['class8', 'class9', 'class10', 'class11', 'class12', 'dae', 'university'];
const LEVEL_STREAMS: Record<EducationLevel, string[]> = {
  class8: ['Science (Biology)', 'Science (Computer Science)', 'Humanities / Arts', 'Technical'],
  class9: ['Science (Biology)', 'Science (Computer Science)', 'Humanities / Arts', 'Technical', 'O-Levels'],
  class10: ['Science (Biology)', 'Science (Computer Science)', 'Humanities / Arts', 'Technical', 'O-Levels'],
  class11: ['FSc Pre-Medical', 'FSc Pre-Engineering', 'ICS', 'ICom', 'FA / Humanities', 'A-Levels'],
  class12: ['FSc Pre-Medical', 'FSc Pre-Engineering', 'ICS', 'ICom', 'FA / Humanities', 'A-Levels'],
  dae: ['Civil', 'Electrical', 'Mechanical', 'Computer / IT', 'Electronics'],
  university: ['Computer Science', 'Software Engineering', 'Information Technology', 'Data Science / AI', 'Cyber Security', 'Electrical Engineering', 'Mechanical Engineering', 'Civil Engineering', 'Chemical Engineering', 'Computer Engineering', 'Engineering', 'Medical / Health', 'Dentistry (BDS)', 'Pharmacy (Pharm-D)', 'Nursing', 'Physiotherapy (DPT)', 'Medical Lab Technology', 'Biotechnology', 'Business', 'Accounting & Finance', 'Economics', 'Law (LLB)', 'Architecture', 'Psychology', 'Mass Communication / Media', 'English / Languages', 'Education (B.Ed)', 'Mathematics / Statistics', 'Physics / Chemistry', 'Agriculture', 'Fine Arts / Design', 'Arts / Social Sciences'],
};

export interface RiasecPackOptions {
  userId?: string | null;
  attempt?: number;
  level?: string | null;
  stream?: string | null;
  /** Free-text interest focus, e.g. "medicine", "coding", or a RIASEC letter. */
  interest?: string | null;
  countPerType?: number;
}

export interface RiasecPackResult {
  questions: RiasecQuestion[];
  source: 'gemini' | 'static';
  level: EducationLevel | null;
  stream: string | null;
  interest: string | null;
  attempt: number;
  seed: string;
}

export interface RiasecScoreResult {
  riasecPct: Record<RiasecLetter, number>;
  code: string;
  counts: Record<RiasecLetter, number>;
  totals: Record<RiasecLetter, number>;
}

const RIASEC: RiasecLetter[] = ['R', 'I', 'A', 'S', 'E', 'C'];
const RIASEC_LABEL: Record<RiasecLetter, string> = {
  R: 'Realistic (hands-on, tools, machines, outdoors)',
  I: 'Investigative (science, research, analysis, problem-solving)',
  A: 'Artistic (creative, design, writing, performance)',
  S: 'Social (helping, teaching, counselling, community)',
  E: 'Enterprising (leadership, business, selling, persuasion)',
  C: 'Conventional (organisation, data, finance, routines)',
};

const LEVEL_CONTEXT: Record<EducationLevel, string> = {
  class8: 'Class 8 (middle school in Pakistan). Use simple school/home/play language; avoid university jargon.',
  class9: 'Class 9 / Matric Part I. Reference school subjects, science practicals, and early career curiosity.',
  class10: 'Class 10 / Matric Part II. Reference board exams, choosing Science vs Arts, and post-Matric options.',
  class11: 'Class 11 / Intermediate Part I (FSc/ICS/ICom/FA). Reference first-year college subjects and entry-test prep.',
  class12: 'Class 12 / Intermediate Part II. Reference university admission, MDCAT/ECAT/NET, and degree choices.',
  dae: 'DAE / Polytechnic diploma student. Reference workshops, trades, industrial skills, and lateral entry to engineering.',
  university: 'Undergraduate / BS student in Pakistan. Reference majors, internships, freelancing, and job market skills.',
};

type GenerateFn = (prompt: string) => Promise<string>;

const packCache = new Map<string, { expires: number; pack: RiasecPackResult }>();
const CACHE_TTL_MS = 30 * 60 * 1000;
const MAX_CACHE = 200;
// Model discovery on a cold server can stall for minutes; never block the quiz that long.
const GEMINI_TIMEOUT_MS = Math.max(5000, Number(process.env.RIASEC_GEMINI_TIMEOUT_MS) || 45000);

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`Gemini timed out after ${ms}ms.`)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

function clean(value: unknown, max = 120): string {
  return String(value ?? '').trim().replace(/\s+/g, ' ').slice(0, max);
}

export function normalizeLevel(value: unknown): EducationLevel | null {
  const raw = clean(value, 40).toLowerCase().replace(/\s+/g, '');
  if ((EDUCATION_LEVELS as string[]).includes(raw)) return raw as EducationLevel;
  const aliases: Record<string, EducationLevel> = {
    '8': 'class8', grade8: 'class8', middle: 'class8',
    '9': 'class9', grade9: 'class9', matric1: 'class9',
    '10': 'class10', grade10: 'class10', matric2: 'class10', matric: 'class10',
    '11': 'class11', grade11: 'class11', firstyear: 'class11', inter1: 'class11',
    '12': 'class12', grade12: 'class12', secondyear: 'class12', inter2: 'class12', fsc: 'class12',
    polytechnic: 'dae', diploma: 'dae',
    uni: 'university', undergrad: 'university', bs: 'university',
  };
  return aliases[raw] || null;
}

export function normalizeStream(level: EducationLevel | null, value: unknown): string | null {
  const raw = clean(value, 80);
  if (!raw) return null;
  if (!level) return raw;
  const allowed = LEVEL_STREAMS[level] || [];
  const hit = allowed.find((s) => s.toLowerCase() === raw.toLowerCase());
  if (hit) return hit;
  const partial = allowed.find((s) => s.toLowerCase().includes(raw.toLowerCase()) || raw.toLowerCase().includes(s.toLowerCase()));
  return partial || raw;
}

function normalizeInterest(value: unknown): string | null {
  const raw = clean(value, 80);
  if (!raw) return null;
  const letter = raw.toUpperCase();
  if ((RIASEC as string[]).includes(letter) && raw.length === 1) return letter;
  return raw;
}

function cacheKey(opts: Required<Pick<RiasecPackOptions, 'attempt'>> & {
  userId: string;
  level: string;
  stream: string;
  interest: string;
  countPerType: number;
}) {
  return [opts.userId, opts.level, opts.stream, opts.interest, opts.attempt, opts.countPerType].join('|');
}

function putCache(key: string, pack: RiasecPackResult) {
  if (packCache.size >= MAX_CACHE) {
    const first = packCache.keys().next().value;
    if (first) packCache.delete(first);
  }
  packCache.set(key, { expires: Date.now() + CACHE_TTL_MS, pack });
}

function getCache(key: string): RiasecPackResult | null {
  const hit = packCache.get(key);
  if (!hit) return null;
  if (Date.now() > hit.expires) {
    packCache.delete(key);
    return null;
  }
  return hit.pack;
}

function staticPack(opts: RiasecPackOptions): RiasecPackResult {
  const attempt = Math.max(0, Number(opts.attempt) || 0);
  const level = normalizeLevel(opts.level);
  const stream = normalizeStream(level, opts.stream);
  const interest = normalizeInterest(opts.interest);
  const countPerType = Math.min(8, Math.max(3, Number(opts.countPerType) || 5));
  const base = personalRiasecQuestions(opts.userId, attempt) as RiasecQuestion[];
  // Keep balanced RIASEC coverage even when countPerType differs from the default 5.
  const byType: Record<string, RiasecQuestion[]> = { R: [], I: [], A: [], S: [], E: [], C: [] };
  for (const q of base) {
    if (byType[q.category]) byType[q.category].push(q);
  }
  const questions = RIASEC.flatMap((letter) => byType[letter].slice(0, countPerType));
  return {
    questions,
    source: 'static',
    level,
    stream,
    interest,
    attempt,
    seed: `${opts.userId || 'guest'}:${level || 'any'}:${stream || 'any'}:${interest || 'any'}:${attempt}`,
  };
}

function extractJson(raw: string): any {
  const text = String(raw || '').trim();
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const body = (fenced?.[1] || text).trim();
  try {
    return JSON.parse(body);
  } catch {
    const start = body.indexOf('{');
    const end = body.lastIndexOf('}');
    if (start >= 0 && end > start) return JSON.parse(body.slice(start, end + 1));
    const a0 = body.indexOf('[');
    const a1 = body.lastIndexOf(']');
    if (a0 >= 0 && a1 > a0) return JSON.parse(body.slice(a0, a1 + 1));
    throw new Error('Gemini did not return valid JSON for RIASEC questions.');
  }
}

function coerceQuestions(payload: any, countPerType: number): RiasecQuestion[] {
  const list = Array.isArray(payload)
    ? payload
    : Array.isArray(payload?.questions)
      ? payload.questions
      : [];
  const byType: Record<RiasecLetter, RiasecQuestion[]> = { R: [], I: [], A: [], S: [], E: [], C: [] };
  let autoId = 1000;
  for (const item of list) {
    const category = String(item?.category || item?.type || '').toUpperCase().slice(0, 1) as RiasecLetter;
    if (!RIASEC.includes(category)) continue;
    const textEn = clean(item?.textEn || item?.en || item?.text || item?.question, 280);
    const textUr = clean(item?.textUr || item?.ur || textEn, 280);
    if (!textEn) continue;
    if (byType[category].length >= countPerType) continue;
    byType[category].push({
      id: item?.id != null ? item.id : autoId++,
      category,
      textEn,
      textUr: textUr || textEn,
    });
  }
  const questions = RIASEC.flatMap((letter) => byType[letter]);
  if (questions.length < RIASEC.length * Math.min(3, countPerType)) {
    throw new Error(`Gemini returned too few valid RIASEC items (${questions.length}).`);
  }
  return questions;
}

function buildPrompt(opts: {
  level: EducationLevel | null;
  stream: string | null;
  interest: string | null;
  attempt: number;
  countPerType: number;
}): string {
  const levelLine = opts.level
    ? LEVEL_CONTEXT[opts.level]
    : 'General Pakistani student (class unknown). Keep language accessible for ages 13–22.';
  const streamLine = opts.stream
    ? `Preferred stream / group: ${opts.stream}. Weave everyday situations from this track into examples, without making every item about that stream only.`
    : `Allowed streams for reference: ${EDUCATION_LEVELS.map((l) => `${l}: ${(LEVEL_STREAMS[l] || []).join(', ')}`).join(' | ')}`;
  const interestLine = opts.interest
    ? ((RIASEC as string[]).includes(opts.interest)
      ? `Student is exploring stronger ${opts.interest} (${RIASEC_LABEL[opts.interest as RiasecLetter]}) curiosity — still generate a balanced pack across all six types.`
      : `Student interest focus: ${opts.interest}. Use related Pakistan-relevant scenarios while keeping all six RIASEC types covered.`)
    : 'No specific interest focus — keep a balanced pack.';

  return `You are NexStep's Holland RIASEC interest-assessment author for Pakistani students.

Create exactly ${opts.countPerType} unique Likert-style interest statements for EACH of the six RIASEC types (${RIASEC.join(', ')}), total ${opts.countPerType * 6} items.

Audience context:
- Education class: ${levelLine}
- ${streamLine}
- ${interestLine}
- Retake variation seed: ${opts.attempt}

Rules:
1. Each statement is a first-person preference ("I enjoy…", "I like…") suitable for Strongly Disagree → Strongly Agree.
2. Keep English clear and age-appropriate; Urdu must be natural Pakistani Urdu (not Devanagari or transliteration).
3. Use Pakistan-relevant examples (school, Matric/FSc, MDCAT/ECAT, DAE workshops, freelancing, Rozee.pk-style jobs) matched to the class.
4. Do NOT mention RIASEC, Holland, NexStep, or the category letter inside the statement text.
5. No medical/legal advice, no politics, no religion debates, no personal data requests.
6. Make this pack feel different from a generic bank — vary scenarios for retake ${opts.attempt}.

Return ONLY valid JSON (no markdown) in this shape:
{
  "questions": [
    { "id": 1, "category": "R", "textEn": "...", "textUr": "..." }
  ]
}

Categories must be one of ${RIASEC.join(', ')}. Include exactly ${opts.countPerType} items per category.`;
}

/** Score Likert answers (1–5) into six RIASEC percentages and a 3-letter code. */
export function scoreRiasecAnswers(
  answers: Record<string, number>,
  questions: RiasecQuestion[],
): RiasecScoreResult {
  const totals: Record<RiasecLetter, number> = { R: 0, I: 0, A: 0, S: 0, E: 0, C: 0 };
  const counts: Record<RiasecLetter, number> = { R: 0, I: 0, A: 0, S: 0, E: 0, C: 0 };
  for (const q of questions) {
    const raw = answers[String(q.id)] ?? answers[q.id as any];
    const v = Number(raw);
    if (!RIASEC.includes(q.category) || !Number.isFinite(v) || v < 1 || v > 5) continue;
    totals[q.category] += v;
    counts[q.category] += 1;
  }
  const riasecPct = Object.fromEntries(
    RIASEC.map((k) => [k, counts[k] ? Math.round((totals[k] / (counts[k] * 5)) * 100) : 0]),
  ) as Record<RiasecLetter, number>;
  const code = [...RIASEC].sort((a, b) => riasecPct[b] - riasecPct[a]).slice(0, 3).join('');
  return { riasecPct, code, counts, totals };
}

/**
 * Build a RIASEC pack. Tries Gemini first when `generate` + `aiEnabled` are provided;
 * always falls back to the static personalized bank.
 */
export async function buildRiasecPack(
  opts: RiasecPackOptions,
  deps?: { generate?: GenerateFn; aiEnabled?: () => boolean; preferAi?: boolean },
): Promise<RiasecPackResult> {
  const attempt = Math.max(0, Number(opts.attempt) || 0);
  const level = normalizeLevel(opts.level);
  const stream = normalizeStream(level, opts.stream);
  const interest = normalizeInterest(opts.interest);
  const countPerType = Math.min(8, Math.max(3, Number(opts.countPerType) || 5));
  const userId = String(opts.userId || 'guest');
  const key = cacheKey({
    userId,
    level: level || 'any',
    stream: stream || 'any',
    interest: interest || 'any',
    attempt,
    countPerType,
  });

  const cached = getCache(key);
  if (cached) return cached;

  const preferAi = deps?.preferAi !== false;
  const canAi = preferAi && typeof deps?.generate === 'function' && (deps.aiEnabled?.() ?? true);

  if (canAi) {
    try {
      const prompt = buildPrompt({ level, stream, interest, attempt, countPerType });
      const raw = await withTimeout(deps!.generate!(prompt), GEMINI_TIMEOUT_MS);
      const questions = coerceQuestions(extractJson(raw), countPerType);
      const pack: RiasecPackResult = {
        questions,
        source: 'gemini',
        level,
        stream,
        interest,
        attempt,
        seed: key,
      };
      putCache(key, pack);
      return pack;
    } catch (err: any) {
      console.warn('[riasecGemini] Falling back to static pack:', err?.message?.slice(0, 180));
    }
  }

  const pack = staticPack({ ...opts, attempt, level, stream, interest, countPerType });
  // Don't pin a failed-AI fallback for 30 min; let the next request retry Gemini.
  if (!canAi) putCache(key, pack);
  return pack;
}

export function clearRiasecPackCache() {
  packCache.clear();
}
