import { useEffect, useMemo, useState } from 'react';
import { useRestoredValue } from '../../hooks/useRestoredValue.js';
import { SearchableSelect, SampleDataNotice } from '../common/SearchableSelect.jsx';
import { optionsWithSaved } from '../../utils/profileFields.js';
import { profileStream, programmesForStream, programmeRouteNote } from '../../utils/streamMatch.js';
import { entryTestKindForProgramme, passingPercentProblem } from '../../auth/accountRules.js';
import { motion, AnimatePresence } from 'motion/react';
import { Calculator, TrendingUp, TrendingDown, AlertCircle, CheckCircle2, Search, ExternalLink, Info, ListOrdered, Minus, PencilLine } from 'lucide-react';

/** Where the student is applying, and which marks that admission uses. */
export const ADMISSION_TYPES = [
  { value: 'university', label: 'University (BS / MBBS / BE)', plural: 'universities' },
  { value: 'college', label: 'College (FSc / ICS / FA)', plural: 'colleges' },
  { value: 'polytechnic', label: 'Polytechnic (DAE)', plural: 'polytechnics' },
  { value: 'school', label: 'School (Matric / O Levels)', plural: 'schools' },
];
const pluralOf = (type) => ADMISSION_TYPES.find((t) => t.value === type)?.plural || 'institutions';

/** The admission a student at this class applies for next. */
function admissionTypeForLevel(level) {
  const l = String(level || '').toLowerCase();
  if (l === 'class8') return 'school';
  if (l === 'class9' || l === 'class10') return 'college';
  return 'university';
}

/** "Matric 17% · Inter 50% · Test 33%" */
export function formulaText(w) {
  if (!w) return '';
  return [['Matric', w.matric], ['Inter', w.inter], ['Test', w.test]].filter(([, v]) => Number(v) > 0).map(([l, v]) => `${l} ${Number(v)}%`).join(' · ');
}

const chanceConfig = {
  LIKELY:        { label: 'Likely Admission', color: 'text-emerald-700 dark:text-emerald-400', bg: 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800', icon: CheckCircle2, iconColor: 'text-emerald-600' },
  BORDERLINE:    { label: 'Borderline',       color: 'text-amber-700 dark:text-amber-400',   bg: 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800',   icon: AlertCircle,   iconColor: 'text-amber-500' },
  UNLIKELY:      { label: 'Unlikely',          color: 'text-orange-700 dark:text-orange-400', bg: 'bg-orange-50 dark:bg-orange-950/30 border-orange-200 dark:border-orange-800', icon: TrendingUp,    iconColor: 'text-orange-500' },
  VERY_UNLIKELY: { label: 'Very Unlikely',     color: 'text-red-700 dark:text-red-400',     bg: 'bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-800',           icon: AlertCircle,   iconColor: 'text-red-500' },
  NEEDS_INPUT:   { label: 'Needs your marks',  color: 'text-slate-600 dark:text-slate-300', bg: 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700',     icon: PencilLine,    iconColor: 'text-slate-400' },
};

function MarkInput({ label, hint, value, onChange, placeholder }) {
  return (
    <label className="space-y-1.5 block">
      <span className="block text-sm font-semibold text-slate-700 dark:text-slate-300">{label}</span>
      <span className="flex items-center gap-2 border border-slate-300 dark:border-slate-600 rounded-xl px-3 bg-white dark:bg-slate-900">
        <input type="number" min="0" max="100" step="0.01" inputMode="decimal" placeholder={placeholder}
          value={value} onChange={(e) => onChange(e.target.value)}
          className="flex-1 py-2.5 text-sm bg-transparent text-slate-800 dark:text-white outline-none" />
        <span className="text-slate-400 text-sm">%</span>
      </span>
      {hint && <span className="block text-xs text-slate-400">{hint}</span>}
    </label>
  );
}

export function MeritCalculatorTab({ profile, lang = 'en' }) {
  const level = profile?.education?.level || profile?.educationLevel || '';
  const [type, setType]         = useState(() => admissionTypeForLevel(level));
  const [matricPct, setMatricPct] = useRestoredValue(profile?.marks?.matricPct || '', '');
  const [fscPct, setFscPct]     = useRestoredValue(profile?.marks?.fscPct || '', '');
  const [testScore, setTestScore] = useRestoredValue(profile?.marks?.entryTestScore || '', '');
  const [program, setProgram]   = useRestoredValue(profile?.targetCareer || '', '');
  const [year, setYear]         = useState('latest');
  const [results, setResults]   = useState(null);
  const [loading, setLoading]   = useState(false);
  const [error, setError]       = useState('');
  const [institution, setInstitution] = useState('All');
  const [cutoffs, setCutoffs]   = useState([]);
  const stream = profileStream(profile);
  const isUni = type === 'university';

  useEffect(() => { setType(admissionTypeForLevel(level)); }, [level]);

  // Programmes, institutions and years in the dropdowns come from the published merit for this type.
  useEffect(() => {
    let alive = true;
    setCutoffs([]); setResults(null); setError('');
    fetch(`/api/merit-cutoffs?type=${type}`).then((r) => r.json())
      .then((d) => { if (alive) setCutoffs(Array.isArray(d?.data) ? d.data : []); }).catch(() => {});
    return () => { alive = false; };
  }, [type]);

  const inYear = (c) => year === 'latest' || c.academic_year === year;
  const programOptions = useMemo(() => {
    const m = new Map();
    cutoffs.forEach((c) => {
      if (!inYear(c)) return;
      if (!m.has(c.program_name)) m.set(c.program_name, new Set());
      m.get(c.program_name).add(c.university_name.toLowerCase());
    });
    const list = [...m].sort((a, b) => a[0].localeCompare(b[0]))
      .map(([p, s]) => ({ value: p, label: p, count: s.size, hint: `${s.size} ${s.size === 1 ? pluralOf(type).replace(/ies$/, 'y').replace(/s$/, '') : pluralOf(type)}` }));
    // Universities: every programme, the student's direct routes first; others are labelled, not hidden (same on mobile).
    return isUni ? programmesForStream(list, stream, (o) => o.value).map((o) => {
      const note = programmeRouteNote(o.value, stream);
      return note ? { ...o, hint: `${o.hint} · ${note}` } : o;
    }) : list;
  }, [cutoffs, year, stream, isUni, type]); // eslint-disable-line react-hooks/exhaustive-deps
  const institutionOptions = useMemo(() => {
    const set = new Map(); cutoffs.forEach((c) => { if (c.program_name === program && inYear(c)) set.set(c.university_name, c.city); });
    return [...set].sort((a, b) => a[0].localeCompare(b[0])).map(([u, city]) => ({ value: u, label: u, hint: city || '' }));
  }, [cutoffs, program, year]); // eslint-disable-line react-hooks/exhaustive-deps
  const yearOptions = useMemo(() => {
    const ys = [...new Set(cutoffs.map((c) => c.academic_year))].sort().reverse();
    return [{ value: 'latest', label: 'Latest available (each institution)' }, ...ys.map((y) => ({ value: y, label: y }))];
  }, [cutoffs]);
  useEffect(() => {
    if (!programOptions.length) return;
    const saved = String(profile?.targetCareer || '').trim().toLowerCase();
    const matched = isUni && saved && (
      programOptions.find((o) => o.value.toLowerCase() === saved || o.label.toLowerCase() === saved)
      || programOptions.find((o) => saved.includes(o.value.toLowerCase()) || o.value.toLowerCase().includes(saved))
    );
    if (matched) { setProgram(matched.value); return; }
    // Otherwise the programme offered by the most institutions.
    if (!programOptions.some((o) => o.value === program)) setProgram(programOptions.reduce((a, b) => (b.count > a.count ? b : a)).value);
  }, [programOptions, profile?.targetCareer]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setInstitution('All'); }, [program, year, type]);

  const calculate = async () => {
    const marks = isUni ? [matricPct, fscPct, testScore] : [matricPct, testScore];
    if (!marks.some((v) => v !== '' && v !== null && v !== undefined)) { setError(isUni ? 'Enter your FSc % and entry test score.' : 'Enter your Matric (or previous class) %.'); return; }
    if (marks.some((v) => v !== '' && (Number(v) < 0 || Number(v) > 100))) { setError('Marks must be between 0 and 100.'); return; }
    if (!program) { setError('Choose a programme.'); return; }
    const failed = passingPercentProblem(matricPct, 'Matric')
      || (isUni ? passingPercentProblem(fscPct, 'FSc', 'fscUniversity') : null)
      || passingPercentProblem(testScore, 'Entry test score', entryTestKindForProgramme(program));
    if (failed) { setError(failed); return; }
    setLoading(true); setError('');
    const num = (v) => (v === '' || v === null || v === undefined ? null : Number(v));
    try {
      const res  = await fetch('/api/merit-cutoffs/calculator', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ institutionType: type, matricPct: num(matricPct), fscPct: isUni ? num(fscPct) : null, entryTestScore: num(testScore), programKeyword: program, year }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Calculator failed');
      setResults(data);
    } catch (e) { setError(e.message); }
    finally { setLoading(false); }
  };

  const shown = (results?.results || []).filter((r) => institution === 'All' || r.universityName === institution);
  const forecasts = useMeritForecasts();
  const plural = pluralOf(type);

  return (
    <div className="w-full space-y-8 pb-12">
      {/* Header */}
      <header className="dash-head ns-pagehead"><div>
        <p className="dash-date">Merit calculator</p>
        <h1 className="dash-title">Will I get <em>in?</em></h1>
        <p className="dash-context">Compare your aggregate with the merit each university, college or school published for your programme.</p>
      </div></header>

      {/* Calculator form */}
      <div className="p-6 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-5">
        <div className="space-y-1.5">
          <span className="block text-sm font-semibold text-slate-700 dark:text-slate-300">Admission to</span>
          <div role="radiogroup" aria-label="Admission to" className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {ADMISSION_TYPES.map((t) => (
              <button key={t.value} type="button" role="radio" aria-checked={type === t.value} onClick={() => setType(t.value)}
                className={`px-3 py-2 rounded-xl border text-xs sm:text-sm font-semibold text-left transition-colors ${type === t.value
                  ? 'border-blue-500 bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700/50'}`}>
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className={`grid grid-cols-1 gap-4 ${isUni ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}>
          <MarkInput label={isUni ? 'Matric / SSC %' : type === 'school' ? 'Previous class / Matric %' : 'Matric / SSC %'}
            hint={isUni ? 'Used by ECAT / MDCAT formulas' : 'Most admissions use this'} value={matricPct} onChange={setMatricPct} placeholder="e.g. 88.5" />
          {isUni && <MarkInput label="FSc / Inter %" value={fscPct} onChange={setFscPct} placeholder="e.g. 85.5" />}
          <MarkInput label={isUni ? 'Entry test %' : 'Admission test % (if any)'} value={testScore} onChange={setTestScore} placeholder="e.g. 78.0" />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">Programme</label>
            <SearchableSelect ariaLabel="Programme" value={program} onChange={setProgram}
              options={program ? optionsWithSaved(programOptions, program) : programOptions}
              placeholder={programOptions.length ? 'Choose a programme' : `No merit published for ${plural} yet`}
              searchPlaceholder="Search programme, e.g. MBBS, FSc Pre-Medical…" />
          </div>
          <div className="space-y-1.5">
            <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">Merit year</label>
            <SearchableSelect ariaLabel="Merit year" value={year} onChange={setYear} options={yearOptions} searchPlaceholder="Search year…" />
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">Institution (optional)</label>
          <SearchableSelect ariaLabel="Institution" value={institution} onChange={setInstitution} options={institutionOptions}
            allLabel={`All ${institutionOptions.length} ${plural} offering ${program || 'this programme'}`} searchPlaceholder="Search…" />
        </div>
        <SampleDataNotice show={cutoffs.some((c) => c.is_sample)} lang={lang} />

        <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-700/50 text-sm text-slate-600 dark:text-slate-300 flex items-start gap-2">
          <Info className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
          <span>Each institution has its own formula (for example ECAT: Matric 17% · FSc 50% · Test 33%). Your aggregate is worked out with that formula on every result.</span>
        </div>

        {error && <p className="text-sm text-red-500 flex items-center gap-1"><AlertCircle className="w-4 h-4" />{error}</p>}

        <button onClick={calculate} disabled={loading || !programOptions.length}
          className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm flex items-center justify-center gap-2 disabled:opacity-60 transition-all">
          {loading ? '⟳ Calculating...' : <><Calculator className="w-4 h-4" /> Calculate My Chances</>}
        </button>
      </div>

      {/* Results */}
      <AnimatePresence>
        {results && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
            <h2 className="text-lg font-bold text-slate-800 dark:text-white">
              Results for <span className="text-blue-600">{results.programSearched}</span> — {results.year === 'latest' ? 'latest merit' : results.year}
            </h2>

            {shown.length === 0 && (
              <div className="p-6 text-center bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700">
                <Search className="w-10 h-10 mx-auto mb-3 text-slate-300" />
                <p className="text-slate-500">{results.message || 'No merit found for this choice.'}</p>
              </div>
            )}

            {shown.map((r, i) => {
              const cfg = chanceConfig[r.chance] || chanceConfig.UNLIKELY;
              const Icon = cfg.icon;
              return (
                <motion.div key={`${r.universityName}-${r.programName}`} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: Math.min(i, 12) * 0.04 }}
                  className={`p-5 rounded-2xl border-2 ${cfg.bg}`}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Icon className={`w-4 h-4 ${cfg.iconColor} shrink-0`} />
                        <h3 className="font-bold text-slate-800 dark:text-white text-sm">{r.universityName}</h3>
                        {r.city && <span className="text-xs text-slate-400">{r.city}</span>}
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {r.programName}{r.entryTest ? ` · ${r.entryTest}` : ''}
                        <span className={`ml-2 px-1.5 py-0.5 rounded text-[10px] font-semibold ${r.estimate ? 'bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300' : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300'}`}>
                          {r.estimate ? 'Estimate' : 'Verified'}
                        </span>
                      </p>
                      {r.weights && <p className="text-[11px] text-slate-400 mt-1">Formula: {formulaText(r.weights)}</p>}
                    </div>
                    <span className={`font-black text-xs sm:text-sm px-3 py-1 rounded-full border whitespace-nowrap ${cfg.bg} ${cfg.color}`}>{cfg.label}</span>
                  </div>
                  {r.chance === 'NEEDS_INPUT' ? (
                    <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
                      Merit {r.academicYear}: <strong>{r.meritCutoff}%</strong>. Enter your {r.needs.join(' and ')} to check this one.
                    </p>
                  ) : (
                    <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
                      <div className="p-2 bg-white/60 dark:bg-slate-800/60 rounded-lg">
                        <div className="font-bold text-slate-800 dark:text-white">{r.yourAggregate}%</div>
                        <div className="text-slate-500">Your Score</div>
                      </div>
                      <div className="p-2 bg-white/60 dark:bg-slate-800/60 rounded-lg">
                        <div className="font-bold text-slate-800 dark:text-white">{r.meritCutoff}%</div>
                        <div className="text-slate-500">{r.academicYear} Merit</div>
                      </div>
                      <div className={`p-2 rounded-lg ${r.gap >= 0 ? 'bg-emerald-50 dark:bg-emerald-900/30' : 'bg-red-50 dark:bg-red-900/30'}`}>
                        <div className={`font-bold ${r.gap >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
                          {r.gap >= 0 ? '+' : ''}{r.gap}%
                        </div>
                        <div className="text-slate-500">Gap</div>
                      </div>
                    </div>
                  )}
                  <ForecastLine f={forecasts.get(forecastKey(r.universityName, r.programName))} aggregate={r.yourAggregate} />
                  {r.sourceUrl && (
                    <a href={r.sourceUrl} target="_blank" rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 mt-2 text-xs text-blue-600 hover:underline">
                      <ExternalLink className="w-3 h-3" /> Source
                    </a>
                  )}
                </motion.div>
              );
            })}

            <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-300 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>Verified merit comes from published merit lists (tap Source). Merit marked Estimate is approximate, not an official figure. Merit changes every year, so always check the official admissions portal before applying.</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <MeritListBrowser type={type} lang={lang} />
    </div>
  );
}

const forecastKey = (u, p) => `${String(u).trim().toLowerCase()}|${String(p).trim().toLowerCase()}`;

/** Next year's merit forecasts from NexStep's trained merit model — only once an admin has approved it. */
function useMeritForecasts() {
  const [map, setMap] = useState(() => new Map());
  useEffect(() => {
    let alive = true;
    fetch('/api/ml/merit-forecast').then((r) => (r.ok ? r.json() : null)).then((d) => {
      if (alive && d?.data?.length) setMap(new Map(d.data.map((f) => [forecastKey(f.university, f.program), f])));
    }).catch(() => {});
    return () => { alive = false; };
  }, []);
  return map;
}

// Standard normal CDF — the same approximation the server's merit model uses (Abramowitz–Stegun 26.2.17).
function phi(z) {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const d = 0.3989423 * Math.exp(-z * z / 2);
  const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return z > 0 ? 1 - p : p;
}

function ForecastLine({ f, aggregate }) {
  if (!f) return null;
  const agg = Number(aggregate);
  const chance = Number.isFinite(agg) && aggregate !== null && aggregate !== undefined ? Math.round(phi((agg - f.predicted) / f.sigma) * 100) : null;
  return (
    <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
      <span className="font-semibold">Forecast for {f.nextYear}:</span> about {f.predicted}% (likely {f.low80}–{f.high80}%)
      {chance !== null && <> · your chance about <strong>{chance}%</strong></>}
      <span className="text-slate-400"> · trained model, {f.years} years of verified merit lists</span>
    </p>
  );
}

/** Published merit, one card per institution, each programme once with its latest merit. */
function MeritListBrowser({ type, lang }) {
  const [search, setSearch] = useState('');
  const [program, setProgram] = useState('');
  const [data, setData] = useState(null);
  const [limit, setLimit] = useState(12);

  useEffect(() => {
    let alive = true;
    setData(null);
    const t = setTimeout(() => {
      const params = new URLSearchParams({ type, limit: '200' });
      if (search.trim()) params.set('search', search.trim());
      if (program.trim()) params.set('program', program.trim());
      fetch(`/api/merit-lists?${params}`).then((r) => r.json())
        .then((d) => { if (alive) setData({ list: Array.isArray(d?.data) ? d.data : [], total: d?.total || 0 }); })
        .catch(() => { if (alive) setData({ list: [], total: 0 }); });
    }, 300);
    return () => { alive = false; clearTimeout(t); };
  }, [type, search, program]);
  useEffect(() => { setLimit(12); }, [type, search, program]);

  const plural = pluralOf(type);
  return (
    <section className="space-y-4" aria-labelledby="merit-lists-title">
      <div className="flex items-center gap-2">
        <ListOrdered className="w-5 h-5 text-blue-600" />
        <h2 id="merit-lists-title" className="text-lg font-bold text-slate-800 dark:text-white">Merit lists — {plural}</h2>
      </div>
      <div className="grid sm:grid-cols-2 gap-3">
        <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={`Search ${plural} or city`} aria-label={`Search ${plural}`}
          className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-sm text-slate-800 dark:text-white outline-none focus:ring-2 focus:ring-blue-500/30" />
        <input type="search" value={program} onChange={(e) => setProgram(e.target.value)} placeholder="Filter by programme, e.g. MBBS" aria-label="Filter by programme"
          className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-sm text-slate-800 dark:text-white outline-none focus:ring-2 focus:ring-blue-500/30" />
      </div>
      {!data ? <p className="text-sm text-slate-400">Loading merit lists…</p> : data.list.length === 0 ? (
        <div className="p-6 text-center bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 text-sm text-slate-500">
          No merit has been published for {plural}{search || program ? ' matching your search' : ''} yet.
        </div>
      ) : (
        <>
          <p className="text-xs text-slate-500">{data.total} {data.total === 1 ? 'institution' : plural} with published merit.</p>
          <SampleDataNotice show={data.list.some((i) => i.programs.some((p) => p.estimate))} lang={lang} />
          <div className="grid lg:grid-cols-2 gap-4">
            {data.list.slice(0, limit).map((inst) => (
              <article key={inst.name} className="p-4 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700">
                <h3 className="font-bold text-sm text-slate-800 dark:text-white">{inst.name}</h3>
                {inst.city && <p className="text-xs text-slate-400">{inst.city}</p>}
                <table className="w-full mt-3 text-xs">
                  <thead><tr className="text-left text-slate-400"><th className="py-1 font-medium">Programme</th><th className="py-1 font-medium text-right">Merit</th><th className="py-1 font-medium text-right">Change</th></tr></thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                    {inst.programs.map((p) => {
                      const diff = p.previous ? Math.round((p.latest.meritPct - p.previous.meritPct) * 100) / 100 : null;
                      return (
                        <tr key={p.programName}>
                          <td className="py-1.5 pr-2 text-slate-700 dark:text-slate-200">
                            {p.programName}
                            <span className="block text-[10px] text-slate-400">{formulaText(p.weights)}{p.estimate ? ' · Estimate' : ' · Verified'}
                              {p.sourceUrl && <> · <a href={p.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline">Source</a></>}</span>
                          </td>
                          <td className="py-1.5 text-right whitespace-nowrap"><strong className="text-slate-800 dark:text-white">{p.latest.meritPct}%</strong> <span className="text-slate-400">{p.latest.academicYear}</span></td>
                          <td className="py-1.5 pl-2 text-right whitespace-nowrap">
                            {diff == null ? <span className="text-slate-300">—</span> : diff > 0
                              ? <span className="inline-flex items-center gap-0.5 text-red-600"><TrendingUp className="w-3 h-3" />+{diff}</span>
                              : diff < 0 ? <span className="inline-flex items-center gap-0.5 text-emerald-600"><TrendingDown className="w-3 h-3" />{diff}</span>
                              : <span className="inline-flex items-center gap-0.5 text-slate-400"><Minus className="w-3 h-3" />0</span>}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </article>
            ))}
          </div>
          {data.list.length > limit && (
            <button type="button" onClick={() => setLimit((n) => n + 12)} className="w-full py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800">
              Show more ({data.list.length - limit} more)
            </button>
          )}
        </>
      )}
    </section>
  );
}
