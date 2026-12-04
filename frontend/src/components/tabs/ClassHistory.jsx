import React, { useEffect, useState } from 'react';
import { History, ExternalLink, Loader2 } from 'lucide-react';
import { levelLabel } from '../../config/educationLevels.js';

const KINDS = [
  { key: 'quiz_results', en: 'Interest tests', ur: 'دلچسپی ٹیسٹ' },
  { key: 'applications', en: 'Applications', ur: 'درخواستیں' },
  { key: 'bookmarks', en: 'Saved items', ur: 'محفوظ' },
  { key: 'user_skills', en: 'Skills', ur: 'مہارتیں' },
  { key: 'roadmaps', en: 'Roadmap', ur: 'روڈ میپ' },
  { key: 'user_alerts', en: 'Alerts', ur: 'الرٹس' },
  { key: 'mock_test_sessions', en: 'Mock tests', ur: 'موک ٹیسٹ' },
];

const getJson = (url) => fetch(url).then((r) => (r.ok ? r.json() : null)).catch(() => null);

/**
 * "Previous classes": work saved while the student was in an earlier class.
 * The rest of the app only shows the current class; this is the history view.
 */
export function ClassHistory({ lang = 'en' }) {
  const [history, setHistory] = useState(null);
  const [selected, setSelected] = useState(null);
  const [items, setItems] = useState(null);

  useEffect(() => {
    getJson('/api/class-history').then((d) => setHistory((d?.data || []).filter((h) => !h.current)));
  }, []);

  useEffect(() => {
    if (!selected) return;
    setItems(null);
    const q = `?class=${encodeURIComponent(selected)}`;
    Promise.all([
      getJson(`/api/quiz-results${q}`), getJson(`/api/applications${q}`), getJson(`/api/bookmarks${q}`), getJson(`/api/profile/skills${q}`),
    ]).then(([quiz, apps, marks, skills]) => setItems({
      quiz: quiz?.data || [], apps: apps?.data || [], marks: marks?.data || [], skills: skills?.data || [],
    }));
  }, [selected]);

  if (!history?.length) return null;
  const ur = lang === 'ur';

  return (
    <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
      <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white mb-1">
        <History className="w-4 h-4 text-emerald-600 dark:text-emerald-400" strokeWidth={1.75} aria-hidden="true" />
        {ur ? 'پچھلی جماعتیں' : 'Previous classes'}
      </h2>
      <p className="text-xs text-slate-500 mb-3">
        {ur ? 'پچھلی جماعت میں محفوظ کیا گیا کام یہاں محفوظ ہے۔' : 'Work you saved in an earlier class is kept here. The rest of NexStep shows your current class only.'}
      </p>

      <div className="flex flex-wrap gap-2" role="tablist" aria-label={ur ? 'پچھلی جماعت منتخب کریں' : 'Choose a previous class'}>
        {history.map((h) => {
          const total = Object.values(h.counts).reduce((a, b) => a + b, 0);
          const active = selected === h.level;
          return (
            <button key={h.level} type="button" role="tab" aria-selected={active} onClick={() => setSelected(active ? null : h.level)}
              className={`px-3 py-1.5 rounded-full text-xs font-medium border ${active ? 'bg-emerald-600 text-white border-emerald-600' : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'}`}>
              {levelLabel(h.level, lang)} · {total}
            </button>
          );
        })}
      </div>

      {selected && (
        <div className="mt-4 space-y-4">
          <div className="flex flex-wrap gap-2">
            {KINDS.filter((k) => history.find((h) => h.level === selected)?.counts[k.key]).map((k) => (
              <span key={k.key} className="ns-badge ns-badge-subtle">
                {ur ? k.ur : k.en}: {history.find((h) => h.level === selected).counts[k.key]}
              </span>
            ))}
          </div>
          {!items ? (
            <p className="text-sm text-slate-500 inline-flex items-center gap-2"><Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />{ur ? 'لوڈ ہو رہا ہے…' : 'Loading…'}</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
              {items.quiz.length > 0 && (
                <div>
                  <h3 className="font-medium text-slate-900 dark:text-white mb-1">{ur ? 'دلچسپی ٹیسٹ' : 'Interest test results'}</h3>
                  <ul className="space-y-1 text-slate-600 dark:text-slate-300">
                    {items.quiz.map((q) => <li key={q.id}><strong>{q.code}</strong> · {q.date}</li>)}
                  </ul>
                </div>
              )}
              {items.skills.length > 0 && (
                <div>
                  <h3 className="font-medium text-slate-900 dark:text-white mb-1">{ur ? 'مہارتیں' : 'Skills'}</h3>
                  <p className="text-slate-600 dark:text-slate-300">{items.skills.map((s) => s.name).join(', ')}</p>
                </div>
              )}
              {items.apps.length > 0 && (
                <div>
                  <h3 className="font-medium text-slate-900 dark:text-white mb-1">{ur ? 'درخواستیں' : 'Applications'}</h3>
                  <ul className="space-y-1 text-slate-600 dark:text-slate-300">
                    {items.apps.map((a) => (
                      <li key={a.id} className="flex items-center gap-1.5">
                        <span className="truncate">{a.title}</span><span className="text-xs text-slate-400 shrink-0">· {a.status}</span>
                        {a.officialUrl && <a href={a.officialUrl} target="_blank" rel="noopener noreferrer" aria-label={`Open ${a.title}`} className="text-emerald-600 shrink-0"><ExternalLink className="w-3.5 h-3.5" /></a>}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {items.marks.length > 0 && (
                <div>
                  <h3 className="font-medium text-slate-900 dark:text-white mb-1">{ur ? 'محفوظ' : 'Saved items'}</h3>
                  <ul className="space-y-1 text-slate-600 dark:text-slate-300">
                    {items.marks.map((b) => (
                      <li key={b.id} className="flex items-center gap-1.5">
                        <span className="truncate">{b.title}</span><span className="text-xs text-slate-400 shrink-0">· {b.type}</span>
                        {b.officialUrl && <a href={b.officialUrl} target="_blank" rel="noopener noreferrer" aria-label={`Open ${b.title}`} className="text-emerald-600 shrink-0"><ExternalLink className="w-3.5 h-3.5" /></a>}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}

export default ClassHistory;
