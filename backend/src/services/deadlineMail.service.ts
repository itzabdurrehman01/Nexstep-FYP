/**
 * deadlineMail.service.ts — emails the class-based deadline reminders.
 *
 * The dashboard's "Deadline reminders" card (academicJourney.js / .ts) shows
 * reminders that fit the student's class. This job uses the same rules and,
 * when a reminder is 7 days, 1 day or 0 days away, sends it as an alert:
 * a bell notification plus an email to the user's address (when they kept
 * "Email notifications" and "Alert emails" on). Each stage is sent once.
 */
import { query, queryOne } from '../routes/db.js';
import { notifyUser } from './notify.service.js';

export type DeadlineKind = 'test-prep' | 'board-exam' | 'entry-test' | 'application' | 'internship' | 'job' | 'interview';
export interface Deadline { title: string; kind: DeadlineKind; date: string; days: number }

function nextAnnual(month: number, day: number, now = new Date()) {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let when = new Date(now.getFullYear(), month - 1, day);
  if (when < start) when = new Date(now.getFullYear() + 1, month - 1, day);
  return {
    date: when.toLocaleDateString('en-PK', { day: 'numeric', month: 'short', year: 'numeric' }),
    days: Math.round((when.getTime() - start.getTime()) / 86400000),
  };
}

/** Same rules as the website and app: school → board exams and test prep, college → entry tests, university → jobs and interviews. */
export function deadlineReminders(level: string, streamRaw: string, now = new Date()): Deadline[] {
  const stream = String(streamRaw || '').toLowerCase();
  const medical = /medical|bio|pre-med|mbbs|dentist|pharm|nurs/.test(stream);
  const engineering = /engineer|ics|computer|software|dae|pre-eng/.test(stream);
  const items: Deadline[] = [];
  const add = (title: string, month: number, day: number, kind: DeadlineKind) => items.push({ title, kind, ...nextAnnual(month, day, now) });

  if (level === 'class8' || level === 'class9' || level === 'class10') {
    if (level === 'class8') {
      add('PEC Class 8 assessment preparation', 2, 1, 'test-prep');
      add('Choose your Matric group (Science / Arts / Computer)', 4, 1, 'application');
    } else {
      add('Matric board exam registration', 10, 15, 'board-exam');
      add('Start full-syllabus revision and past papers', 1, 15, 'test-prep');
      add('Matric annual exams begin', 3, 1, 'board-exam');
      if (level === 'class10') add('Choose your FSc / ICS / DAE group and apply to colleges', 7, 15, 'application');
    }
  } else if (level === 'university') {
    add('Summer internship applications open', 3, 1, 'internship');
    add('University job fair season', 4, 15, 'job');
    add('Graduate trainee / management trainee programmes open', 9, 1, 'job');
    add('Practise for job interviews (mock interview)', 10, 1, 'interview');
    add('GAT / postgraduate test registration', 5, 1, 'entry-test');
  } else if (level === 'dae') {
    add('DAE board registration', 3, 1, 'board-exam');
    add('ECAT registration (for B.Sc Engineering after DAE)', 6, 1, 'entry-test');
    add('University lateral-entry applications', 8, 15, 'application');
  } else {
    if (medical && !engineering) {
      add('MDCAT registration opens', 7, 15, 'entry-test');
    } else if (engineering && !medical) {
      add('ECAT registration opens', 6, 1, 'entry-test');
      add('NUST NET registration opens', 11, 1, 'entry-test');
    } else if (stream) {
      add('NTS NAT registration opens', 5, 1, 'entry-test');
    } else {
      add('MDCAT registration opens', 7, 15, 'entry-test');
      add('ECAT registration opens', 6, 1, 'entry-test');
      add('NUST NET registration opens', 11, 1, 'entry-test');
    }
    if (level === 'class11') add('FSc Part 1 board exams', 5, 1, 'board-exam');
    if (level === 'class12') add('FSc Part 2 board exams', 4, 15, 'board-exam');
    add('University application window', 8, 1, 'application');
  }
  return items.sort((a, b) => a.days - b.days);
}

const LINK: Record<DeadlineKind, string> = {
  'test-prep': '/progress-tracker', 'board-exam': '/progress-tracker', 'entry-test': '/entry-test',
  application: '/universities', internship: '/jobs', job: '/jobs', interview: '/interview',
};
const STAGES = [7, 1, 0];
const when = (days: number) => (days === 0 ? 'today' : days === 1 ? 'tomorrow' : `in ${days} days`);

/** Sends due deadline emails for one user (or everyone). Returns how many were sent. */
export async function sendDeadlineEmails(userId?: string, now = new Date()): Promise<number> {
  const params: any[] = [];
  let who = '';
  if (userId) { params.push(userId); who = 'AND u.id = $1'; }
  const users = await query<any>(`
    SELECT u.id, p.education_level AS level, COALESCE(p.education_stream, p.preferred_stream, '') AS stream
      FROM users u JOIN profiles p ON p.user_id = u.id
     WHERE u.is_active = TRUE AND p.education_level IS NOT NULL
       AND UPPER(COALESCE(u.role::text, 'STUDENT')) NOT IN ('ADMIN', 'SUPER_ADMIN', 'MENTOR') ${who}`, params);
  let sent = 0;
  for (const u of users) {
    for (const d of deadlineReminders(u.level || '', u.stream || '', now)) {
      if (!STAGES.includes(d.days)) continue;
      const title = `Deadline ${when(d.days)}: ${d.title}`;
      // once per stage: skip if this exact reminder went out in the last 3 days
      const already = await queryOne<any>(
        `SELECT 1 FROM notifications WHERE user_id = $1 AND type = 'DEADLINE' AND title = $2 AND created_at > NOW() - INTERVAL '3 days' LIMIT 1`,
        [u.id, title.slice(0, 255)]);
      if (already) continue;
      await notifyUser(u.id, {
        type: 'DEADLINE', kind: 'alert', link: LINK[d.kind], title,
        body: `${d.title} — ${d.date} (${when(d.days)}). Check the official website for the exact date before you apply.`,
      });
      sent++;
    }
  }
  return sent;
}

let timer: NodeJS.Timeout | null = null;
/** Checks deadlines at start-up and then every 6 hours. */
export function startDeadlineMailer() {
  if (timer) return;
  const run = () => sendDeadlineEmails().then((n) => { if (n) console.log(`[deadlines] sent ${n} reminder(s)`); })
    .catch((err) => console.warn('[deadlines] mailer:', err?.message));
  setTimeout(run, 15000).unref?.();
  timer = setInterval(run, 6 * 60 * 60 * 1000);
  timer.unref?.();
}
