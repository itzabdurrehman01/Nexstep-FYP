/**
 * Date parsing for official Pakistani pages.
 * Handles "19 Nov 2026", "20-Apr-2027", "October 19, 2024", "October 19-20, 2024" and
 * dd/mm/yyyy (the order Pakistani sites use). Returns ISO YYYY-MM-DD strings.
 */
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const MON = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';

function iso(y: number, m: number, d: number): string | null {
  if (y < 2000 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCMonth() !== m - 1) return null; // 31 Feb etc.
  return dt.toISOString().slice(0, 10);
}
const monthNo = (s: string) => MONTHS.indexOf(s.slice(0, 3).toLowerCase()) + 1;

/** Every date found in the text, in the order they appear. */
export function findDates(text: string): { date: string; index: number }[] {
  const out: { date: string; index: number }[] = [];
  const patterns: [RegExp, (m: RegExpExecArray) => string | null][] = [
    // 19 Nov 2026 · 19th November, 2026 · 20-Apr-2027
    [new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?[\\s\\-]+${MON}\\.?[\\s,\\-]+(\\d{4})\\b`, 'gi'), (m) => iso(+m[3], monthNo(m[2]), +m[1])],
    // October 19, 2024 · Oct 19-20, 2024 (first day of a range)
    [new RegExp(`\\b${MON}\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:\\s*[-–]\\s*\\d{1,2})?,?\\s+(\\d{4})\\b`, 'gi'), (m) => iso(+m[3], monthNo(m[1]), +m[2])],
    // 07/12/2026 or 07-12-2026 (day first)
    [/\b(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})\b/g, (m) => iso(+m[3], +m[2], +m[1])],
    // 2026-12-07
    [/\b(\d{4})-(\d{2})-(\d{2})\b/g, (m) => iso(+m[1], +m[2], +m[3])],
  ];
  for (const [re, toIso] of patterns) {
    let m: RegExpExecArray | null;
    while ((m = re.exec(text))) {
      const date = toIso(m);
      if (date && !out.some((o) => o.index === m!.index)) out.push({ date, index: m.index });
    }
  }
  return out.sort((a, b) => a.index - b.index);
}

export const daysBetween = (a: string, b: string) => Math.round((Date.parse(a) - Date.parse(b)) / 86_400_000);
