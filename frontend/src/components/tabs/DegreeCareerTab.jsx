/**
 * Degree to Career: compare degrees side by side (degree facts only), then see the jobs
 * each chosen degree's field leads to. Degrees and careers come from the API (data/catalog.js); the
 * jobs, salary bands and hiring sectors come from each degree's linked career field.
 * Careers themselves are compared on the Career Comparison page, not here.
 */
import React, { useMemo, useState } from 'react';
import {
  Briefcase, TrendingUp, Search, GraduationCap, DollarSign, ArrowRightLeft, Grid,
  BookOpen, Plus, X, Building2, Target, Sparkles, CheckCircle2,
} from 'lucide-react';
import { useCareers, useDegrees } from '../../data/catalog.js';
import {
  degreeFields, sortDegrees, degreeOutcomes, matchDegree, degreesForTarget, recommendDegrees,
} from '../../utils/degreeMatch.js';
import { SampleDataNotice } from '../common/SearchableSelect.jsx';
import { trackCareerSearch, trackUsage } from '../../utils/usageTracker.js';

const MAX_COMPARE = 4;

/** Rows of the comparison table: degree facts only. */
const COMPARE_ROWS = [
  { key: 'field', label: 'Field', get: (d) => d.field },
  { key: 'duration', label: 'Duration', get: (d) => d.duration },
  { key: 'creditHours', label: 'Credit hours', get: (d) => d.creditHours },
  { key: 'eligibility', label: 'Who can apply', get: (d) => d.eligibility },
  { key: 'entryTests', label: 'Entry tests', get: (d) => d.entryTests.join(', ') },
  { key: 'fee', label: 'Fee per year (PKR, approx.)', get: (d) => d.feePerYearPkr },
  { key: 'accreditation', label: 'Accreditation', get: (d) => d.accreditation },
  { key: 'difficulty', label: 'Admission difficulty', get: (d) => d.difficulty, bar: true },
  { key: 'coreSubjects', label: 'Core subjects', get: (d) => d.coreSubjects.join(', ') },
  { key: 'topUniversities', label: 'Where to study', get: (d) => d.topUniversities.join(', ') },
];

/** Degrees, careers and fields from the API, shared with every part of this page. */
const Cat = React.createContext({ degrees: [], careers: [], fields: [], outcomes: null });
const useCat = () => React.useContext(Cat);
const findDegree = (list, id) => list.find((d) => d.id === id);

function demandBadge(level) {
  if (level === 'Very High' || level === 'High') return 'ns-badge-success';
  if (level === 'Medium') return 'ns-badge-warning';
  return 'ns-badge-subtle';
}

function DegreeSelect({ value, onChange, taken, label, allowEmpty }) {
  const { degrees: DEGREES, fields: DEGREE_FIELDS } = useCat();
  return (
    <label className="block min-w-0">
      <span className="text-[11px] font-black uppercase tracking-wider text-slate-400">{label}</span>
      <select
        value={value || ''}
        onChange={(e) => onChange(e.target.value || null)}
        className="ns-input mt-1"
        aria-label={label}
      >
        {allowEmpty && <option value="">— Add a degree —</option>}
        {DEGREE_FIELDS.map((field) => (
          <optgroup key={field} label={field}>
            {DEGREES.filter((d) => d.field === field).map((d) => (
              <option key={d.id} value={d.id} disabled={d.id !== value && taken.includes(d.id)}>{d.name}</option>
            ))}
          </optgroup>
        ))}
      </select>
    </label>
  );
}

function DifficultyBar({ value }) {
  return (
    <div className="flex items-center gap-2" aria-label={`Admission difficulty ${value} out of 10`}>
      <div className="h-2 w-24 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
        <div className="h-full bg-emerald-500" style={{ width: `${value * 10}%` }} />
      </div>
      <span className="text-xs font-bold text-slate-700 dark:text-slate-200">{value}/10</span>
    </div>
  );
}

/** One card per field among the chosen degrees: the jobs that field leads to. */
function FieldJobs({ degrees, lang }) {
  const { careers: CAREERS_DATA } = useCat();
  const groups = [];
  for (const d of degrees) {
    // One card per job list: degrees linked to the same career share one; others get their own.
    const key = d.careerId || d.id;
    const g = groups.find((x) => x.key === key);
    if (g) g.degrees.push(d);
    else groups.push({ key, field: d.field, degrees: [d], outcomes: degreeOutcomes(d, CAREERS_DATA) });
  }
  return (
    <section className="space-y-3">
      <div>
        <h2 className="text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
          <Briefcase className="w-5 h-5 text-emerald-600" />
          {lang === 'ur' ? 'اس شعبے میں ملازمتیں' : 'Jobs in each field'}
        </h2>
        <p className="text-xs text-slate-500 mt-1">Suggested jobs for the field of each degree you are comparing.</p>
      </div>
      <div className={`grid gap-4 ${groups.length > 1 ? 'md:grid-cols-2' : ''} ${groups.length > 2 ? 'xl:grid-cols-3' : ''}`}>
        {groups.map(({ key, field, degrees: ds, outcomes: o }) => (
          <article key={key} className="ns-card p-5 space-y-3 min-w-0">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="font-bold text-slate-900 dark:text-white">{field}</h3>
                <p className="text-[11px] text-emerald-700 dark:text-emerald-400 font-bold mt-0.5">
                  After: {ds.map((d) => d.name).join(' · ')}
                </p>
              </div>
              <span className={`ns-badge shrink-0 ${demandBadge(o.demandLevel)}`}>
                <TrendingUp className="w-3 h-3" />{o.demandLevel} demand
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {o.jobs.map((j) => <span key={j} className="ns-badge ns-badge-subtle">{j}</span>)}
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3 space-y-2 text-xs">
              <p className="flex items-start gap-1.5 text-slate-600 dark:text-slate-300">
                <DollarSign className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                <span><strong className="text-slate-800 dark:text-slate-100">Salary (entry → mid → senior):</strong> {o.salary}</span>
              </p>
              {o.hiringSectors.length > 0 && (
                <p className="flex items-start gap-1.5 text-slate-600 dark:text-slate-300">
                  <Building2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                  <span><strong className="text-slate-800 dark:text-slate-100">Who hires:</strong> {o.hiringSectors.join(' · ')}</span>
                </p>
              )}
              {o.growth && <p className="text-slate-500 dark:text-slate-400">Outlook: {o.growth}</p>}
              {o.postgraduate.length > 0 && (
                <p className="text-slate-500 dark:text-slate-400">Further study: {o.postgraduate.map((p) => p.degree).join(' · ')}</p>
              )}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

function CompareView({ picked, setPicked, lang }) {
  const { degrees: DEGREES } = useCat();
  const byId = (id) => findDegree(DEGREES, id);
  const degrees = picked.map(byId).filter(Boolean);
  const setSlot = (i, id) => {
    const next = [...picked];
    if (id) next[i] = id; else next.splice(i, 1);
    setPicked(next);
    if (id) trackUsage('career_search', id, byId(id)?.name);
  };
  return (
    <div className="space-y-6">
      <section className="ns-card p-5 sm:p-6 space-y-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {picked.map((id, i) => (
            <div key={`slot-${i}`} className="relative">
              <DegreeSelect label={`Degree ${i + 1}`} value={id} taken={picked} onChange={(v) => setSlot(i, v)} allowEmpty={i >= 2} />
              {picked.length > 2 && (
                <button type="button" onClick={() => setSlot(i, null)} className="absolute top-0 right-0 text-slate-400 hover:text-rose-500" aria-label={`Remove degree ${i + 1}`}>
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          ))}
          {picked.length < MAX_COMPARE && (
            <button
              type="button"
              onClick={() => setPicked([...picked, DEGREES.find((d) => !picked.includes(d.id)).id])}
              className="ns-btn ns-btn-secondary ns-btn-sm self-end inline-flex items-center justify-center gap-1.5"
            >
              <Plus className="w-4 h-4" /> Add another degree
            </button>
          )}
        </div>

        <div className="overflow-x-auto -mx-1">
          <table className="w-full min-w-[640px] text-sm border-separate border-spacing-0">
            <thead>
              <tr>
                <th className="text-left text-[11px] font-black uppercase tracking-wider text-slate-400 p-2 w-40">Degree</th>
                {degrees.map((d) => (
                  <th key={d.id} className="text-left p-2 align-bottom">
                    <span className="font-black text-slate-900 dark:text-white">{lang === 'ur' ? d.nameUr : d.name}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {COMPARE_ROWS.map((row) => (
                <tr key={row.key}>
                  <th scope="row" className="text-left align-top text-xs font-bold text-slate-500 dark:text-slate-400 p-2 border-t border-slate-100 dark:border-slate-800">{row.label}</th>
                  {degrees.map((d) => (
                    <td key={d.id} className="align-top p-2 border-t border-slate-100 dark:border-slate-800 text-slate-700 dark:text-slate-200 text-xs leading-relaxed">
                      {row.bar ? <DifficultyBar value={row.get(d)} /> : row.get(d)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <FieldJobs degrees={degrees} lang={lang} />
    </div>
  );
}

/** Every degree in one table, so all of them can be compared at once. */
const SORTS = {
  field: () => 0, // the list is already in field order
  name: (a, b) => a.name.localeCompare(b.name),
  difficulty: (a, b) => b.difficulty - a.difficulty,
  easiest: (a, b) => a.difficulty - b.difficulty,
  duration: (a, b) => parseFloat(a.duration) - parseFloat(b.duration),
};

function DirectoryView({ lang, picked, onCompare }) {
  const { degrees: DEGREES, careers: CAREERS_DATA, fields: DEGREE_FIELDS } = useCat();
  const [search, setSearch] = useState('');
  const [field, setField] = useState('');
  const [sort, setSort] = useState('field');
  const q = search.trim().toLowerCase();
  const rows = DEGREES.map((d) => ({ d, o: degreeOutcomes(d, CAREERS_DATA) })).filter(({ d, o }) => {
    if (field && d.field !== field) return false;
    if (!q) return true;
    return `${d.name} ${d.field} ${d.eligibility} ${d.entryTests.join(' ')} ${d.topUniversities.join(' ')} ${o.jobs.join(' ')}`.toLowerCase().includes(q)
      || d.nameUr.includes(search.trim());
  }).sort((a, b) => SORTS[sort](a.d, b.d));

  return (
    <div className="space-y-4">
      <div className="ns-card p-4 grid gap-3 md:grid-cols-[1fr_220px_180px]">
        <div className="relative">
          <Search className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" aria-hidden="true" />
          <input
            type="text"
            role="searchbox"
            aria-label="Search degrees by name, job, test or university"
            value={search}
            onChange={(e) => { setSearch(e.target.value); trackCareerSearch(e.target.value); }}
            placeholder="Search a degree, job, entry test or university..."
            className="ns-input pl-11"
          />
        </div>
        <select value={field} onChange={(e) => setField(e.target.value)} className="ns-input" aria-label="Filter by field">
          <option value="">All fields ({DEGREES.length} degrees)</option>
          {DEGREE_FIELDS.map((f) => <option key={f} value={f}>{f}</option>)}
        </select>
        <select value={sort} onChange={(e) => setSort(e.target.value)} className="ns-input" aria-label="Sort degrees">
          <option value="field">Sort: by field</option>
          <option value="name">Sort: A–Z</option>
          <option value="difficulty">Sort: hardest admission</option>
          <option value="easiest">Sort: easiest admission</option>
          <option value="duration">Sort: shortest first</option>
        </select>
      </div>

      {rows.length === 0 ? (
        <div className="ns-empty">
          <div className="ns-empty-icon"><GraduationCap className="w-9 h-9" strokeWidth={1.8} /></div>
          <h3 className="ns-empty-title">No matching degrees</h3>
          <p className="ns-empty-desc">Try a broader word like "engineering", "medical" or "business", or clear the filters.</p>
          <div className="ns-empty-actions">
            <button onClick={() => { setSearch(''); setField(''); }} className="ns-btn ns-btn-secondary ns-btn-sm">Clear filters</button>
          </div>
        </div>
      ) : (
        <section className="ns-card p-0 overflow-hidden">
          <p className="px-4 pt-3 text-xs text-slate-500">Showing {rows.length} of {DEGREES.length} degrees. Tick up to {MAX_COMPARE} to compare them side by side.</p>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1100px] text-xs border-separate border-spacing-0">
              <thead className="bg-slate-50 dark:bg-slate-800/60">
                <tr>
                  {['', 'Degree', 'Duration', 'Who can apply', 'Entry tests', 'Fee / year (PKR)', 'Admission', 'Jobs in this field', 'Salary'].map((h) => (
                    <th key={h} scope="col" className="text-left font-black uppercase tracking-wider text-[10px] text-slate-400 px-3 py-2">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map(({ d, o }) => {
                  const on = picked.includes(d.id);
                  const full = !on && picked.length >= MAX_COMPARE;
                  return (
                    <tr key={d.id} className={on ? 'bg-emerald-50/60 dark:bg-emerald-950/20' : ''}>
                      <td className="px-3 py-2 border-t border-slate-100 dark:border-slate-800 align-top">
                        <input type="checkbox" checked={on} disabled={full} onChange={() => onCompare(d.id)}
                          aria-label={`Compare ${d.name}`} title={full ? `You can compare up to ${MAX_COMPARE} degrees` : 'Add to comparison'}
                          className="w-4 h-4 accent-emerald-600" />
                      </td>
                      <td className="px-3 py-2 border-t border-slate-100 dark:border-slate-800 align-top min-w-[190px]">
                        <span className="font-bold text-slate-900 dark:text-white block">{lang === 'ur' ? d.nameUr : d.name}</span>
                        <span className="text-[10px] text-emerald-700 dark:text-emerald-400 font-bold">{d.field}</span>
                      </td>
                      <td className="px-3 py-2 border-t border-slate-100 dark:border-slate-800 align-top text-slate-600 dark:text-slate-300">{d.duration}</td>
                      <td className="px-3 py-2 border-t border-slate-100 dark:border-slate-800 align-top text-slate-600 dark:text-slate-300 max-w-[200px]">{d.eligibility}</td>
                      <td className="px-3 py-2 border-t border-slate-100 dark:border-slate-800 align-top text-slate-600 dark:text-slate-300">{d.entryTests.join(', ')}</td>
                      <td className="px-3 py-2 border-t border-slate-100 dark:border-slate-800 align-top text-slate-600 dark:text-slate-300 max-w-[170px]">{d.feePerYearPkr}</td>
                      <td className="px-3 py-2 border-t border-slate-100 dark:border-slate-800 align-top"><DifficultyBar value={d.difficulty} /></td>
                      <td className="px-3 py-2 border-t border-slate-100 dark:border-slate-800 align-top text-slate-600 dark:text-slate-300 max-w-[220px]">{o.jobs.slice(0, 3).join(', ')}</td>
                      <td className="px-3 py-2 border-t border-slate-100 dark:border-slate-800 align-top text-slate-600 dark:text-slate-300 max-w-[180px]">{o.salary}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}

/**
 * The student's target first: the degrees that lead to it and the jobs in that field.
 * Beside it, as side support, other degrees that fit their interest (RIASEC), marks and stream.
 */
function TargetPanel({ profile, targetDegrees, onCompare, onNavigate, lang }) {
  const { degrees: DEGREES, careers: CAREERS_DATA } = useCat();
  const target = String(profile?.targetCareer || '').trim();
  const others = recommendDegrees(profile, DEGREES, { exclude: targetDegrees.map((d) => d.id), limit: 4, related: targetDegrees });
  const hasQuiz = Boolean(profile?.topRiasecCluster);
  const hasMarks = Number(profile?.marks?.fscPct) > 0 || Number(profile?.marks?.matricPct) > 0;
  return (
    <section className="grid gap-4 lg:grid-cols-3">
      <div className="ns-card p-5 sm:p-6 space-y-4 lg:col-span-2 min-w-0">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center shrink-0"><Target className="w-5 h-5" /></div>
          <div className="min-w-0">
            <p className="text-[11px] font-black uppercase tracking-wider text-slate-400">{lang === 'ur' ? 'آپ کا ہدف' : 'Your target'}</p>
            <h2 className="text-lg font-black text-slate-900 dark:text-white truncate">{target || 'No target career set yet'}</h2>
          </div>
        </div>
        {!target ? (
          <div className="text-sm text-slate-600 dark:text-slate-300 space-y-3">
            <p>Set a target career (for example "Doctor", "Software Engineer" or "Chartered Accountant") and this page will show the degrees that lead to it first.</p>
            {onNavigate && <button type="button" onClick={() => onNavigate('settings')} className="ns-btn ns-btn-primary ns-btn-sm">Set my target career</button>}
          </div>
        ) : targetDegrees.length === 0 ? (
          <p className="text-sm text-slate-600 dark:text-slate-300">
            We could not link "{target}" to a degree in our list yet. Try a common job title in Settings, or use the comparison below. The degrees on the right still fit your interests and marks.
          </p>
        ) : (
          <>
            <p className="text-xs text-slate-500">Degrees that lead to this target, and the jobs in that field:</p>
            <div className="grid gap-3 md:grid-cols-2">
              {targetDegrees.map((d) => {
                const o = degreeOutcomes(d, CAREERS_DATA);
                return (
                  <article key={d.id} className="rounded-xl border border-emerald-500/30 bg-emerald-50/40 dark:bg-emerald-950/20 p-4 space-y-2 min-w-0">
                    <h3 className="font-bold text-slate-900 dark:text-white">{lang === 'ur' ? d.nameUr : d.name}</h3>
                    <p className="text-[11px] text-emerald-700 dark:text-emerald-400 font-bold">{d.field} · {d.duration} · {d.entryTests.join(', ')}</p>
                    <div className="flex flex-wrap gap-1.5">
                      {o.jobs.slice(0, 5).map((j) => <span key={j} className="ns-badge ns-badge-subtle">{j}</span>)}
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300"><strong>Salary:</strong> {o.salary}</p>
                  </article>
                );
              })}
            </div>
            {targetDegrees.length > 1 && (
              <button type="button" onClick={() => onCompare(targetDegrees.map((d) => d.id))} className="ns-btn ns-btn-secondary ns-btn-sm inline-flex items-center gap-1.5">
                <ArrowRightLeft className="w-4 h-4" /> Compare these degrees
              </button>
            )}
          </>
        )}
      </div>

      <aside className="ns-card p-5 space-y-3 min-w-0" aria-label="Other degrees that fit you">
        <div>
          <h2 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5"><Sparkles className="w-4 h-4 text-emerald-600" />{target ? 'Other degrees that fit you' : 'Degrees that fit you'}</h2>
          <p className="text-[11px] text-slate-500 mt-0.5">Matched to your interests (RIASEC), marks and stream.</p>
        </div>
        {others.map(({ degree: d, score, reasons }) => (
          <button key={d.id} type="button" onClick={() => onCompare([...targetDegrees.map((t) => t.id).slice(0, 2), d.id])}
            className="w-full text-left rounded-xl border border-slate-200 dark:border-slate-700 p-3 hover:border-emerald-400 transition-colors">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-sm text-slate-900 dark:text-white">{d.name}</span>
              <span className="ns-badge ns-badge-success shrink-0">{score}% fit</span>
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5">{d.field}</p>
            <ul className="mt-1 space-y-0.5">
              {reasons.map((r) => <li key={r} className="text-[11px] text-slate-600 dark:text-slate-300 flex gap-1"><CheckCircle2 className="w-3 h-3 text-emerald-500 shrink-0 mt-0.5" />{r}</li>)}
            </ul>
          </button>
        ))}
        {(!hasQuiz || !hasMarks) && (
          <p className="text-[11px] text-amber-700 dark:text-amber-400">
            {!hasQuiz ? 'Take the interest quiz' : 'Add your Matric / Inter marks in Settings'} for a closer match.
          </p>
        )}
      </aside>
    </section>
  );
}

function AfterYourDegree() {
  const { outcomes } = useCat();
  const FREE_CERTS = outcomes?.certifications || [];
  const GENERAL_POSTGRAD = outcomes?.postgraduateOptions || [];
  if (!FREE_CERTS.length && !GENERAL_POSTGRAD.length) return null;
  return (
    <section className="ns-card p-5 sm:p-6 grid gap-5 md:grid-cols-2">
      <div>
        <h2 className="text-sm font-bold text-slate-900 dark:text-white">Free certificates for any field</h2>
        <ul className="mt-2 space-y-1 text-sm">
          {FREE_CERTS.map((cert) => (
            <li key={cert.provider}>
              <a className="text-emerald-700 dark:text-emerald-400 font-semibold" href={cert.url} target="_blank" rel="noreferrer">{cert.provider}</a>
              <span className="text-slate-600 dark:text-slate-300"> — {cert.title}</span>
            </li>
          ))}
        </ul>
      </div>
      <div>
        <h2 className="text-sm font-bold text-slate-900 dark:text-white">After a bachelor degree</h2>
        <div className="mt-2 space-y-2">
          {GENERAL_POSTGRAD.map((p) => (
            <p key={p.degree} className="text-xs text-slate-600 dark:text-slate-300">
              <strong className="text-slate-900 dark:text-white">{p.degree}</strong> — {p.note}. Test: {p.test}
            </p>
          ))}
        </div>
      </div>
    </section>
  );
}

export function DegreeCareerTab({ profile, lang, onNavigate }) {
  const degreeList = useDegrees();
  const careerList = useCareers();
  const [outcomes, setOutcomes] = useState(null);
  React.useEffect(() => {
    let alive = true;
    fetch('/api/degree-outcomes').then((r) => (r.ok ? r.json() : null)).then((d) => { if (alive) setOutcomes(d); }).catch(() => {});
    return () => { alive = false; };
  }, []);
  const DEGREES = useMemo(() => sortDegrees(degreeList.data), [degreeList.data]);
  const CAREERS_DATA = careerList.data;
  const catalog = useMemo(() => ({ degrees: DEGREES, careers: CAREERS_DATA, fields: degreeFields(DEGREES), outcomes }), [DEGREES, CAREERS_DATA, outcomes]);
  const DEGREE_FIELDS = catalog.fields;
  const [viewMode, setViewMode] = useState('compare');
  const targetDegrees = useMemo(() => degreesForTarget(profile?.targetCareer, CAREERS_DATA, DEGREES), [profile?.targetCareer, CAREERS_DATA, DEGREES]);
  // Start with the target's degrees, then the student's own degree, else two common choices.
  const initial = useMemo(() => {
    const mine = matchDegree([
      profile?.education?.program, profile?.education?.degree, profile?.education?.stream, profile?.preferredStream,
    ].filter(Boolean).join(' '), DEGREES);
    // ...then the closest side degree, so the first comparison is target vs. best alternative.
    const side = recommendDegrees(profile, DEGREES, { exclude: targetDegrees.map((d) => d.id), related: targetDegrees, limit: 1 })[0]?.degree.id;
    const start = [...targetDegrees.map((d) => d.id), mine, side, ...DEGREES.map((d) => d.id)].filter(Boolean);
    return [...new Set(start)].slice(0, 2);
  }, [targetDegrees, profile, DEGREES]);
  const [picked, setPicked] = useState(initial);
  // The profile can arrive after the first render: follow it until the student picks something.
  const [touched, setTouched] = useState(false);
  React.useEffect(() => { if (!touched) setPicked(initial); }, [initial, touched]);
  const choose = (ids) => { setTouched(true); setPicked(ids); };

  const openInCompare = (ids) => {
    const list = Array.isArray(ids) ? ids : [ids];
    choose([...new Set([...list, ...picked])].slice(0, MAX_COMPARE));
    setViewMode('compare');
    document.getElementById('degree-compare')?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
  };

  // Tick / untick a degree in the all-degrees table (at least one stays picked).
  const toggleDegree = (id) => {
    if (picked.includes(id)) { if (picked.length > 1) choose(picked.filter((x) => x !== id)); }
    else if (picked.length < MAX_COMPARE) choose([...picked, id]);
  };

  const tabClass = (on) => `px-4 py-2 rounded-xl text-xs font-bold transition-all inline-flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
    on ? 'bg-white dark:bg-slate-700 text-emerald-700 dark:text-emerald-400 shadow-xs' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'}`;

  if (degreeList.loading || degreeList.error || !DEGREES.length) {
    return (
      <div className="ns-page-wrapper min-w-0">
        <div className="ns-card p-8 text-center" role={degreeList.loading ? 'status' : 'alert'}>
          <GraduationCap className="w-8 h-8 mx-auto text-emerald-600" aria-hidden="true" />
          <p className="mt-3 text-sm font-semibold text-[var(--ns-text)]">
            {degreeList.loading ? 'Loading degrees…' : degreeList.error || 'No degrees are listed yet.'}
          </p>
        </div>
      </div>
    );
  }

  return (
    <Cat.Provider value={catalog}>
    <div className="ns-page-wrapper space-y-6 min-w-0">
      <SampleDataNotice lang={lang} />
      <div className="relative overflow-hidden ns-card p-6 sm:p-8">
        <div className="absolute top-0 right-0 w-80 h-80 bg-emerald-400/10 rounded-full blur-3xl ns-accent-glow-right" aria-hidden="true" />
        <div className="relative z-10 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
          <div className="flex items-start gap-4 min-w-0">
            <div className="w-14 h-14 rounded-2xl bg-emerald-500 text-slate-950 flex items-center justify-center shrink-0 shadow-lg">
              <GraduationCap className="w-7 h-7" strokeWidth={2.25} />
            </div>
            <div className="min-w-0 space-y-1.5 max-w-2xl">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 text-[11px] font-bold">
                <BookOpen className="w-3.5 h-3.5" />
                <span>{DEGREES.length} degrees • {DEGREE_FIELDS.length} fields</span>
              </div>
              <h1 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
                {lang === 'ur' ? 'ڈگری سے کیریئر' : 'Degree to Career'}
              </h1>
              <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
                {lang === 'ur'
                  ? 'ڈگریوں کا موازنہ کریں، پھر ہر ڈگری کے شعبے میں ملازمتیں دیکھیں۔'
                  : 'Compare degrees side by side, then see the jobs each degree’s field leads to.'}
              </p>
            </div>
          </div>
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 shrink-0" role="tablist" aria-label="View mode">
            <button role="tab" aria-selected={viewMode === 'compare'} onClick={() => setViewMode('compare')} className={tabClass(viewMode === 'compare')}>
              <ArrowRightLeft className="w-4 h-4" /> Compare degrees
            </button>
            <button role="tab" aria-selected={viewMode === 'directory'} onClick={() => setViewMode('directory')} className={tabClass(viewMode === 'directory')}>
              <Grid className="w-4 h-4" /> All {DEGREES.length} degrees
            </button>
          </div>
        </div>
      </div>

      <TargetPanel profile={profile} targetDegrees={targetDegrees} onCompare={openInCompare} onNavigate={onNavigate} lang={lang} />

      <div id="degree-compare" className="scroll-mt-4" />
      {viewMode === 'compare'
        ? <CompareView picked={picked} setPicked={choose} lang={lang} />
        : (
          <>
            <div className="sticky top-2 z-20 flex justify-end">
              <button type="button" onClick={() => { setViewMode('compare'); document.getElementById('degree-compare')?.scrollIntoView?.({ behavior: 'smooth' }); }}
                className="ns-btn ns-btn-primary ns-btn-sm inline-flex items-center gap-1.5 shadow-lg">
                <ArrowRightLeft className="w-4 h-4" /> Compare {picked.length} selected
              </button>
            </div>
            <DirectoryView lang={lang} picked={picked} onCompare={toggleDegree} />
          </>
        )}

      <AfterYourDegree />
    </div>
    </Cat.Provider>
  );
}

export default DegreeCareerTab;
