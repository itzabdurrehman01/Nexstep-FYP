/**
 * CV reading and matching — /api/cv
 *
 * Ported from our ADBMS project "AI Resume Screening and Recruitment"
 * (github.com/itzabdurrehman01/AI-Resume-Screening-and-Recruitment-ADBMS-Project, ai-service/main.py):
 *   • text from PDF / DOCX / TXT
 *   • skills found by keyword matching, education and experience found by patterns
 *   • ranking formula: Skill 50% + Experience 30% + Education 20%
 * NexStep then uses the CV's keywords to show related jobs, careers and courses from its own database.
 * The CV file is read in memory and never stored.
 */
import { Router, Request, Response, NextFunction } from 'express';
import { cosine, embed } from '../ml/semanticModel.js';
import { requireAuth } from './auth.middleware.js';
import { query } from './db.js';
import { levelClause, requestLevel } from './education.routes.js';
import { officialCourseUrl, officialJobUrl } from '../data/officialLinks.js';
import { catalogDegrees } from '../services/catalog.service.js';

export const MAX_CV_BYTES = 1_400_000; // base64 of this fits in the 2 MB JSON limit

/** Base keyword list (from the ADBMS project, widened for Pakistani IT, business and engineering CVs). */
const BASE_SKILLS = [
  'python', 'javascript', 'java', 'react', 'node.js', 'express', 'postgresql', 'sql', 'mysql', 'mongodb',
  'machine learning', 'deep learning', 'nlp', 'docker', 'kubernetes', 'aws', 'azure', 'git', 'html', 'css',
  'typescript', 'angular', 'vue', 'flask', 'django', 'fastapi', 'scikit-learn', 'tensorflow', 'pytorch',
  'excel', 'tableau', 'power bi', 'c++', 'c#', '.net', 'php', 'laravel', 'kotlin', 'swift', 'flutter',
  'react native', 'android', 'linux', 'networking', 'cyber security', 'data analysis', 'data science',
  'statistics', 'figma', 'ui/ux', 'graphic design', 'seo', 'digital marketing', 'content writing',
  'communication', 'teamwork', 'leadership', 'project management', 'agile', 'scrum', 'testing',
  'autocad', 'solidworks', 'matlab', 'accounting', 'quickbooks', 'sales', 'customer service', 'english',
];

const ALIASES: Record<string, string> = { nodejs: 'node.js', 'node js': 'node.js', reactjs: 'react', 'react.js': 'react', postgres: 'postgresql', 'ms excel': 'excel', 'microsoft excel': 'excel', ml: 'machine learning', ai: 'artificial intelligence' };

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const toList = (v: unknown): string[] => {
  if (Array.isArray(v)) return v.map((x) => String(x ?? '').trim()).filter(Boolean);
  if (typeof v === 'string') { try { return toList(JSON.parse(v)); } catch { return v.split(',').map((x) => x.trim()).filter(Boolean); } }
  return [];
};
const DISPLAY: Record<string, string> = {
  'node.js': 'Node.js', '.net': '.NET', 'c++': 'C++', 'c#': 'C#', 'ui/ux': 'UI/UX', javascript: 'JavaScript', typescript: 'TypeScript',
  postgresql: 'PostgreSQL', mysql: 'MySQL', mongodb: 'MongoDB', 'power bi': 'Power BI', fastapi: 'FastAPI', autocad: 'AutoCAD',
  quickbooks: 'QuickBooks', matlab: 'MATLAB', solidworks: 'SolidWorks', 'scikit-learn': 'scikit-learn', pytorch: 'PyTorch',
  tensorflow: 'TensorFlow', github: 'GitHub', wordpress: 'WordPress', 'react native': 'React Native',
};
const ACRONYMS = new Set(['sql', 'css', 'html', 'aws', 'nlp', 'seo', 'php', 'api', 'gcp', 'ai', 'ml', 'ui', 'ux', 'erp', 'crm', 'cad']);
/** Display name for a skill: keeps the data's own capitals, otherwise a clean title case. */
const pretty = (s: string) => {
  const k = norm(s);
  if (DISPLAY[k]) return DISPLAY[k];
  if (/[A-Z]/.test(s)) return s.trim();
  return k.split(' ').map((w) => (ACRONYMS.has(w) ? w.toUpperCase() : w.charAt(0).toUpperCase() + w.slice(1))).join(' ');
};

/** True when the keyword appears as a whole word (so "java" does not match "javascript"). */
export function hasKeyword(textLower: string, keyword: string): boolean {
  const k = norm(keyword);
  if (k.length < 2 && !/[+#]/.test(k)) return false;
  return new RegExp(`(?<![a-z0-9+#])${escape(k)}(?![a-z0-9+#])`, 'i').test(textLower);
}

// ── Text from the file ───────────────────────────────────────────────────────
export async function extractText(fileName: string, buf: Buffer): Promise<string> {
  try {
    return await readFileText(fileName, buf);
  } catch (err: any) {
    if (err?.status) throw err;
    throw Object.assign(new Error('This file could not be opened. It may be damaged or password-protected. Try saving it again as PDF, or paste the text.'), { status: 400 });
  }
}

async function readFileText(fileName: string, buf: Buffer): Promise<string> {
  const ext = (fileName.split('.').pop() || '').toLowerCase();
  if (ext === 'pdf' || buf.subarray(0, 5).toString() === '%PDF-') {
    const { extractText: pdfText, getDocumentProxy } = await import('unpdf');
    const pdf = await getDocumentProxy(new Uint8Array(buf));
    const { text } = await pdfText(pdf, { mergePages: true });
    return String(text || '');
  }
  if (ext === 'docx') {
    const mammoth = await import('mammoth');
    const { value } = await (mammoth as any).default.extractRawText({ buffer: buf });
    return String(value || '');
  }
  if (ext === 'txt' || ext === 'md') return buf.toString('utf8');
  throw Object.assign(new Error('Please upload a PDF, Word (.docx) or text (.txt) file.'), { status: 400 });
}

// ── Parsing (same idea as parse_resume_text in the ADBMS project) ───────────
export function extractSkills(text: string, vocabulary: string[]): string[] {
  const lower = text.toLowerCase();
  const found = new Map<string, string>();
  for (const [alias, real] of Object.entries(ALIASES)) if (hasKeyword(lower, alias)) found.set(norm(real), real);
  for (const skill of vocabulary) {
    const k = norm(skill);
    if (!found.has(k) && hasKeyword(lower, k)) found.set(k, skill);
  }
  // General skills implied by specific ones (a CV listing Python shows programming).
  for (const [general, specifics] of IMPLIED) {
    if (!found.has(norm(general)) && specifics.some((s) => found.has(s))) found.set(norm(general), general);
  }
  return [...found.values()].map(pretty).sort((a, b) => a.localeCompare(b));
}

const IMPLIED: [string, string[]][] = [
  ['Programming', ['python', 'java', 'javascript', 'typescript', 'c++', 'c#', 'php', 'kotlin', 'swift', 'go', 'ruby', 'dart']],
  ['Web Development', ['html', 'css', 'react', 'angular', 'vue', 'node.js', 'django', 'laravel', 'express']],
  ['Databases', ['sql', 'postgresql', 'mysql', 'mongodb', 'oracle']],
  ['Mobile App Development', ['flutter', 'react native', 'android', 'kotlin', 'swift']],
];

const DEGREE = /\b(B\.?S\.?c?|B\.?A|B\.?E|B\.?Tech|BBA|BCS|M\.?S\.?c?|M\.?A|M\.?Phil|MBA|MCS|M\.?Tech|Ph\.?D|Bachelor'?s?|Master'?s?|F\.?Sc|I\.?C\.?S|I\.?Com|F\.?A|Intermediate|Matric(?:ulation)?|DAE|O[- ]Levels?|A[- ]Levels?)\b/i;
const INSTITUTE = /\b((?:[A-Z][\w&.'-]*\s+)*(?:University|Institute|College|School)(?:\s+of(?:\s+the)?(?:\s+[A-Z][\w&.'-]*)+)?)/;
const ROLE = /\b(developer|engineer|analyst|manager|consultant|intern|designer|teacher|officer|assistant|executive|accountant|lead)\b/i;

export function extractEducation(text: string) {
  const out: { degree: string | null; institution: string | null; year: number | null; line: string }[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.length > 200) continue;
    const d = DEGREE.exec(line); const inst = INSTITUTE.exec(line);
    if (!d && !inst) continue;
    const y = /\b(19[6-9]\d|20[0-4]\d)\b/.exec(line);
    out.push({ degree: d ? d[1] : null, institution: inst ? inst[1] : null, year: y ? Number(y[1]) : null, line: line.slice(0, 140) });
    if (out.length >= 5) break;
  }
  return out;
}

export function extractExperience(text: string) {
  const m = /(\d{1,2})\+?\s*(?:years?|yrs?)\s*(?:of\s*)?(?:experience|exp)/i.exec(text);
  let years = m ? Number(m[1]) : 0;
  if (!years) {
    // Add up date ranges such as "2021 - 2023" or "Jan 2022 – Present", only on job lines
    // (not education lines), merging overlapping jobs so time is not counted twice.
    const now = new Date().getFullYear();
    const spans: [number, number][] = [];
    for (const raw of text.split(/\r?\n/)) {
      if (!ROLE.test(raw) || DEGREE.test(raw)) continue;
      for (const r of raw.matchAll(/\b(20[0-4]\d|19[89]\d)\s*(?:-|–|—|to)\s*(?:[A-Za-z]{3,9}\s+)?(20[0-4]\d|19[89]\d|present|current|now)\b/gi)) {
        const a = Number(r[1]); const b = /\d/.test(r[2]) ? Number(r[2]) : now;
        if (b >= a && b - a <= 15) spans.push([a, b]);
      }
    }
    spans.sort((x, y) => x[0] - y[0]);
    let total = 0; let cur: [number, number] | null = null;
    for (const sp of spans) {
      if (cur && sp[0] <= cur[1]) cur[1] = Math.max(cur[1], sp[1]);
      else { if (cur) total += cur[1] - cur[0]; cur = [sp[0], sp[1]]; }
    }
    if (cur) total += cur[1] - cur[0];
    years = Math.min(total, 40);
  }
  const roles: string[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (line && line.length < 120 && ROLE.test(line) && !DEGREE.test(line)) {
      roles.push(line.slice(0, 100));
      if (roles.length >= 5) break;
    }
  }
  return { years, roles };
}

/** Minimum years a job asks for, read from its experience level. */
export function jobMinYears(level: string | null | undefined): number {
  const s = String(level || '').toLowerCase();
  const n = /(\d{1,2})/.exec(s);
  if (n) return Number(n[1]);
  if (/senior|lead|principal/.test(s)) return 5;
  if (/mid|intermediate|associate/.test(s)) return 2;
  return 0;
}

/** The ADBMS project's rank_candidate formula: Skill 50% + Experience 30% + Education 20%. */
/** Soft skills: shown, but not enough on their own to call a career a match. */
export const SOFT = new Set(['communication', 'teamwork', 'leadership', 'discipline', 'physical fitness', 'english', 'urdu', 'problem solving', 'time management', 'critical thinking', 'creativity', 'empathy', 'patience', 'hard work']);

/** The CV covers a skill when it has it, or has every part of a combined one ("HTML & CSS", "C/C++"). */
export function covers(have: Set<string>, skill: string): boolean {
  const k = norm(skill);
  if (have.has(k)) return true;
  const inner = /\(([^)]+)\)/.exec(k); // "Databases (SQL)" is covered by SQL
  if (inner && have.has(norm(inner[1]))) return true;
  const parts = k.split(/\s*(?:&|\/|,|\band\b)\s*/).filter(Boolean);
  return parts.length > 1 && parts.every((p) => have.has(p));
}

/** Unique skills, keeping the first spelling found in the data. */
const uniq = (list: string[]) => [...new Map(list.map((s) => [norm(s), s.trim()])).values()];

export function rank(required: string[], cvSkills: string[], minYears: number, cvYears: number, eduCount: number) {
  const have = new Set(cvSkills.map(norm));
  const req = uniq(required);
  const matched = req.filter((s) => covers(have, s));
  const skill = req.length ? (matched.length / req.length) * 100 : 50;
  const exp = minYears > 0 ? Math.min(100, (cvYears / minYears) * 100) : cvYears > 0 ? 80 : 50;
  const edu = Math.min(100, eduCount * 33.33);
  return {
    overall: Math.round(skill * 0.5 + exp * 0.3 + edu * 0.2),
    skill: Math.round(skill), experience: Math.round(exp), education: Math.round(edu),
    matched: matched.map(pretty), missing: req.filter((s) => !covers(have, s)).map(pretty),
  };
}

// ── Role and field keywords ──────────────────────────────────────────────────
/** Words too general to tie a CV to a job title on their own ("Senior Officer" ≠ "Senior Engineer"). */
const GENERIC = new Set(['senior', 'junior', 'lead', 'head', 'officer', 'assistant', 'associate', 'executive', 'staff', 'intern', 'internship',
  'trainee', 'manager', 'specialist', 'coordinator', 'member', 'team', 'part', 'time', 'full', 'remote', 'the', 'and', 'for', 'with', 'of',
  'job', 'post', 'posts', 'grade', 'bps', 'contract', 'basis', 'required', 'level', 'entry', 'fresh', 'graduate', 'general']);
const words = (s: string) => norm(s).split(/[^a-z+#]+/).filter((w) => w.length >= 3 && !GENERIC.has(w));
/** The job title part of a role line: "Junior Web Developer · Systems Ltd · 2023" → "Junior Web Developer". */
export const roleTitle = (line: string) => String(line || '').split(/\s+(?:·|\||@|at|-|–|—)\s+|,|\(|\b(?:19|20)\d\d\b/i)[0].trim();
/** Plural to singular only ("developers" → "developer"); "development" stays apart from "developer". */
const stem = (w: string) => (w.length > 4 && /[^s]s$/.test(w) ? w.slice(0, -1) : w);

/** Meaningful words a job title shares with the CV's roles and wished-for title ("Web Developer" ↔ "Junior Web Developer"). */
export function titleHits(jobTitle: string, roleWords: Set<string>): string[] {
  const out = new Set<string>();
  for (const w of words(jobTitle)) if (roleWords.has(stem(w))) out.add(w);
  return [...out];
}
export const roleWordSet = (lines: string[]) => new Set(lines.map(roleTitle).flatMap(words).map(stem));

/** Words in subject names that say nothing about the subject itself. */
const SUBJECT_STOP = new Set(['principles', 'introduction', 'fundamentals', 'management', 'studies', 'theory', 'systems', 'analysis',
  'design', 'engineering', 'science', 'sciences', 'applied', 'advanced', 'general', 'basic', 'modern', 'human', 'operations',
  'technology', 'technologies', 'development', 'methods', 'project', 'practice', 'professional', 'communication', 'english']);

type DegreeRow = { id: string; name: string; field: string; coreSubjects?: string[]; jobs?: string[]; fit?: { keywords?: string[]; riasec?: string } };
const degreeCore = (name: string) => norm(name).replace(/\(.*?\)/g, '').split(/[^a-z]+/).filter((w) => w.length > 2 && !['bs', 'be', 'bsc', 'hons', 'bachelor', 'of', 'and', 'the'].includes(w));

/**
 * Degrees that build on the CV: the interest words of each degree (from the database) found in the CV,
 * subjects it lists, and job titles the student has held. Degrees the CV already shows are left out.
 */
export function recommendDegreesFromCv(text: string, skills: string[], roles: string[], degrees: DegreeRow[], limit = 4) {
  const lower = text.toLowerCase();
  const have = new Set(skills.map(norm));
  const roleWords = roleWordSet(roles);
  const studied = new Set(degrees.filter((d) => { const w = degreeCore(d.name); return w.length > 0 && w.every((x) => hasKeyword(lower, x)); }).map((d) => d.id));
  return degrees.filter((d) => !studied.has(d.id)).map((d) => {
    const reasons: string[] = [];
    const kw = (d.fit?.keywords || []).filter((k) => k.length >= 3 && hasKeyword(lower, k));
    if (kw.length) reasons.push(`Your CV mentions ${kw.slice(0, 3).join(', ')}`);
    // Subject words the CV shows ("accounting" covers "Financial Accounting" and "Cost Accounting" once).
    const subjects = [...new Set((d.coreSubjects || []).flatMap((x) => norm(x).split(/[^a-z+#]+/)))]
      .filter((w) => w.length >= 4 && !SUBJECT_STOP.has(w) && (have.has(w) || hasKeyword(lower, w)));
    if (subjects.length) reasons.push(`Your CV covers ${subjects.slice(0, 3).join(', ')}`);
    const jobs = (d.jobs || []).filter((j) => titleHits(j, roleWords).length > 0);
    if (jobs.length) reasons.push(`Leads to roles like ${jobs.slice(0, 2).join(', ')}`);
    const score = kw.length * 4 + subjects.length * 3 + jobs.length * 2;
    return { id: d.id, name: d.name, field: d.field, score, reasons };
  }).filter((d) => d.score >= 6).sort((a, b) => b.score - a.score || a.name.localeCompare(b.name)).slice(0, limit);
}

// ── Keyword list from NexStep's own data (cached) ───────────────────────────
let vocabCache: { at: number; list: string[] } | null = null;
async function vocabulary(): Promise<string[]> {
  if (vocabCache && Date.now() - vocabCache.at < 10 * 60_000) return vocabCache.list;
  const set = new Map<string, string>(BASE_SKILLS.map((s) => [norm(s), s]));
  try {
    const rows = await query<any>(`
      SELECT required_skills AS s FROM jobs UNION ALL
      SELECT skills_covered FROM courses UNION ALL
      SELECT required_skills FROM careers`);
    for (const r of rows) for (const s of toList(r.s)) { const k = norm(s); if (k.length >= 2 && k.length <= 40 && !set.has(k)) set.set(k, s); }
  } catch { /* fall back to the base list */ }
  vocabCache = { at: Date.now(), list: [...set.values()] };
  return vocabCache.list;
}

export function createCvRouter(deps: { limiter?: (req: Request, res: Response, next: NextFunction) => void } = {}) {
  const router = Router();
  const limit = deps.limiter || ((_req: Request, _res: Response, next: NextFunction) => next());

  router.post('/analyze', requireAuth(), limit, async (req, res) => {
    try {
      const { fileName = '', data = '', text: pasted = '', targetTitle = '' } = req.body || {};
      let text = String(pasted || '');
      if (!text && data) {
        const buf = Buffer.from(String(data), 'base64');
        if (!buf.length) return res.status(400).json({ error: 'The file is empty.' });
        if (buf.length > MAX_CV_BYTES) return res.status(413).json({ error: 'The file is too big. Please upload a CV under 1.4 MB.' });
        text = await extractText(String(fileName), buf);
      }
      text = text.replace(/\u0000/g, '').slice(0, 60_000);
      if (text.replace(/\s/g, '').length < 40) {
        return res.status(400).json({ error: 'Could not read text from this CV. If it is a scanned image, upload a PDF or Word file with real text, or paste the text.' });
      }

      res.json({ data: await analyzeCvText(text, { level: await requestLevel(req), targetTitle: String(targetTitle || '') }) });
    } catch (err: any) {
      if (err?.status === 400) return res.status(400).json({ error: err.message });
      console.error('[cv] analyze', err?.message);
      res.status(500).json({ error: 'Could not read this CV. Please try another file or paste the text.' });
    }
  });

  return router;
}

/**
 * Cosine similarity (GloVe 2024 meaning vectors) at which a job or career counts as a match without shared keywords.
 * Measured on O*NET 31.0 occupation titles: at 0.9, 0.7% of random (unrelated) pairs pass and 16% of expert-rated related
 * pairs do; at 0.8 it was 6.4% unrelated — too many unrelated jobs added. Below this, similarity only re-ranks.
 */
export const SEMANTIC_MIN = 0.9;

/**
 * A title match on the occupation word alone ("Frontend Engineer" ↔ "Assistant Engineer Civil") says nothing about the field.
 * It counts only when the rest of the job (title and skills without the shared words) means something like the rest of the CV.
 * Measured on the live jobs with seven kinds of CV: below 0.55, 20 of 27 cross-field
 * title-only matches fell away and 3 of 19 right ones (at 0.5, 17 and 2, but a frontend CV still got civil posts).
 */
export const TITLE_REST_MIN = 0.55;
/** The text without the shared words and their other forms ("engineer" also removes "Engineering", "engineers"). */
const withoutWords = (text: string, shared: Set<string>) =>
  (String(text || '').match(/[A-Za-z+#]+/g) ?? []).filter((w) => { const n = norm(w); return ![...shared].some((h) => n.startsWith(h)); }).join(' ');
/** The title words that still count once the rest of the job is compared with the rest of the CV. */
export function fittingTitleHits(hits: string[], jobText: string, cvText: string): string[] {
  if (!hits.length) return hits;
  const shared = new Set(hits.map((w) => stem(norm(w))));
  const cvRest = embed(withoutWords(cvText, shared));
  const jobRest = embed(withoutWords(jobText, shared));
  if (!cvRest || !jobRest) return hits; // nothing else to compare (or no vectors): keep the keyword match
  return cosine(cvRest, jobRest) >= TITLE_REST_MIN ? hits : [];
}

/** Reads a CV's keywords and matches them to NexStep's jobs, careers, degrees and courses. */
export async function analyzeCvText(text: string, { level = null as any, targetTitle = '' } = {}) {
  const vocab = await vocabulary();
  const skills = extractSkills(text, vocab);
  const education = extractEducation(text);
  const experience = extractExperience(text);
  // The roles held plus the title the student wants (the Resume Builder sends it as targetTitle).
  const roleLines = [...experience.roles, targetTitle.slice(0, 120)].filter(Boolean);
  const roleWords = roleWordSet(roleLines);
  // Semantic matching: the CV's roles and skills as one meaning vector (GloVe 2024).
  const cvText = [...roleLines.map(roleTitle), ...skills].join(' ');
  const cvVec = embed(cvText);
  const roleVec = roleLines.length ? embed(roleLines.map(roleTitle).join(' ')) : null;
  const sem = (t: string) => (cvVec ? Math.round(cosine(cvVec, embed(t)) * 100) / 100 : 0);

  const params: any[] = [];
  const jobLevel = levelClause('j', params, level);
  const jobRows = await query<any>(`
    SELECT j.id, j.title, j.company, j.city, j.location, j.employment_type AS type, j.experience_level AS experience,
           j.required_skills AS skills, j.application_url AS "applyUrl", j.is_sample AS "isSample"
    FROM jobs j WHERE 1=1 ${jobLevel} ORDER BY j.created_at DESC LIMIT 400`, params);

  const jobs = jobRows.map((j) => {
    const required = toList(j.skills);
    const score = rank(required, skills, jobMinYears(j.experience), experience.years, education.length);
    const title = fittingTitleHits(titleHits(j.title || '', roleWords), `${j.title} ${required.join(' ')}`, cvText);
    const semantic = sem(`${j.title} ${required.join(' ')}`);
    const roleSim = roleVec ? cosine(roleVec, embed(j.title || '')) : 0;
    return { id: j.id, title: j.title, company: j.company, city: j.city || j.location, type: j.type, experience: j.experience, isSample: !!j.isSample, applyUrl: officialJobUrl(j), score, titleMatch: title, semantic, roleSim };
  }).filter((j) => j.titleMatch.length > 0 || j.score.matched.some((m) => !SOFT.has(norm(m))) || j.roleSim >= SEMANTIC_MIN) // soft skills alone are not a job match
    // A job whose title matches the CV's roles ranks above one that only shares a skill or two; meaning breaks ties.
    .sort((a, b) => (b.score.overall + b.titleMatch.length * 8 + b.semantic * 20) - (a.score.overall + a.titleMatch.length * 8 + a.semantic * 20) || b.score.matched.length - a.score.matched.length)
    .map(({ roleSim: _r, ...j }) => j)
    .slice(0, 10);

  const careerRows = await query<any>(`SELECT id, title, description, required_skills AS skills, avg_salary_pkr AS "avgSalary", demand_level AS demand FROM careers LIMIT 500`);
  const have = new Set(skills.map(norm));
  const careers = careerRows.map((c) => {
    const required = uniq(toList(c.skills));
    const matched = required.filter((s) => covers(have, s));
    return {
      id: c.id, title: c.title, demand: c.demand, avgSalary: c.avgSalary, matched: matched.map(pretty),
      missing: required.filter((s) => !covers(have, s)).map(pretty), total: required.length,
      fit: required.length ? Math.round((matched.length / required.length) * 100) : 0,
      hard: matched.filter((s) => !SOFT.has(norm(s))).length,
      titleMatch: fittingTitleHits(titleHits(c.title || '', roleWords), `${c.title} ${required.join(' ')}`, cvText),
      semantic: sem(`${c.title} ${required.join(' ')}`),
      roleSim: roleVec ? cosine(roleVec, embed(c.title || '')) : 0,
    };
  }).filter((c) => c.hard > 0 || c.titleMatch.length > 0 || c.roleSim >= SEMANTIC_MIN) // soft skills alone (communication, teamwork) are not a career match
    .sort((a, b) => (b.fit + b.titleMatch.length * 15 + b.semantic * 30) - (a.fit + a.titleMatch.length * 15 + a.semantic * 30) || b.matched.length - a.matched.length).slice(0, 6)
    .map(({ hard: _hard, roleSim: _r, ...c }) => c);

  let degrees: ReturnType<typeof recommendDegreesFromCv> = [];
  try { degrees = recommendDegreesFromCv(text, skills, roleLines, await catalogDegrees()); } catch (e: any) { console.error('[cv] degrees', e?.message); }

  // Skills the best-matching jobs and careers ask for that the CV does not show.
  const gapCount = new Map<string, number>();
  for (const j of jobs.slice(0, 5)) for (const s of j.score.missing.map(norm)) if (!SOFT.has(s)) gapCount.set(s, (gapCount.get(s) || 0) + 1);
  for (const c of careers.slice(0, 3)) for (const s of c.missing.map(norm)) if (!SOFT.has(s)) gapCount.set(s, (gapCount.get(s) || 0) + 1);
  const missingSkills = [...gapCount.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([s]) => pretty(s));

  const cParams: any[] = [];
  const courseLevel = levelClause('c', cParams, level);
  const courseRows = await query<any>(`
    SELECT c.id, c.title, c.provider, c.skills_covered AS skills, c.price_pkr AS "pricePkr", c.enrollment_url AS "enrollUrl", c.is_sample AS "isSample"
    FROM courses c WHERE 1=1 ${courseLevel} LIMIT 500`, cParams);
  const gaps = new Set(missingSkills.map(norm));
  const courses = courseRows.map((c) => {
    const teaches = toList(c.skills).filter((s) => gaps.has(norm(s)));
    return { id: c.id, title: c.title, provider: c.provider, teaches: teaches.map(pretty), price: c.pricePkr ? `PKR ${Number(c.pricePkr).toLocaleString()}` : 'Free', isSample: !!c.isSample, url: officialCourseUrl(c) };
  }).filter((c) => c.teaches.length > 0).sort((a, b) => b.teaches.length - a.teaches.length).slice(0, 6);

  return {
      skills, education, experience, missingSkills, jobs, careers, courses, degrees,
      roleKeywords: [...new Set(roleLines.map(roleTitle).flatMap(words))].slice(0, 12),
      words: text.split(/\s+/).filter(Boolean).length,
      method: 'Keyword and pattern matching plus semantic similarity (GloVe 2024 word vectors). Score = Skill 50% + Experience 30% + Education 20%; similar meaning raises the rank.',
  };
}
