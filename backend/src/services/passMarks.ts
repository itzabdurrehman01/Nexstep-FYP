/**
 * Pass criteria for choosing a class. A student who has not passed the exam that leads to a class cannot
 * select it. Same rules in frontend/src/utils/passMarks.js and mobile/src/utils/passMarks.ts.
 *
 *   40%  pass mark for Matric (SSC) and Intermediate (HSSC): the IBCC raised it from 33% to 40% in 2024, and boards
 *        have adopted it in phases since the 2025 exams (FBISE, Sindh, AJK and others; full roll-out by 2027).
 *        Also the usual DAE requirement (Matric Science with at least 40%) in polytechnic admission notices.
 *        Used for school promotion (Classes 8–10) too.
 *   45%  the minimum in Intermediate for a bachelor's degree, cited by universities as HEC's criterion
 *        (many programmes ask for 50%; NexStep's merit tools handle those).
 *
 * `matricPct` is the "last exam %" for Classes 8–10 and the Matric % from Class 11 on;
 * `fscPct` is FSc Part 1 for Class 12 and the full Intermediate result for university.
 */
export const BOARD_PASS_PCT = 40;
export const HEC_BACHELOR_MIN_PCT = 45;

const NAME: Record<string, string> = {
  class8: 'Class 8', class9: 'Class 9', class10: 'Class 10', class11: 'Class 11 (1st year)',
  class12: 'Class 12 (2nd year)', dae: 'DAE / TEVTA', university: 'university',
};
const given = (v: unknown) => v !== undefined && v !== null && String(v).trim() !== '' && Number.isFinite(Number(v));

/** Why this student cannot select `level` with these marks, or null when they meet the pass criteria. */
export function passProblem(level: string | null | undefined, marks: { matricPct?: unknown; fscPct?: unknown }): string | null {
  if (!level) return null;
  const m = given(marks.matricPct) ? Number(marks.matricPct) : null;
  const f = given(marks.fscPct) ? Number(marks.fscPct) : null;
  const into = NAME[level] ?? 'this class';

  if (['class8', 'class9', 'class10'].includes(level)) {
    if (m !== null && m < BOARD_PASS_PCT) {
      return `${m}% is below the ${BOARD_PASS_PCT}% pass mark, so you have not passed your last exam and cannot be in ${into} yet. Choose the class you are repeating, or enter your re-sit result.`;
    }
    return null;
  }
  if (['class11', 'class12', 'dae'].includes(level)) {
    if (m !== null && m < BOARD_PASS_PCT) {
      return `${m}% in Matric is below the ${BOARD_PASS_PCT}% pass mark, so you cannot join ${into} until you pass Matric. Choose Class 10 to prepare for the supplementary exam.`;
    }
    if (level === 'class12' && f !== null && f < BOARD_PASS_PCT) {
      return `${f}% in FSc Part 1 is below the ${BOARD_PASS_PCT}% pass mark. Choose Class 11 (1st year) to prepare for the supplementary exam.`;
    }
    return null;
  }
  if (level === 'university') {
    if (m !== null && m < BOARD_PASS_PCT) {
      return `${m}% in Matric is below the ${BOARD_PASS_PCT}% pass mark, so you cannot be at university yet.`;
    }
    if (f !== null && f < BOARD_PASS_PCT) {
      return `${f}% in Intermediate is below the ${BOARD_PASS_PCT}% pass mark. Choose Class 12 to prepare for the supplementary exam.`;
    }
    if (f !== null && f < HEC_BACHELOR_MIN_PCT) {
      return `Universities need at least ${HEC_BACHELOR_MIN_PCT}% in Intermediate for a bachelor's degree (HEC criterion); you have ${f}%. Improve your result through the board's improvement exam, or choose DAE / a TEVTA course.`;
    }
  }
  return null;
}
