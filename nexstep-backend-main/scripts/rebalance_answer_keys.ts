/**
 * Spreads every stored MCQ answer key across A–D (per test type) by moving the
 * correct option into a rotating slot. Safe to re-run: balanced rows stay put.
 *
 *   npm run data:rebalance-answers
 */
import { pool } from '../src/routes/db.js';
import { balanceOptions, type Letter } from '../src/data/answerBalance.js';

async function main() {
  const { rows } = await pool.query(`SELECT id, test_type, option_a, option_b, option_c, option_d, correct
    FROM entry_test_questions ORDER BY test_type, created_at, id`);
  const seen = new Map<string, number>();
  let moved = 0;
  for (const q of rows) {
    const i = seen.get(q.test_type) ?? 0;
    seen.set(q.test_type, i + 1);
    const { options, correct } = balanceOptions([q.option_a, q.option_b, q.option_c, q.option_d], q.correct as Letter, i);
    if (correct === q.correct) continue;
    await pool.query(`UPDATE entry_test_questions SET option_a=$2, option_b=$3, option_c=$4, option_d=$5, correct=$6 WHERE id=$1`,
      [q.id, ...options, correct]);
    moved++;
  }
  console.log(`✓ Rebalanced ${moved} of ${rows.length} questions.`);
}

main().catch((err) => { console.error(err.message); process.exitCode = 1; }).finally(() => pool.end());
