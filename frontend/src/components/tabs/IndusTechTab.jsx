import React from 'react';
import {
  Award, BookOpen, Briefcase, ExternalLink, FlaskConical, GraduationCap, Handshake, Landmark,
  Network, ShieldCheck, UserPlus, Users, Wrench,
} from 'lucide-react';

/**
 * INDUS Tech Connect — an introduction to PSEB's national IT talent platform, with links to it.
 * Facts are taken from industechconnect.pk (home, About and "For IT Students" pages).
 */
export const INDUS_URL = 'https://industechconnect.pk/';
const PORTAL = 'https://portal.industechconnect.pk';

const SECTIONS = [
  { label: 'Jobs', desc: 'Open IT jobs and internships you can apply for.', url: `${PORTAL}/guest/jobs`, Icon: Briefcase },
  { label: 'Trainings', desc: 'Courses and bootcamps to build job-ready skills.', url: `${PORTAL}/guest/courses`, Icon: BookOpen },
  { label: 'Projects', desc: 'Real projects to gain work experience.', url: `${PORTAL}/guest/projects`, Icon: Wrench },
  { label: 'Scholarships', desc: 'IT-related scholarships in one list.', url: `${PORTAL}/guest/scholarships`, Icon: GraduationCap },
  { label: 'Mentorships', desc: 'Learn from working IT professionals.', url: `${PORTAL}/guest/mentorships`, Icon: Handshake },
  { label: 'TalentHub', desc: 'Profiles employers can find and hire from.', url: `${PORTAL}/guest/talenthub`, Icon: Users },
  { label: 'Research Hub', desc: 'Research repositories from academia.', url: `${PORTAL}/guest/research-repositories`, Icon: FlaskConical },
];

const FOR_STUDENTS = [
  [ShieldCheck, 'Verified profile', 'Your degree, skills and trainings in one profile, checked through your university or government institutions.'],
  [Award, 'Trusted credentials', 'Earn certificates that employers can trust.'],
  [Network, 'One connected system', 'Universities, mentors and employers are on the same platform, so moving from study to work is clearer.'],
];

const STAKEHOLDERS = ['IT students', 'IT professionals', 'IT companies', 'Academia', 'International companies'];

function Card({ children, className = '' }) {
  return <div className={`ns-card p-5 ${className}`}>{children}</div>;
}

const ext = { target: '_blank', rel: 'noopener noreferrer' };

export function IndusTechTab() {
  return (
    <div className="w-full space-y-5 pb-12">
      <Card className="bg-gradient-to-br from-emerald-50 to-white dark:from-emerald-950/30 dark:to-slate-900">
        <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 uppercase tracking-wide flex items-center gap-1.5">
          <Landmark className="w-4 h-4" aria-hidden="true" />An initiative of PSEB · Ministry of IT &amp; Telecom
        </p>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white mt-1">INDUS Tech Connect</h1>
        <p className="text-sm font-medium text-slate-700 dark:text-slate-300">Integrated Network For Digital Upskilling &amp; Success</p>
        <p className="text-sm text-slate-600 dark:text-slate-300 mt-2 max-w-3xl">
          Pakistan&apos;s national IT talent platform. It brings jobs, trainings, projects, scholarships, mentorships and verified
          credentials together in one place, and connects students with universities, professionals and employers.
          It is free for students.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <a href={INDUS_URL} {...ext} className="ns-btn-solid px-4 py-2 rounded-xl text-sm inline-flex items-center gap-1.5">
            Visit industechconnect.pk <ExternalLink className="w-4 h-4" aria-hidden="true" />
          </a>
          <a href={`${PORTAL}/create-account`} {...ext} className="ns-btn ns-btn-ghost px-4 py-2 rounded-xl text-sm inline-flex items-center gap-1.5">
            <UserPlus className="w-4 h-4" aria-hidden="true" />Create your student profile
          </a>
          <a href={`${PORTAL}/guest/`} {...ext} className="ns-btn ns-btn-ghost px-4 py-2 rounded-xl text-sm inline-flex items-center gap-1.5">
            Explore as guest <ExternalLink className="w-4 h-4" aria-hidden="true" />
          </a>
        </div>
      </Card>

      <Card>
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">What you can find there</h2>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">Each link opens the section on INDUS Tech Connect. You can browse as a guest without an account.</p>
        <ul className="mt-3 grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {SECTIONS.map(({ label, desc, url, Icon }) => (
            <li key={label}>
              <a href={url} {...ext} className="h-full flex items-start gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 transition-colors">
                <span className="w-9 h-9 shrink-0 rounded-lg bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 flex items-center justify-center"><Icon className="w-4 h-4" aria-hidden="true" /></span>
                <span className="min-w-0">
                  <span className="text-sm font-semibold text-slate-900 dark:text-white inline-flex items-center gap-1">{label}<ExternalLink className="w-3 h-3 text-slate-400" aria-hidden="true" /></span>
                  <span className="block text-xs text-slate-600 dark:text-slate-400">{desc}</span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      </Card>

      <Card>
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">Why it helps IT students</h2>
        <ul className="mt-3 grid sm:grid-cols-3 gap-3">
          {FOR_STUDENTS.map(([Icon, title, desc]) => (
            <li key={title} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60">
              <p className="font-semibold text-sm text-slate-900 dark:text-white flex items-center gap-2"><Icon className="w-4 h-4 text-emerald-600" aria-hidden="true" />{title}</p>
              <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">{desc}</p>
            </li>
          ))}
        </ul>
        <p className="text-sm text-slate-700 dark:text-slate-300 mt-4">
          <span className="font-semibold">Good with NSCT: </span>
          after your NSCT, use INDUS Tech Connect to fill skill gaps with trainings and to apply for internships and jobs.
        </p>
      </Card>

      <Card>
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">Who it is for</h2>
        <div className="mt-2 flex flex-wrap gap-2">
          {STAKEHOLDERS.map((s) => <span key={s} className="text-xs font-semibold px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300">{s}</span>)}
        </div>
        <p className="text-xs text-slate-500 mt-4">
          INDUS Tech Connect is run by the Pakistan Software Export Board (PSEB), not by NexStep. Source: <a href={INDUS_URL} {...ext} className="text-emerald-700 dark:text-emerald-400 hover:underline">industechconnect.pk</a>.
        </p>
      </Card>
    </div>
  );
}
