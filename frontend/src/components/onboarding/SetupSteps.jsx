import React from 'react';
import { Check, GraduationCap, ListChecks, UserRound } from 'lucide-react';

/**
 * First-time setup order for students. The server sends profile.setupStage:
 *   class → onboarding → riasec → done
 * Until it is 'done', only the page for the current step (and the steps before it) can be opened.
 */
export const SETUP_STEPS = [
  { stage: 'class', path: '/role-select', icon: GraduationCap, en: 'Choose your class', ur: 'اپنی جماعت منتخب کریں' },
  { stage: 'onboarding', path: '/onboarding', icon: UserRound, en: 'Complete your profile', ur: 'اپنی پروفائل مکمل کریں' },
  { stage: 'riasec', path: '/quiz', icon: ListChecks, en: 'Take the RIASEC quiz', ur: 'RIASEC کوئز دیں' },
];
const ORDER = ['class', 'onboarding', 'riasec', 'done'];

/** Page a student at this stage is sent to. */
export const setupPathFor = (stage) => SETUP_STEPS.find((s) => s.stage === stage)?.path || '/dashboard';

/** Pages open at any stage: public pages, sign-in, help and pricing. */
const ALWAYS_OPEN = new Set(['/', '/auth', '/login', '/register', '/forgot-password', '/reset-password', '/sso-callback', '/auth/sso-callback',
  '/about', '/privacy', '/terms', '/contact', '/help-center', '/pricing']);

/** Can a student at `stage` open `path`? Earlier steps stay open so they can be changed. */
export function setupAllows(stage, path) {
  if (!stage || stage === 'done' || ALWAYS_OPEN.has(path)) return true;
  const at = ORDER.indexOf(stage);
  return SETUP_STEPS.some((s) => s.path === path && ORDER.indexOf(s.stage) <= at);
}

export function SetupSteps({ stage, lang = 'en', onNavigate }) {
  if (!stage || stage === 'done') return null;
  const ur = lang === 'ur';
  const at = ORDER.indexOf(stage);
  return (
    <nav aria-label={ur ? 'ابتدائی سیٹ اپ' : 'Getting started'} className="mb-5 rounded-2xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/30 p-3 sm:p-4">
      <p className="text-xs sm:text-sm font-semibold text-emerald-800 dark:text-emerald-300">
        {ur ? 'باقی صفحات کھولنے کے لیے یہ تین قدم ترتیب سے مکمل کریں۔' : 'Finish these three steps in order to unlock the rest of NexStep.'}
      </p>
      <ol className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-2">
        {SETUP_STEPS.map((s, i) => {
          const idx = ORDER.indexOf(s.stage);
          const done = idx < at;
          const current = idx === at;
          const Icon = done ? Check : s.icon;
          const open = idx <= at;
          return (
            <li key={s.stage}>
              <button type="button" disabled={!open} onClick={() => open && onNavigate?.(s.path)} aria-current={current ? 'step' : undefined}
                className={`w-full flex items-center gap-2 rounded-xl px-3 py-2 text-left text-xs sm:text-sm font-semibold transition-colors ${
                  current ? 'bg-emerald-600 text-white shadow-sm'
                    : done ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/40'
                      : 'bg-white/60 dark:bg-slate-900/40 text-slate-400 cursor-not-allowed'}`}>
                <span className={`w-6 h-6 rounded-full grid place-items-center shrink-0 ${current ? 'bg-white/20' : done ? 'bg-emerald-100 dark:bg-emerald-900' : 'bg-slate-100 dark:bg-slate-800'}`}>
                  <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                </span>
                <span>{i + 1}. {ur ? s.ur : s.en}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
