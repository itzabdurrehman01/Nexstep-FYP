/**
 * Rule-based fallbacks for the two AI features that write custom text:
 * mock-interview feedback and career explanations. They run only when Gemini
 * is switched off, out of quota or returns something unusable, so a student
 * still gets an answer. Every value here is computed from the student's own
 * input or from the careers table; nothing is a fixed made-up score.
 */
import { query } from '../routes/db.js';

export const OFFLINE_SOURCE = 'nexstep-rule-engine';

const STOP = new Set(('a an the and or but of to in on at for with is are was were be been being it this that these those ' +
  'i you he she we they my your our their me him her us them what why how when where which who do does did can could ' +
  'would should will shall may might have has had not no yes so as by from about into than then there here ' +
  'tell time times describe explain give example share talk worked work working think your yourself much many some').split(' '));

function words(text: string): string[] {
  return (text.toLowerCase().match(/[a-z؀-ۿ]+/g) || []);
}

function keywords(text: string): Set<string> {
  return new Set(words(text).filter((w) => w.length > 3 && !STOP.has(w)));
}

const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));

const EXAMPLE_MARKERS = /\b(for example|for instance|such as|e\.g\.|when i|i once|in my|during my|project|internship|result(ed)?|achieved|led|built|managed|improved)\b/i;
const STRUCTURE_MARKERS = /\b(first|second|third|finally|because|therefore|however|situation|task|action|result)\b/gi;

export interface OfflineEvaluation {
  score: number; relevance: number; clarity: number; completeness: number;
  strengths: string[]; weaknesses: string[]; feedback: string;
  suggestedTopics: string[]; improvedAnswer: string; isValid: true; source: string;
}

/**
 * Scores an interview answer from measurable features:
 * - relevance: share of the question's key words the answer uses;
 * - completeness: length against a 60-120 word target;
 * - clarity: sentence length and linking words;
 * - a bonus for concrete examples.
 * Answers under 20 words are capped at 55, the same rule the AI prompt uses.
 */
export function evaluateAnswerOffline(question: string, answer: string, category = 'General'): OfflineEvaluation {
  const qKeys = keywords(question);
  const aWords = words(answer);
  const aKeys = keywords(answer);
  const wordCount = aWords.length;
  const sentences = answer.split(/[.!?۔]+/).map((s) => s.trim()).filter(Boolean);
  const avgSentence = sentences.length ? wordCount / sentences.length : wordCount;

  const overlap = [...qKeys].filter((k) => aKeys.has(k)).length;
  const relevance = clamp(qKeys.size ? 35 + (overlap / qKeys.size) * 65 : 60);
  const completeness = clamp(wordCount >= 60 && wordCount <= 180 ? 85 + Math.min(15, (wordCount - 60) / 8)
    : wordCount < 60 ? (wordCount / 60) * 80 : 85 - Math.min(30, (wordCount - 180) / 10));
  const linkers = (answer.match(STRUCTURE_MARKERS) || []).length;
  const clarity = clamp(90 - Math.abs(avgSentence - 16) * 2 + Math.min(10, linkers * 3));
  const hasExample = EXAMPLE_MARKERS.test(answer);

  let score = clamp(relevance * 0.4 + completeness * 0.3 + clarity * 0.3 + (hasExample ? 8 : 0));
  if (wordCount < 20) score = Math.min(score, 55);

  const strengths: string[] = [];
  const weaknesses: string[] = [];
  if (relevance >= 70) strengths.push('Stays on the question asked'); else weaknesses.push('Connect your answer more directly to the question');
  if (hasExample) strengths.push('Uses a concrete example'); else weaknesses.push('Add a real example from your studies, a project or an internship');
  if (completeness >= 75) strengths.push('Good length and detail'); else if (wordCount < 60) weaknesses.push('Too short: aim for 60 to 120 words');
  else weaknesses.push('Too long: keep the answer under two minutes');
  if (clarity >= 75) strengths.push('Clear, easy-to-follow sentences'); else weaknesses.push('Use shorter sentences and linking words (first, because, as a result)');
  if (!strengths.length) strengths.push('You attempted the full question');

  const missing = [...qKeys].filter((k) => !aKeys.has(k)).slice(0, 3);
  const band = score >= 80 ? 'a strong answer' : score >= 60 ? 'an adequate answer' : score >= 40 ? 'a partial answer' : 'an answer that needs more work';

  return {
    score, relevance, clarity, completeness,
    strengths: strengths.slice(0, 3),
    weaknesses: weaknesses.slice(0, 3),
    feedback: `This is ${band} (${wordCount} words). ${hasExample ? 'Your example helps.' : 'An example would make it more convincing.'} ` +
      'This feedback comes from NexStep\'s offline checker because the AI coach is unavailable; try again later for detailed AI feedback.',
    suggestedTopics: missing.length ? missing : [category, 'STAR method (Situation, Task, Action, Result)'],
    improvedAnswer: 'Answer in the STAR order: describe the situation, your task, the action you took and the result, in 60 to 120 words.',
    isValid: true,
    source: OFFLINE_SOURCE,
  };
}

export interface OfflineExplanation {
  whyThisCareer: string; personalStrengths: string[]; developmentAreas: string[]; nextSteps: string[];
  alternativeCareers: string[]; pakistanSpecificAdvice: string; estimatedTimeToEntry: string; source: string;
}

const FACTOR_LABELS: Record<string, string> = {
  riasecScore: 'your interest profile', streamScore: 'your study stream', skillsScore: 'your current skills',
  marksScore: 'your marks', demandScore: 'job demand',
};
const FACTOR_MAX: Record<string, number> = { riasecScore: 30, streamScore: 25, skillsScore: 25, marksScore: 10, demandScore: 10 };

/** Builds a career explanation from the ranker's own factors and the careers table. */
export async function explainCareerOffline(input: {
  careerTitle: string; matchScore?: number; factors?: Record<string, number>;
  explanation?: { matchingSkills?: string[]; missingSkills?: string[] }; profile?: any;
}): Promise<OfflineExplanation> {
  const { careerTitle, matchScore, factors = {}, explanation = {} } = input;
  const rows = await query<any>(
    `SELECT title, category, pathway, degrees, required_skills FROM careers WHERE lower(title) = lower($1) LIMIT 1`, [careerTitle]);
  const career = rows[0];

  const ranked = Object.entries(FACTOR_MAX)
    .filter(([k]) => Number.isFinite(Number(factors[k])))
    .map(([k, max]) => ({ k, share: Number(factors[k]) / max }))
    .sort((a, b) => b.share - a.share);
  const best = ranked.filter((f) => f.share >= 0.6).map((f) => FACTOR_LABELS[f.k]);
  const weak = ranked.filter((f) => f.share < 0.4).map((f) => FACTOR_LABELS[f.k]);

  const matching = (explanation.matchingSkills || []).slice(0, 3);
  const careerSkills: string[] = Array.isArray(career?.required_skills) ? career.required_skills : [];
  const missing = (explanation.missingSkills?.length ? explanation.missingSkills : careerSkills.filter((s) => !matching.includes(s))).slice(0, 3);

  let alternatives: string[] = [];
  if (career?.category) {
    const alt = await query<any>(`SELECT title FROM careers WHERE category = $1 AND lower(title) <> lower($2) ORDER BY title LIMIT 3`,
      [career.category, careerTitle]);
    alternatives = alt.map((a) => a.title);
  }
  const degrees: string[] = Array.isArray(career?.degrees) ? career.degrees : [];

  return {
    whyThisCareer: `${careerTitle} scored ${matchScore ?? 'well'}${matchScore != null ? '/100' : ''} for you` +
      (best.length ? `, mainly because of ${best.join(' and ')}.` : '.') +
      (weak.length ? ` It scored lower on ${weak.join(' and ')}, which you can improve.` : ''),
    personalStrengths: matching.length ? matching : best.length ? best.map((b) => `Strong match on ${b}`) : ['Interest in this field'],
    developmentAreas: missing.length ? missing : weak.map((w) => `Improve ${w}`),
    nextSteps: [
      ...(degrees.length ? [`Look at programs for ${degrees.slice(0, 2).join(' or ')} in the Universities tab`] : []),
      ...(missing[0] ? [`Start learning ${missing[0]} with a free course in the Courses tab`] : []),
      'Check the entry test and merit needed with the Merit Calculator',
    ].slice(0, 3),
    alternativeCareers: alternatives,
    pakistanSpecificAdvice: career?.pathway ? `Typical path in Pakistan: ${career.pathway}` : 'Compare public and private universities and check scholarships before you apply.',
    estimatedTimeToEntry: degrees.some((d) => /^(BS|BE|BSc|B\.)/i.test(d)) ? 'About 4 years after FSc (a bachelor\'s degree)'
      : degrees.some((d) => /MBBS|BDS/i.test(d)) ? 'About 5 years after FSc, plus a 1-year house job' : 'Depends on the chosen program',
    source: OFFLINE_SOURCE,
  };
}
