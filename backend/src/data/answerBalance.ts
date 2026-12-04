/**
 * Keeps multiple-choice answer keys spread across A–D. Without this, a student
 * who always picks the same letter can score well on a set that leans on it.
 */
export type Letter = 'A' | 'B' | 'C' | 'D';
const LETTERS: Letter[] = ['A', 'B', 'C', 'D'];

/** Options that only make sense in a fixed slot ("None of these", "All of the above"…). */
const POSITIONAL = /\b(none of|all of|both|cannot be|can't be|not enough)\b/i;

/**
 * Moves the correct option into the slot for `index` (A, B, C, D, A, …) by
 * swapping it with whatever is there. Questions with positional options are
 * left untouched.
 */
export function balanceOptions(options: [string, string, string, string], correct: Letter, index: number) {
  if (options.some((o) => POSITIONAL.test(o))) return { options, correct };
  const target = LETTERS[index % 4];
  const from = LETTERS.indexOf(correct);
  const to = LETTERS.indexOf(target);
  if (from === to) return { options, correct };
  const next = [...options] as [string, string, string, string];
  [next[from], next[to]] = [next[to], next[from]];
  return { options: next, correct: target };
}
