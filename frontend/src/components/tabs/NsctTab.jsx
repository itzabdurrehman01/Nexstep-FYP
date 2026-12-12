import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle, BookOpen, CalendarDays, CheckCircle2, ChevronLeft, ChevronRight, Clock, ExternalLink,
  FileText, Info, Loader2, MapPin, Play, RotateCcw, Sparkles, Trophy, XCircle,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { profileStream } from '../../config/educationLevels.js';
import { Link } from 'react-router-dom';
import { INDUS_URL } from './IndusTechTab.jsx';
import { passResult } from '../../auth/accountRules.js';

/** The student's BS stream → NSCT programme paper code. */
const STREAM_TO_CODE = {
  'computer science': 'CS', 'software engineering': 'SE', 'information technology': 'IT', 'data science / ai': 'DS',
  'data science': 'DS', 'artificial intelligence': 'AI', 'cyber security': 'CY', 'computer engineering': 'CE',
  bioinformatics: 'BI', 'information systems': 'ISY', 'multimedia & gaming': 'MG',
};

const TABS = [
  ['intro', 'Introduction', Info],
  ['schedule', 'Schedule', CalendarDays],
  ['syllabus', 'Syllabus', BookOpen],
  ['mock', 'Mock test', FileText],
];

const fmtDate = (iso) => new Date(`${iso}T00:00:00+05:00`).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' });
const daysUntil = (iso) => Math.ceil((new Date(`${iso}T09:00:00+05:00`).getTime() - Date.now()) / 86400000);
const mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const pct = (c, t) => (t ? Math.round((c / t) * 100) : 0);

function Card({ children, className = '' }) {
  return <div className={`ns-card p-5 ${className}`}>{children}</div>;
}

function Source({ label, url }) {
  if (!url) return null;
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs text-emerald-700 dark:text-emerald-400 hover:underline">
      Source: {label} <ExternalLink className="w-3 h-3" aria-hidden="true" />
    </a>
  );
}

export function NsctTab({ profile }) {
  const { apiFetch } = useAuth();
  const [info, setInfo] = useState(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('intro');
  const [programme, setProgramme] = useState('');
  const [subject, setSubject] = useState('full');
  const [openCourse, setOpenCourse] = useState('');

  // Mock test state
  const [test, setTest] = useState(null);        // { questions, minutes, ... }
  const [answers, setAnswers] = useState({});    // id -> option index
  const [current, setCurrent] = useState(0);
  const [timeLeft, setTimeLeft] = useState(0);
  const [startedAt, setStartedAt] = useState(0);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [history, setHistory] = useState([]);

  useEffect(() => {
    apiFetch('/api/nsct/info').then((r) => (r.ok ? r.json() : Promise.reject(new Error()))).then((d) => setInfo(d.data))
      .catch(() => setError('Could not load NSCT information. Please try again.'));
  }, [apiFetch]);

  const loadHistory = useCallback(() => {
    apiFetch('/api/nsct/attempts').then((r) => (r.ok ? r.json() : null)).then((d) => setHistory(d?.data || [])).catch(() => {});
  }, [apiFetch]);
  useEffect(() => { loadHistory(); }, [loadHistory]);

  // Pre-select the student's own programme.
  useEffect(() => {
    if (programme || !info) return;
    const code = STREAM_TO_CODE[profileStream(profile).toLowerCase()];
    setProgramme(code && info.programmes.some((p) => p.code === code) ? code : 'CS');
  }, [info, profile, programme]);

  const prog = info?.programmes.find((p) => p.code === programme);
  const nextSitting = useMemo(() => info?.sittings.find((s) => s.startDate && daysUntil(s.endDate || s.startDate) >= 0), [info]);

  const submit = useCallback(async (auto = false) => {
    if (!test) return;
    const byCourse = new Map();
    let correct = 0;
    for (const q of test.questions) {
      const ok = answers[q.id] === q.answer;
      if (ok) correct += 1;
      const c = byCourse.get(q.course) || { course: q.course, section: q.section, total: 0, correct: 0 };
      c.total += 1; if (ok) c.correct += 1;
      byCourse.set(q.course, c);
    }
    const seconds = Math.round((Date.now() - startedAt) / 1000);
    const r = { total: test.questions.length, correct, byCourse: [...byCourse.values()], seconds, auto };
    setResult(r);
    apiFetch('/api/nsct/attempts', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ programme: test.programme, subject: test.subject, total: r.total, correct, byCourse: r.byCourse, seconds }),
    }).then(() => loadHistory()).catch(() => {});
  }, [test, answers, startedAt, apiFetch, loadHistory]);

  // Countdown; submits by itself when time runs out.
  useEffect(() => {
    if (!test || result) return undefined;
    if (timeLeft <= 0) { submit(true); return undefined; }
    const t = setTimeout(() => setTimeLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [test, result, timeLeft, submit]);

  const start = async () => {
    setBusy(true); setError('');
    try {
      const r = await apiFetch('/api/nsct/mock', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ programme, subject }) });
      const d = await r.json().catch(() => null);
      if (!r.ok) throw new Error(d?.error || 'Could not create the test. Please try again.');
      setTest(d.data); setAnswers({}); setCurrent(0); setResult(null);
      setTimeLeft(d.data.minutes * 60); setStartedAt(Date.now());
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  };
  const leave = () => { setTest(null); setResult(null); setAnswers({}); };

  if (!info) {
    return (
      <div className="w-full pb-12">
        {error ? <Card><p className="text-sm text-red-600 flex items-center gap-2"><AlertCircle className="w-4 h-4" />{error}</p></Card>
          : <Card><p className="text-sm text-slate-500 flex items-center gap-2"><Loader2 className="w-4 h-4 animate-spin" />Loading NSCT information…</p></Card>}
      </div>
    );
  }

  // ── Test in progress ─────────────────────────────────────────────────────
  if (test && !result) {
    const q = test.questions[current];
    const answered = Object.keys(answers).length;
    return (
      <div className="w-full space-y-4 pb-12">
        <Card className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 uppercase tracking-wide">NSCT mock · {test.programmeName}</p>
            <p className="text-sm text-slate-600 dark:text-slate-300">{answered} of {test.questions.length} answered</p>
          </div>
          <div className={`flex items-center gap-2 font-mono text-lg font-bold ${timeLeft < 300 ? 'text-red-600' : 'text-slate-900 dark:text-white'}`} aria-live="polite">
            <Clock className="w-5 h-5" aria-hidden="true" />{mmss(timeLeft)}
          </div>
        </Card>

        <Card>
          <p className="text-xs text-slate-500 mb-1">Question {current + 1} of {test.questions.length} · {q.section === 'core' ? 'Section I' : 'Section II'} · {q.course}</p>
          <p className="text-base font-medium text-slate-900 dark:text-white whitespace-pre-wrap">{q.question}</p>
          <div className="mt-4 space-y-2" role="radiogroup" aria-label={`Answer for question ${current + 1}`}>
            {q.options.map((o, i) => {
              const on = answers[q.id] === i;
              return (
                <button key={i} type="button" role="radio" aria-checked={on} onClick={() => setAnswers((a) => ({ ...a, [q.id]: i }))}
                  className={`w-full text-left p-3 rounded-xl border text-sm flex gap-3 ${on ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-100' : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200'}`}>
                  <span className="font-bold">{'ABCD'[i]}.</span><span className="whitespace-pre-wrap">{o}</span>
                </button>
              );
            })}
          </div>
          <div className="mt-5 flex flex-wrap gap-2 justify-between">
            <button type="button" className="ns-btn ns-btn-ghost px-4 py-2 rounded-xl text-sm inline-flex items-center gap-1" disabled={current === 0} onClick={() => setCurrent((c) => c - 1)}><ChevronLeft className="w-4 h-4" />Previous</button>
            {current < test.questions.length - 1
              ? <button type="button" className="ns-btn-solid px-4 py-2 rounded-xl text-sm inline-flex items-center gap-1" onClick={() => setCurrent((c) => c + 1)}>Next<ChevronRight className="w-4 h-4" /></button>
              : <button type="button" className="ns-btn-solid px-4 py-2 rounded-xl text-sm" onClick={() => submit(false)}>Finish and see result</button>}
          </div>
        </Card>

        <Card>
          <p className="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">Jump to a question</p>
          <div className="flex flex-wrap gap-1.5">
            {test.questions.map((x, i) => (
              <button key={x.id} type="button" onClick={() => setCurrent(i)} aria-label={`Question ${i + 1}${answers[x.id] !== undefined ? ', answered' : ''}`}
                className={`w-8 h-8 rounded-lg text-xs font-semibold ${i === current ? 'ring-2 ring-emerald-500' : ''} ${answers[x.id] !== undefined ? 'bg-emerald-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'}`}>{i + 1}</button>
            ))}
          </div>
          <div className="mt-4 flex gap-2">
            <button type="button" className="ns-btn-solid px-4 py-2 rounded-xl text-sm" onClick={() => submit(false)}>Submit test</button>
            <button type="button" className="ns-btn ns-btn-ghost px-4 py-2 rounded-xl text-sm" onClick={leave}>Quit without saving</button>
          </div>
        </Card>
      </div>
    );
  }

  // ── Result and review ────────────────────────────────────────────────────
  if (test && result) {
    const score = pct(result.correct, result.total);
    const outcome = passResult(score, 'NSCT');
    return (
      <div className="w-full space-y-4 pb-12">
        <Card className="flex flex-wrap items-center gap-5">
          <div className="w-20 h-20 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 flex items-center justify-center"><Trophy className="w-9 h-9 text-emerald-600" aria-hidden="true" /></div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 uppercase tracking-wide">{result.auto ? 'Time is up — your result' : 'Your result'}</p>
            <p className="text-3xl font-bold text-slate-900 dark:text-white">{result.correct} / {result.total} <span className="text-lg text-slate-500">({score}%)</span></p>
            <p className={`inline-block mt-1 px-3 py-0.5 rounded-full text-sm font-bold text-white ${outcome.passed ? 'bg-emerald-600' : 'bg-red-600'}`}>{outcome.label} · pass mark {outcome.passMark}%</p>
            <p className="text-sm text-slate-500">Time used {mmss(result.seconds)} · No negative marking, as in the real NSCT.</p>
          </div>
          <div className="flex gap-2">
            <button type="button" className="ns-btn-solid px-4 py-2 rounded-xl text-sm inline-flex items-center gap-1" onClick={start} disabled={busy}>{busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <RotateCcw className="w-4 h-4" />}New test</button>
            <button type="button" className="ns-btn ns-btn-ghost px-4 py-2 rounded-xl text-sm" onClick={leave}>Back to NSCT</button>
          </div>
        </Card>

        <Card>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-3">Score by course</h3>
          <div className="space-y-2">
            {result.byCourse.map((c) => (
              <div key={c.course}>
                <div className="flex justify-between text-xs text-slate-600 dark:text-slate-300"><span>{c.course} <span className="text-slate-400">({c.section === 'core' ? 'Section I' : 'Section II'})</span></span><span className="font-semibold">{c.correct}/{c.total}</span></div>
                <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden"><div className={`h-full ${pct(c.correct, c.total) >= 60 ? 'bg-emerald-500' : 'bg-amber-500'}`} style={{ width: `${pct(c.correct, c.total)}%` }} /></div>
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-3">Review answers</h3>
          <ol className="space-y-4">
            {test.questions.map((q, i) => {
              const mine = answers[q.id];
              const ok = mine === q.answer;
              return (
                <li key={q.id} className="border-b border-slate-100 dark:border-slate-800 pb-3">
                  <p className="text-xs text-slate-500">{i + 1}. {q.course}</p>
                  <p className="text-sm font-medium text-slate-900 dark:text-white whitespace-pre-wrap">{q.question}</p>
                  <p className={`mt-1 text-sm flex items-start gap-1.5 ${ok ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-600'}`}>
                    {ok ? <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" /> : <XCircle className="w-4 h-4 mt-0.5 shrink-0" />}
                    {mine === undefined ? 'Not answered.' : `Your answer: ${'ABCD'[mine]}. ${q.options[mine]}`}
                  </p>
                  {!ok && <p className="text-sm text-slate-700 dark:text-slate-300">Correct: {'ABCD'[q.answer]}. {q.options[q.answer]}</p>}
                  {q.explanation && <p className="text-xs text-slate-500 mt-1">{q.explanation}</p>}
                </li>
              );
            })}
          </ol>
        </Card>
      </div>
    );
  }

  // ── Main page ────────────────────────────────────────────────────────────
  return (
    <div className="w-full space-y-5 pb-12">
      <header className="dash-head ns-pagehead"><div>
        <p className="dash-date">HEC · for BS computing students</p>
        <h1 className="dash-title">National skill <em>test</em> (NSCT)</h1>
        <p className="dash-context">When and where the test is held, what it covers, and AI mock tests for your own degree.</p>
        {nextSitting && (
          <p className="mt-3 inline-flex items-center gap-2 text-sm font-semibold text-emerald-800 dark:text-emerald-300 bg-emerald-100/70 dark:bg-emerald-900/40 px-3 py-1.5 rounded-lg">
            <CalendarDays className="w-4 h-4" aria-hidden="true" />
            Next: {fmtDate(nextSitting.startDate)}{nextSitting.endDate && nextSitting.endDate !== nextSitting.startDate ? ` – ${fmtDate(nextSitting.endDate)}` : ''}
            {daysUntil(nextSitting.startDate) > 0 ? ` · ${daysUntil(nextSitting.startDate)} days left` : ' · happening now'}
          </p>
        )}
      </div></header>

      <div role="tablist" aria-label="NSCT sections" className="flex gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/70 overflow-x-auto">
        {TABS.map(([id, label, Icon]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)}
            className={`inline-flex items-center gap-2 h-9 px-3 rounded-lg text-sm whitespace-nowrap ${tab === id ? 'bg-white dark:bg-slate-900 shadow-sm font-semibold text-slate-900 dark:text-white' : 'text-slate-600 dark:text-slate-300'}`}>
            <Icon className="w-4 h-4" aria-hidden="true" />{label}
          </button>
        ))}
      </div>

      {tab === 'intro' && (
        <div className="space-y-4">
          <Card>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">What is the NSCT?</h2>
            <p className="text-sm text-slate-700 dark:text-slate-300 mt-2">
              The NSCT is a nationwide, computer-based test by the {info.conductedBy} that measures how ready BS computing students are for industry work.
              It is now mandatory for every student in the 7th or 8th semester, so the result is ready before graduation.
            </p>
            <ul className="mt-3 grid sm:grid-cols-3 gap-3 text-sm">
              <li className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60"><p className="font-semibold text-slate-900 dark:text-white">For students</p><p className="text-slate-600 dark:text-slate-300">A national score and skills profile you can show employers.</p></li>
              <li className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60"><p className="font-semibold text-slate-900 dark:text-white">For universities</p><p className="text-slate-600 dark:text-slate-300">Evidence for accreditation and national benchmarking.</p></li>
              <li className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60"><p className="font-semibold text-slate-900 dark:text-white">For employers</p><p className="text-slate-600 dark:text-slate-300">One comparable measure of graduates from every university.</p></li>
            </ul>
            <p className="text-sm text-slate-700 dark:text-slate-300 mt-3"><span className="font-semibold">Who takes it: </span>{info.eligibility}</p>
            <div className="mt-3 flex flex-wrap gap-3">
              <a href={info.portalUrl} target="_blank" rel="noopener noreferrer" className="ns-btn-solid px-4 py-2 rounded-xl text-sm inline-flex items-center gap-1">Official NSCT portal <ExternalLink className="w-4 h-4" /></a>
              <a href={info.frameworkUrl} target="_blank" rel="noopener noreferrer" className="ns-btn ns-btn-ghost px-4 py-2 rounded-xl text-sm inline-flex items-center gap-1">HEC framework (PDF) <ExternalLink className="w-4 h-4" /></a>
            </div>
          </Card>
          <Card className="border-emerald-200 dark:border-emerald-900">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">After the NSCT: INDUS Tech Connect</h2>
            <p className="text-sm text-slate-700 dark:text-slate-300 mt-2">
              INDUS Tech Connect is the national IT talent platform of PSEB (Ministry of IT &amp; Telecom). It is free for students and
              brings IT jobs, trainings, projects, scholarships and mentorships together, with a verified profile employers can trust.
            </p>
            <div className="mt-3 flex flex-wrap gap-3">
              <Link to="/indus-tech-connect" className="ns-btn ns-btn-ghost px-4 py-2 rounded-xl text-sm">Read the introduction</Link>
              <a href={INDUS_URL} target="_blank" rel="noopener noreferrer" className="ns-btn-solid px-4 py-2 rounded-xl text-sm inline-flex items-center gap-1">Visit industechconnect.pk <ExternalLink className="w-4 h-4" /></a>
            </div>
          </Card>
          <Card>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Test format</h2>
            <ul className="mt-2 space-y-1.5 text-sm text-slate-700 dark:text-slate-300 list-disc pl-5">
              <li>{info.format.totalTime}.</li>
              <li>{info.format.partA}</li>
              <li>{info.format.sections}</li>
              <li>{info.format.partB}</li>
              <li>{info.format.rules}</li>
            </ul>
          </Card>
        </div>
      )}

      {tab === 'schedule' && (
        <div className="space-y-4">
          {info.sittings.map((s) => {
            const days = s.startDate ? daysUntil(s.startDate) : null;
            const badge = s.status === 'held' ? ['Held', 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300']
              : s.status === 'expected' ? ['Date not announced', 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300']
                : ['Announced', 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300'];
            return (
              <Card key={s.id}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-white">{s.title}</h2>
                    <p className="text-sm text-slate-700 dark:text-slate-300 mt-0.5">
                      {s.startDate ? <>{fmtDate(s.startDate)}{s.endDate && s.endDate !== s.startDate ? ` – ${fmtDate(s.endDate)}` : ''}</> : 'Dates to be announced by HEC'}
                      {days !== null && days > 0 && s.status !== 'held' && <span className="text-emerald-700 dark:text-emerald-400 font-semibold"> · {days} days left</span>}
                    </p>
                  </div>
                  <span className={`text-xs font-semibold px-2 py-1 rounded-lg ${badge[1]}`}>{badge[0]}</span>
                </div>
                <p className="text-sm text-slate-600 dark:text-slate-400 mt-2">{s.note}</p>
                <div className="mt-2"><Source label={s.sourceLabel} url={s.sourceUrl} /></div>
              </Card>
            );
          })}
          <Card>
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2"><MapPin className="w-4 h-4 text-emerald-600" aria-hidden="true" />Where and how</h2>
            <ul className="mt-2 space-y-1.5 text-sm text-slate-700 dark:text-slate-300 list-disc pl-5">
              {info.where.map((w) => <li key={w}>{w}</li>)}
            </ul>
            <a href={info.portalUrl} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-emerald-700 dark:text-emerald-400 hover:underline">Admit cards and registration: {info.portalUrl.replace('https://', '')} <ExternalLink className="w-4 h-4" /></a>
          </Card>
        </div>
      )}

      {tab === 'syllabus' && (
        <div className="space-y-4">
          <Card>
            <label htmlFor="nsct-prog-syl" className="text-sm font-semibold text-slate-700 dark:text-slate-300">Your BS programme</label>
            <select id="nsct-prog-syl" className="ns-input mt-1 w-full sm:w-80" value={programme} onChange={(e) => setProgramme(e.target.value)}>
              {info.programmes.map((p) => <option key={p.code} value={p.code}>{p.name} ({p.code})</option>)}
            </select>
            <p className="text-xs text-slate-500 mt-2">Source: HEC NSCT 2027 Framework, Table 3.1, Table 3.2 and Appendices A–K.</p>
          </Card>
          {[['Section I — Computing Core (75%, same for everyone)', info.core, 'core'], [`Section II — ${prog?.name || ''} Domain Core (25%)`, prog?.domain || [], 'domain']].map(([title, list, key]) => (
            <Card key={key}>
              <h2 className="text-base font-bold text-slate-900 dark:text-white mb-2">{title}</h2>
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {list.map((c) => {
                  const id = `${key}-${c.name}`;
                  return (
                    <li key={id} className="py-2">
                      <button type="button" className="w-full flex justify-between items-center text-left text-sm font-medium text-slate-900 dark:text-white" aria-expanded={openCourse === id} onClick={() => setOpenCourse(openCourse === id ? '' : id)}>
                        <span>{c.name} <span className="text-xs text-slate-400">· {key === 'core' ? '10% of Section I' : '8.33% of Part A'}</span></span>
                        <ChevronRight className={`w-4 h-4 transition-transform ${openCourse === id ? 'rotate-90' : ''}`} aria-hidden="true" />
                      </button>
                      {openCourse === id && <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">{c.topics}</p>}
                    </li>
                  );
                })}
              </ul>
            </Card>
          ))}
        </div>
      )}

      {tab === 'mock' && (
        <div className="space-y-4">
          <Card>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2"><Sparkles className="w-5 h-5 text-emerald-600" aria-hidden="true" />AI mock test</h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">Gemini writes a new test each time: a random {info.mock.minQuestions}–{info.mock.maxQuestions} questions on the official NSCT syllabus, about 2 minutes per question, no negative marking.</p>
            <div className="grid sm:grid-cols-2 gap-3 mt-4">
              <label className="block">
                <span className="text-sm font-semibold text-slate-700 dark:text-slate-300">BS programme</span>
                <select className="ns-input mt-1 w-full" value={programme} onChange={(e) => { setProgramme(e.target.value); setSubject('full'); }}>
                  {info.programmes.map((p) => <option key={p.code} value={p.code}>{p.name} ({p.code})</option>)}
                </select>
              </label>
              <label className="block">
                <span className="text-sm font-semibold text-slate-700 dark:text-slate-300">Subject</span>
                <select className="ns-input mt-1 w-full" value={subject} onChange={(e) => setSubject(e.target.value)}>
                  <option value="full">Full NSCT mock (75% core + 25% {programme})</option>
                  <option value="core">Section I only — all 10 core courses</option>
                  <option value="domain">Section II only — {prog?.name} courses</option>
                  <optgroup label="One core course">{info.core.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}</optgroup>
                  <optgroup label={`One ${programme} course`}>{(prog?.domain || []).map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}</optgroup>
                </select>
              </label>
            </div>
            {error && <p className="mt-3 text-sm text-red-600 flex items-center gap-2" role="alert"><AlertCircle className="w-4 h-4" />{error}</p>}
            {!info.mock.aiEnabled && <p className="mt-3 text-sm text-amber-700">The AI question writer is offline right now, so a test may not start.</p>}
            <button type="button" onClick={start} disabled={busy || !programme} className="ns-btn-solid mt-4 px-5 py-2.5 rounded-xl text-sm inline-flex items-center gap-2">
              {busy ? <><Loader2 className="w-4 h-4 animate-spin" />Writing your questions… (about 20 seconds)</> : <><Play className="w-4 h-4" />Start mock test</>}
            </button>
          </Card>
          <Card>
            <h2 className="text-base font-bold text-slate-900 dark:text-white mb-2">Your past NSCT mocks</h2>
            {history.length === 0 ? <p className="text-sm text-slate-500">No mock tests yet.</p> : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {history.map((h) => (
                  <li key={h.id} className="py-2 flex justify-between text-sm">
                    <span className="text-slate-700 dark:text-slate-300">{h.programme} · {h.subject === 'full' ? 'Full mock' : h.subject === 'core' ? 'Section I' : h.subject === 'domain' ? 'Section II' : h.subject}<span className="text-xs text-slate-400"> · {new Date(h.createdAt).toLocaleDateString()}</span></span>
                    <span className={`font-semibold ${passResult(pct(h.correct, h.total), 'NSCT').passed ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-600'}`}>{h.correct}/{h.total} ({pct(h.correct, h.total)}%) · {passResult(pct(h.correct, h.total), 'NSCT').label}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}

export default NsctTab;
