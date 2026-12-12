/**
 * Stream routes: how a student gets from their current group to a career, instead of a yes/no gate.
 *
 * In Pakistan a student's Intermediate group decides which degrees they can apply to, but it is not a
 * wall: Arts students reach Computer Science, Pre-Medical students reach engineering, and so on, through
 * known routes (subjects passed as "additional subjects" with the board, university deficiency courses,
 * Associate Degrees, DAE, changing group early). NexStep ranks careers by interest first and then shows
 * the honest route and how hard it is.
 *
 *   direct  — the student's group is a usual route
 *   via     — their Matric group leads to a usual Inter group (still choosing)
 *   open    — any group can enter
 *   bridge  — reachable with extra steps that many students take
 *   switch  — needs subjects the student does not have (e.g. Biology for MBBS); possible but long
 */

export type RouteKind = 'direct' | 'via' | 'open' | 'bridge' | 'switch';
export interface CareerRoute {
  kind: RouteKind;
  /** 0 easy … 3 hard */
  difficulty: 0 | 1 | 2 | 3;
  summary: string;
  steps: string[];
  /** Points out of ROUTE_MAX for ranking (interest stays the main signal). */
  points: number;
  /** DAE students: points are out of this (the trade counts more) and fit is the career-fit model's score. */
  max?: number;
  fit?: number;
  trade?: string;
}

export const ROUTE_MAX = 20;
/** For DAE students the trade they chose is a strong signal, so the route is worth more (and interest less). */
export const TRADE_ROUTE_MAX = 30;

const MATRIC_TO_INTER: Record<string, string[]> = {
  'Science (Biology)': ['FSc Pre-Medical', 'FSc Pre-Engineering'],
  'Science (Computer Science)': ['ICS', 'FSc Pre-Engineering'],
  'Humanities / Arts': ['FA / Humanities', 'ICom'],
  'Technical': ['DAE', 'Technical'],
  'O-Levels': ['A-Levels'],
};
const MATRIC_GROUPS = Object.keys(MATRIC_TO_INTER);

import { tradeFit, tradeOf } from '../ml/careerFitModel.js';

const norm = (s: string) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
const ANY = ['ICS', 'FSc Pre-Engineering', 'FSc Pre-Medical', 'ICom', 'FA / Humanities', 'A-Levels'];

/** What a career needs, from the groups that usually lead to it. */
export type CareerNeed = 'open' | 'medical' | 'engineering' | 'computing' | 'maths' | 'commerce' | 'technical';
export function careerNeed(streams: string[]): CareerNeed {
  const s = new Set(streams.map(norm));
  const has = (x: string) => s.has(norm(x));
  if (!streams.length || ANY.every(has)) return 'open';
  if (has('FSc Pre-Medical') && !has('FSc Pre-Engineering') && !has('ICS')) return 'medical';
  if (streams.every((x) => ['dae', 'technical'].includes(norm(x)))) return 'technical';
  if (has('ICom') && has('FA / Humanities')) return 'commerce';
  if (has('ICS') && !has('FSc Pre-Medical') && has('FSc Pre-Engineering') && !has('FA / Humanities')) return 'computing';
  if (has('FSc Pre-Engineering') && !has('ICS')) return 'engineering';
  if (has('ICS') || has('FSc Pre-Engineering')) return 'maths';
  if (has('ICom')) return 'commerce';
  return 'open';
}

/** The DAE trade of a DAE / TEVTA student ("Electronics", "Civil"…), or null for everyone else. */
export function studentTrade(student: { level: string | null; stream: string | null }): string | null {
  const dae = student.level === 'dae' || norm(student.stream || '') === 'dae' || /\bdae\b|tevta/i.test(student.stream || '');
  return dae ? tradeOf(student.stream) : null;
}

function tradeRoute(trade: string, title: string, need: CareerNeed, fit: number): CareerRoute {
  // Below 0.15 the trade does not help; from there up, closer fits earn quickly more (0.95+ = full points).
  const points = Math.round(TRADE_ROUTE_MAX * Math.min(1, Math.max(0, (fit - 0.15) / 0.8)));
  const r = (kind: RouteKind, difficulty: CareerRoute['difficulty'], summary: string, steps: string[]): CareerRoute =>
    ({ kind, difficulty, summary, steps, points, max: TRADE_ROUTE_MAX, fit, trade });
  if (need === 'medical') return r('switch', 3, `${title} needs FSc Pre-Medical (Biology) and MDCAT, which DAE ${trade} does not cover.`, [
    'The route is passing Biology, Chemistry and Physics as additional subjects, then MDCAT — usually one to two extra years.']);
  if (fit >= 0.75) return r('direct', 0, `Your DAE ${trade} trains you for this — a direct route into ${title}.`, [
    'Work as a sub-engineer or technician after DAE, or continue to a degree.',
    'Universities keep seats for DAE holders in BSc Engineering Technology / B.Tech and related engineering programmes.']);
  if (fit >= 0.45) return r('via', 1, `Closely related to DAE ${trade}: much of what you study carries over to ${title}.`, [
    'Continue to BSc Engineering Technology or a BS in this field through the DAE quota.',
    'Add the missing skills with a short NAVTTC / TEVTA course or a final-year project in this area.']);
  if (fit >= 0.15) return r('bridge', 2, `${title} uses different knowledge from DAE ${trade}; you would add new skills or a degree.`, [
    'Many DAE holders move fields through a BS where DAE is accepted, or short courses and a portfolio.']);
  return r('switch', 3, `${title} is far from DAE ${trade} — it needs different subjects altogether.`, []);
}

const route = (kind: RouteKind, difficulty: CareerRoute['difficulty'], summary: string, steps: string[]): CareerRoute => ({
  kind, difficulty, summary, steps,
  points: { direct: 20, via: 18, open: 18, bridge: 12, switch: 5 }[kind],
});

/**
 * The route from the student's group to a career.
 * `level` is the student's class (class8 … university, dae); `stream` their group; `career` the target.
 */
export function careerRoute(student: { level: string | null; stream: string | null }, career: { title: string; streams: string[] }): CareerRoute {
  const need = careerNeed(career.streams);
  const title = career.title;
  // DAE students: their trade decides the route, measured by the career-fit model (O*NET knowledge profiles),
  // so DAE Electronics leads to electronics and electrical careers before web development or catering.
  const trade = studentTrade(student);
  if (trade) {
    const fit = tradeFit(trade, title);
    if (fit !== null) return tradeRoute(trade, title, need, fit);
  }
  if (need === 'open') return route('open', 0, `Open to students from any group.`, []);

  const level = student.level || '';
  if (level === 'class8') {
    return route('via', 0, `Choose ${career.streams.slice(0, 2).join(' or ')} after Matric to keep ${title} open.`, [
      need === 'medical' ? 'Take Science (Biology) in Matric.' : need === 'commerce' ? 'Any Matric group works; ICom keeps this simplest.' : 'Take Science with Mathematics (Computer Science or Biology) in Matric.',
    ]);
  }
  if (level === 'dae' || norm(student.stream || '') === 'dae') {
    if (career.streams.some((s) => norm(s) === 'dae')) return route('direct', 0, 'DAE is a usual route into this career.', []);
    if (need === 'engineering' || need === 'computing' || need === 'maths') {
      return route('bridge', 1, 'After DAE you can join BSc Engineering Technology or a BS through the DAE quota at many universities.', [
        'Finish DAE with good marks — universities keep seats for DAE holders.',
        'Apply for BSc Engineering Technology, or a BS in your field where DAE is accepted.',
      ]);
    }
  }

  const stream = student.stream || '';
  if (!stream) return route('bridge', 1, 'Add your group in your profile to see your exact route.', []);

  // Still in Matric: the Inter group is ahead of them.
  if (MATRIC_GROUPS.includes(stream)) {
    const next = MATRIC_TO_INTER[stream] || [];
    const good = career.streams.find((c) => next.some((n) => norm(n) === norm(c)));
    if (good) return route('via', 0, `From ${stream} you can take ${good} in Inter, a usual route into ${title}.`, []);
    if (stream === 'Humanities / Arts' && (need === 'computing' || need === 'maths' || need === 'engineering')) {
      return route('bridge', 2, `Arts in Matric limits your Inter choices, but ${title} is still reachable.`, [
        'Pass Mathematics (and Physics for engineering) as additional subjects in Matric with your board — then you can join ICS or FSc Pre-Engineering.',
        'Or take FA / ICom with Mathematics or Statistics and Computer Science, then use a university route below in Inter.',
      ]);
    }
    if (need === 'medical') return route('switch', 3, `${title} needs FSc Pre-Medical, which needs Matric Science (Biology).`, [
      'Pass Biology, Chemistry and Physics as additional subjects with your board, then join FSc Pre-Medical.',
    ]);
  }

  // Intermediate group (or A-Levels / university students).
  if (career.streams.some((c) => norm(c) === norm(stream))) return route('direct', 0, `Your group (${stream}) is a usual route into ${title}.`, []);
  if (norm(stream) === norm('A-Levels')) return route('direct', 0, 'With the right A-Level subjects (IBCC equivalence) this is a usual route.', []);

  const early = level === 'class11';
  const switchNow = early ? `You are in first year — ask your college about changing group now; it is far easier than later.` : '';

  if (need === 'computing' || need === 'maths') {
    const steps = [
      switchNow,
      `Pass Mathematics as an additional subject with your board (often the only missing piece). Most universities then accept you as they would ICS / Pre-Engineering students for ${title}-related degrees.`,
      stream === 'FSc Pre-Medical'
        ? 'Many universities admit Pre-Medical students to computing degrees if they pass "deficiency" Mathematics courses in the first year — check each university’s admission rules.'
        : 'Some universities offer a 2-year Associate Degree (ADP) in Computer Science or IT that accepts more groups; you can then move into a BS.',
      'Start now: free DigiSkills / NAVTTC courses and a small portfolio make your application, and your first year, much stronger.',
    ].filter(Boolean);
    return route('bridge', stream === 'FSc Pre-Medical' ? 1 : 2, `${title} usually needs Mathematics at Intermediate. From ${stream} you can get there with a bridge.`, steps);
  }
  if (need === 'engineering') {
    return route(stream === 'ICS' ? 'bridge' : 'switch', stream === 'ICS' ? 1 : 3, `PEC-accredited engineering needs Pre-Engineering (Mathematics, Physics, Chemistry).`, [
      switchNow,
      stream === 'ICS'
        ? 'ICS students are accepted for several engineering degrees if they clear Chemistry as a deficiency or additional subject — check each university.'
        : 'Pass Mathematics, Physics and Chemistry as additional subjects with your board, then sit ECAT / NET.',
      'A 3-year DAE followed by BSc Engineering Technology is another proven route.',
      'Related degrees with easier entry: BS Computer Science, Data Science, Architecture-adjacent design programmes.',
    ].filter(Boolean));
  }
  if (need === 'medical') {
    return route('switch', 3, `${title} needs FSc Pre-Medical (Biology, Chemistry, Physics) and MDCAT.`, [
      switchNow,
      'The only route is passing Biology, Chemistry and Physics as additional subjects to reach Pre-Medical eligibility, then MDCAT. It usually costs one to two extra years.',
      'Close alternatives open to your group: BS Psychology, Public Health, Nutrition, Social Work and Hospital Management.',
    ].filter(Boolean));
  }
  if (need === 'commerce') {
    return route('bridge', 1, `ICom is the usual route, but ${title} accepts most groups.`, [
      'CA (ICAP) and ACCA accept students from any Intermediate group; business maths is taught from the start.',
      'Strengthen basic accounting with a short course before you begin.',
    ]);
  }
  if (need === 'technical') return route('bridge', 1, 'A TEVTA / NAVTTC certificate or DAE is the usual entry, open after Matric or Inter.', []);
  return route('bridge', 2, `Usual groups: ${career.streams.slice(0, 3).join(', ')}.`, []);
}
