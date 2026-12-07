import React from 'react';
import { Check, GraduationCap, ListChecks } from 'lucide-react';

/**
 * First-time setup order for students:
 *   class → riasec → done
 * Until it is 'done', only the page for the current step (and the steps before it) can be opened.
 * The profile form (onboarding) is optional and opens with every other page once setup is done.
 */
export const SETUP_STEPS = [
  { stage: 'class', path: '/role-select', icon: GraduationCap, en: 'Choose your class', ur: 'اپنی جماعت منتخب کریں' },
  { stage: 'riasec', path: '/quiz', icon: ListChecks, en: 'Take the RIASEC quiz', ur: 'RIASEC کوئز دیں' },
];
const ORDER = ['class', 'riasec', 'done'];

/** Setup stage from the saved class and quiz result (same rule as the server). */
export function profileStage(profile) {
  if (!profile?.education?.level) return 'class';
  if (!String(profile?.topRiasecCluster || '').trim()) return 'riasec';
  return 'done';
}

/** Setup is finished once per account: remembered so later reloads never lock pages again. */
const doneKey = (userId) => `ns_setup_done_${userId}`;
export function setupDoneFor(userId) {
  try { return localStorage.getItem(doneKey(userId)) === '1'; } catch { return false; }
}
export function rememberSetupDone(userId) {
  try { localStorage.setItem(doneKey(userId), '1'); } catch { /* storage blocked: the profile still decides */ }
}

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
        {ur ? 'باقی صفحات کھولنے کے لیے پہلے اپنی جماعت منتخب کریں، پھر RIASEC کوئز دیں۔' : 'Choose your class, then take the RIASEC quiz, to unlock the rest of NexStep.'}
      </p>
      <ol className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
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
