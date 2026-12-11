import React from 'react';
import {
  BookOpen, Briefcase, CheckCircle2, ExternalLink, GraduationCap, RotateCcw, Search, Sparkles, Target, XCircle,
} from 'lucide-react';

/**
 * What a CV matches: the skills and role keywords read from it, then jobs (title and skills), careers,
 * degrees to study next, missing skills and courses for them. Used by CV Match and the Resume Builder.
 */
function Card({ children, className = '' }) {
  return <div className={`ns-card p-5 ${className}`}>{children}</div>;
}

function Chips({ items, tone = 'green' }) {
  const cls = tone === 'green'
    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300'
    : tone === 'amber'
      ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300'
      : 'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-200';
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map((s) => <span key={s} className={`text-xs font-semibold px-2.5 py-1 rounded-full ${cls}`}>{s}</span>)}
    </div>
  );
}

export function CvResults({ result, onReset, resetLabel = 'Read another CV', title = 'What we found in your CV' }) {
  return (
    <div className="space-y-5">

          <Card>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">{title}</h2>
                <p className="text-xs text-slate-500">{result.words} words read · {result.method}</p>
              </div>
              {onReset && <button type="button" onClick={onReset} className="ns-btn ns-btn-ghost px-4 py-2 rounded-xl text-sm inline-flex items-center gap-1.5"><RotateCcw className="w-4 h-4" />{resetLabel}</button>}
            </div>
            <div className="mt-4 grid md:grid-cols-3 gap-4">
              <div className="md:col-span-2">
                <p className="text-sm font-semibold text-slate-900 dark:text-white mb-2 flex items-center gap-1.5"><Sparkles className="w-4 h-4 text-emerald-600" />Skills ({result.skills.length})</p>
                {result.skills.length ? <Chips items={result.skills} /> : <p className="text-sm text-slate-500">No known skills found. Add a clear “Skills” section to your CV.</p>}
            {result.roleKeywords?.length > 0 && (
              <>
                <p className="text-sm font-semibold text-slate-900 dark:text-white mt-4 mb-2 flex items-center gap-1.5"><Search className="w-4 h-4 text-emerald-600" />Role keywords</p>
                <Chips items={result.roleKeywords} tone="plain" />
              </>
            )}
              </div>
              <div className="space-y-3">
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-1.5"><Briefcase className="w-4 h-4 text-emerald-600" />Experience</p>
                  <p className="text-sm text-slate-700 dark:text-slate-300">{result.experience.years ? `About ${result.experience.years} year${result.experience.years === 1 ? '' : 's'}` : 'No work years found'}</p>
                  {result.experience.roles.slice(0, 3).map((r) => <p key={r} className="text-xs text-slate-500 truncate">{r}</p>)}
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-1.5"><GraduationCap className="w-4 h-4 text-emerald-600" />Education</p>
                  {result.education.length ? result.education.slice(0, 3).map((e) => (
                    <p key={e.line} className="text-xs text-slate-600 dark:text-slate-400">{[e.degree, e.institution, e.year].filter(Boolean).join(' · ') || e.line}</p>
                  )) : <p className="text-sm text-slate-500">No education lines found</p>}
                </div>
              </div>
            </div>
          </Card>

          <Card>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2"><Briefcase className="w-5 h-5 text-emerald-600" />Jobs that match your CV</h2>
            <p className="text-xs text-slate-500 mt-0.5">Score = Skill 50% + Experience 30% + Education 20%.</p>
            {result.jobs.length === 0 ? <p className="text-sm text-slate-500 mt-3">No job in NexStep matches these skills yet.</p> : (
              <ul className="mt-3 space-y-3">
                {result.jobs.map((j) => (
                  <li key={j.id} className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900 dark:text-white">{j.title}{j.isSample && <span className="ml-2 text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300">Sample</span>}</p>
                        <p className="text-xs text-slate-500">{[j.company, j.city, j.type, j.experience].filter(Boolean).join(' · ')}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-2xl font-bold text-emerald-700 dark:text-emerald-400">{j.score.overall}%</p>
                        <p className="text-[11px] text-slate-500">Skill {j.score.skill} · Exp {j.score.experience} · Edu {j.score.education}</p>
                      </div>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs">
                      {j.titleMatch?.length > 0 && <span className="text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1"><Target className="w-3.5 h-3.5" />Title matches your CV: {j.titleMatch.join(', ')}</span>}
                {j.score.matched.length > 0 && <span className="text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1"><CheckCircle2 className="w-3.5 h-3.5" />{j.score.matched.join(', ')}</span>}
                      {j.score.missing.length > 0 && <span className="text-amber-700 dark:text-amber-400 inline-flex items-center gap-1"><XCircle className="w-3.5 h-3.5" />Missing: {j.score.missing.join(', ')}</span>}
                    </div>
                    <a href={j.applyUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-emerald-700 dark:text-emerald-400 hover:underline">Apply <ExternalLink className="w-3.5 h-3.5" /></a>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <div className="grid lg:grid-cols-2 gap-5">
            <Card>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2"><Target className="w-5 h-5 text-emerald-600" />Careers that fit</h2>
              {result.careers.length === 0 ? <p className="text-sm text-slate-500 mt-3">No career matches yet.</p> : (
                <ul className="mt-3 space-y-3">
                  {result.careers.map((c) => (
                    <li key={c.id}>
                      <div className="flex justify-between text-sm"><span className="font-semibold text-slate-900 dark:text-white">{c.title}</span><span className="text-slate-500">{c.fit}%</span></div>
                      <div className="h-2 mt-1 rounded bg-slate-100 dark:bg-slate-800 overflow-hidden"><div className="h-full bg-emerald-500 rounded" style={{ width: `${c.fit}%` }} /></div>
                      <p className="text-xs text-slate-500 mt-1">{[c.titleMatch?.length ? `Your roles: ${c.titleMatch.join(', ')}` : '', c.matched.length ? `You have: ${c.matched.join(', ')}` : ''].filter(Boolean).join(' · ')}</p>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
            <Card>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2"><BookOpen className="w-5 h-5 text-emerald-600" />Skills to add, and courses for them</h2>
              {result.missingSkills.length > 0 ? <div className="mt-3"><Chips items={result.missingSkills} tone="amber" /></div> : <p className="text-sm text-slate-500 mt-3">No missing skills for your best matches.</p>}
              <ul className="mt-4 space-y-2">
                {result.courses.map((c) => (
                  <li key={c.id}>
                    <a href={c.url} target="_blank" rel="noopener noreferrer" className="block p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 hover:bg-emerald-50 dark:hover:bg-emerald-900/20">
                      <span className="text-sm font-semibold text-slate-900 dark:text-white inline-flex items-center gap-1">{c.title}<ExternalLink className="w-3 h-3 text-slate-400" /></span>
                      <span className="block text-xs text-slate-500">{[c.provider, c.price].filter(Boolean).join(' · ')} · Teaches {c.teaches.join(', ')}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </Card>
          </div>

      {result.degrees?.length > 0 && (
        <Card>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2"><GraduationCap className="w-5 h-5 text-emerald-600" />Degrees that build on your CV</h2>
          <p className="text-xs text-slate-500 mt-0.5">From the words, subjects and roles in your CV. Compare them on the Degree to Career page.</p>
          <ul className="mt-3 grid sm:grid-cols-2 gap-3">
            {result.degrees.map((d) => (
              <li key={d.id} className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                <p className="font-semibold text-slate-900 dark:text-white">{d.name}</p>
                <p className="text-xs text-slate-500">{d.field}</p>
                <ul className="mt-2 space-y-0.5">{d.reasons.map((r) => <li key={r} className="text-xs text-slate-700 dark:text-slate-300">• {r}</li>)}</ul>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}

export default CvResults;
