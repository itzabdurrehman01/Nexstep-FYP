import React, { useEffect, useMemo, useState } from 'react';
import {
  ListChecks, ChevronLeft, ChevronRight, RotateCcw, Loader2, CheckCircle2, ArrowRight, Sparkles,
  Stethoscope, Cog, Laptop, Briefcase, Scale, Palette, Wrench, HeartHandshake, AlertCircle, Clock, Brain, Cpu,
} from 'lucide-react';
import {
  RIASEC_TYPES, LIKERT, AREAS, RECOMMENDATIONS, recommendationGroup, scoreQuiz,
} from '../../data/interestQuiz.js';
import { buildPersonalQuiz } from '../../data/quizPersonalize.js';
import { isPageAllowedForLevel, levelLabel } from '../../config/educationLevels.js';
import { NAV_ITEMS } from '../../config/navigation.js';
import { useAuth } from '../../context/AuthContext.jsx';

const ICONS = { Stethoscope, Cog, Laptop, Briefcase, Scale, Palette, Wrench, HeartHandshake };
const card = 'rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900';
const btnPrimary = 'inline-flex items-center justify-center gap-2 h-10 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer';
const btnGhost = 'inline-flex items-center justify-center gap-2 h-10 px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 cursor-pointer';
const draftKey = (userId, attempt) => `ns_interest_quiz_draft_${userId || 'guest'}_${attempt}`;

async function loadRiasecPack(userId, attempt, level, stream, interest) {
  const local = buildPersonalQuiz(userId, attempt);
  const params = new URLSearchParams({ attempt: String(attempt || 0) });
  if (level) params.set('level', level);
  if (stream) params.set('stream', stream);
  if (interest) params.set('interest', interest);
  try {
    const res = await fetch(`/api/riasec/questions?${params}`, { credentials: 'include' });
    if (!res.ok) return { ...local, source: 'static' };
    const body = await res.json();
    const questions = Array.isArray(body?.data) ? body.data : [];
    if (questions.length < 12) return { ...local, source: 'static' };
    return {
      riasec: questions,
      psychology: Array.isArray(body.psychology) ? body.psychology : [],
      technical: Array.isArray(body.technical) ? body.technical : [],
      traits: body.traits || {},
      areas: body.areas || {},
      subject: local.subject,
      seed: body.seed || local.seed,
      source: body.source || 'api',
      level: body.level || level,
      stream: body.stream || stream,
    };
  } catch {
    return { ...local, source: 'static' };
  }
}

function Bar({ value, tone = 'bg-emerald-500' }) {
  return <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden"><div className={`h-full ${tone}`} style={{ width: `${value}%` }} /></div>;
}

const SECTION = {
  riasec: { en: 'Part 1 of 3 · Interests (Holland RIASEC)', ur: 'حصہ 1 از 3 · دلچسپیاں (RIASEC)' },
  psych: { en: 'Part 2 of 3 · Psychology (how you work)', ur: 'حصہ 2 از 3 · نفسیات (آپ کا انداز)' },
  tech: { en: 'Part 3 of 3 · Technical (one right answer)', ur: 'حصہ 3 از 3 · تکنیکی (ایک درست جواب)' },
};

/** Parts 2 and 3: the psychology and technical profile and the random-forest career fields with their rules. */
function ProfileResults({ profile, ur }) {
  if (!profile?.fields?.length) return null;
  const traits = profile.traits || {};
  const areas = profile.areas || {};
  const label = (map, k) => (ur ? map[k]?.ur : map[k]?.en) || k;
  return (
    <section className={`${card} p-5 sm:p-6 space-y-5`}>
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">{ur ? 'AI ماڈل (رینڈم فاریسٹ)' : 'AI model (random forest)'}</p>
        <h2 className="mt-1 text-lg font-semibold text-slate-900 dark:text-white">{ur ? 'آپ کے لیے موزوں کیریئر شعبے' : 'Career fields that fit you'}</h2>
        <p className="text-xs text-slate-500">{ur ? 'دلچسپی، نفسیات اور تکنیکی ٹیسٹ تینوں کو ملا کر۔' : 'From all three parts: interests, psychology and technical.'} {profile.method}</p>
      </div>
      {profile.confidence?.level === 'close' && (
        <div role="note" className="flex items-start gap-2 rounded-xl px-4 py-3 text-sm bg-amber-50 text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <div className="space-y-1">
            <p className="font-semibold">{ur ? 'قریبی مقابلہ' : 'Close call'}</p>
            {profile.confidence.reasons.map((r) => <p key={r.en}>{ur ? r.ur : r.en}</p>)}
            {profile.confidence.tip && <p>{ur ? profile.confidence.tip.ur : profile.confidence.tip.en}</p>}
          </div>
        </div>
      )}
      <ol className="space-y-3">
        {profile.fields.map((f, i) => (
          <li key={f.field} className={`rounded-xl px-4 py-3 ${i === 0 ? 'bg-emerald-50 dark:bg-emerald-950/30' : 'bg-slate-50 dark:bg-slate-800/60'}`}>
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-semibold text-slate-900 dark:text-white">{i + 1}. <span data-no-translate>{f.field}</span></p>
              <span className="text-xs font-medium text-slate-600 dark:text-slate-300">{Math.round(f.probability * 100)}%</span>
            </div>
            <div className="mt-1.5"><Bar value={Math.round(f.probability * 100)} /></div>
            {f.rules?.length > 0 && (
              <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
                <span className="font-medium">{ur ? 'قاعدہ:' : 'Rule:'}</span>{' '}
                {ur ? 'اگر ' : 'IF '}
                {f.rules.slice(0, 3).map((r, j) => (
                  <span key={r.feature}>{j > 0 && (ur ? ' اور ' : ' AND ')}<span className="font-medium">{ur ? r.ur : r.en}</span> {r.high ? (ur ? 'زیادہ' : 'is high') : (ur ? 'کم' : 'is low')}</span>
                ))}
                {ur ? ` تو ${f.field}` : ` THEN ${f.field}`}
                <span className="text-slate-500"> — {ur ? `${f.votes} درختوں کا ووٹ` : `${f.votes} of the trees vote for it`}</span>
              </p>
            )}
          </li>
        ))}
      </ol>
      <div className="grid sm:grid-cols-2 gap-6">
        <div className="space-y-2.5">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white"><Brain className="w-4 h-4 text-emerald-600" />{ur ? 'نفسیات' : 'Psychology'}</h3>
          {Object.entries(profile.psychPct || {}).sort((a, b) => b[1] - a[1]).map(([k, v]) => (
            <div key={k}><div className="flex justify-between text-xs mb-1"><span className="text-slate-700 dark:text-slate-200">{label(traits, k)}</span><span className="text-slate-500">{v}%</span></div><Bar value={v} tone="bg-violet-500" /></div>
          ))}
        </div>
        <div className="space-y-2.5">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white"><Cpu className="w-4 h-4 text-emerald-600" />{ur ? 'تکنیکی صلاحیت' : 'Technical aptitude'}</h3>
          {Object.entries(profile.techPct || {}).sort((a, b) => b[1] - a[1]).map(([k, v]) => (
            <div key={k}><div className="flex justify-between text-xs mb-1"><span className="text-slate-700 dark:text-slate-200">{label(areas, k)}</span><span className="text-slate-500">{v}% {ur ? 'درست' : 'right'}</span></div><Bar value={v} tone="bg-blue-500" /></div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Results({ result, level, lang, onRetake, onNavigate, savedAt, marks = 0 }) {
  const ur = lang === 'ur';
  const [matches, setMatches] = useState([]);
  useEffect(() => {
    fetch('/api/career-ai/matches', { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setMatches(Array.isArray(d?.data) ? d.data.slice(0, 3) : []))
      .catch(() => setMatches([]));
  }, [savedAt]); // again once the new result is saved, so the matches use it
  const group = recommendationGroup(level);
  const recs = RECOMMENDATIONS[group];
  const top = result.ranked.slice(0, 3);
  const navLabel = (id) => (ur ? NAV_ITEMS[id]?.labelUr : NAV_ITEMS[id]?.label) || id;
  const allowed = (id) => !level || isPageAllowedForLevel(id, level);
  return (
    <div className="space-y-6">
      <section className={`${card} p-5 sm:p-6 space-y-4`}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">{ur ? 'آپ کا کلسٹر' : 'Your career cluster'}</p>
            <h2 className="mt-1 text-xl font-semibold text-slate-900 dark:text-white">
              {ur ? RIASEC_TYPES[result.code[0]].ur : RIASEC_TYPES[result.code[0]].en}
              <span className="ml-2 text-base font-medium text-slate-500" data-no-translate>({result.code[0]})</span>
            </h2>
            <p className="text-xs text-slate-500">{ur ? 'کوڈ' : 'Code'} <span data-no-translate>{result.code}</span> — {ur ? 'چھ ہالینڈ کلسٹرز میں سے ایک' : 'one of the six Holland clusters'}</p>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
              {result.code.split('').map((l) => (ur ? RIASEC_TYPES[l].ur : RIASEC_TYPES[l].en)).join(' · ')}
            </p>
            {savedAt && <p className="mt-1 text-xs text-slate-500">{ur ? 'محفوظ کیا گیا' : 'Saved'} {new Date(savedAt).toLocaleDateString()}</p>}
          </div>
          <button type="button" onClick={onRetake} className={btnGhost}><RotateCcw className="w-4 h-4" />{ur ? 'دوبارہ دیں' : 'Retake quiz'}</button>
        </div>
        <p className="text-sm text-slate-600 dark:text-slate-300">{ur ? RIASEC_TYPES[result.code[0]].descUr : RIASEC_TYPES[result.code[0]].desc}</p>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-3">
          {Object.entries(result.riasecPct).sort((a, b) => b[1] - a[1]).map(([k, v]) => (
            <div key={k}>
              <div className="flex justify-between text-xs mb-1"><span className="font-medium text-slate-700 dark:text-slate-200">{ur ? RIASEC_TYPES[k].ur : RIASEC_TYPES[k].en} ({k})</span><span className="text-slate-500">{v}%</span></div>
              <Bar value={v} />
            </div>
          ))}
        </div>
      </section>

      <ProfileResults profile={result.profile} ur={ur} />

      <section className="space-y-3">
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">
          {ur ? 'آپ کے لیے موزوں شعبے' : 'Fields that suit you'}{level ? <span className="font-normal text-slate-500"> — {ur ? 'برائے' : 'for'} {levelLabel(level, lang)}</span> : null}
        </h2>
        {top.map((areaId, i) => {
          const area = AREAS[areaId];
          const Icon = ICONS[area.icon] || Sparkles;
          const rec = recs[areaId];
          const links = rec.links.filter(allowed);
          return (
            <article key={areaId} className={`${card} p-5 space-y-3 ${i === 0 ? 'ring-2 ring-emerald-500' : ''}`}>
              <div className="flex items-start gap-3">
                <span className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0"><Icon className="w-5 h-5" /></span>
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">{i + 1}. {ur ? area.ur : area.en}</p>
                    <span className="text-xs font-medium text-slate-500">{result.areaPct[areaId]}% {ur ? 'مطابقت' : 'match'}</span>
                  </div>
                  <div className="mt-1.5"><Bar value={result.areaPct[areaId]} /></div>
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 px-4 py-3">
                <p className="text-sm font-semibold text-slate-900 dark:text-white">{rec.title}</p>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{rec.text}</p>
              </div>
              {links.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {links.map((id) => (
                    <button key={id} type="button" onClick={() => onNavigate?.(id)} className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
                      {navLabel(id)} <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  ))}
                </div>
              )}
            </article>
          );
        })}
      </section>

      <section className={`${card} p-5 space-y-3`}>
        <h2 className="text-sm font-semibold text-slate-900 dark:text-white">{ur ? 'تمام شعبے' : 'All study areas'}</h2>
        <div className="grid sm:grid-cols-2 gap-x-6 gap-y-3">
          {result.ranked.map((a) => (
            <div key={a}>
              <div className="flex justify-between text-xs mb-1"><span className="text-slate-700 dark:text-slate-200">{ur ? AREAS[a].ur : AREAS[a].en}</span><span className="text-slate-500">{result.areaPct[a]}%</span></div>
              <Bar value={result.areaPct[a]} tone="bg-blue-500" />
            </div>
          ))}
        </div>
        <p className="text-xs text-slate-500">
          {marks > 0
            ? (ur ? `یہ کیریئر آپ کے ${RIASEC_TYPES[result.code[0]].ur} نتیجے اور ${marks}% نمبروں کو ملا کر بنے ہیں۔` : `These careers combine your ${RIASEC_TYPES[result.code[0]].en} result with your ${marks}% marks.`)
            : (ur ? 'نمبر پروفائل میں شامل کریں تاکہ یہ نتیجہ نمبروں کے ساتھ ملایا جا سکے۔' : 'Add your marks on your profile so this result is combined with your academic marks.')}
        </p>
        {matches.length > 0 && (
          <ul className="space-y-2">
            {matches.map((m, i) => (
              <li key={m.career?.id || i} className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 px-3 py-2 text-sm">
                <span className="font-medium text-slate-800 dark:text-slate-100 truncate">{i + 1}. {m.career?.title}</span>
                <span className="text-xs text-emerald-700 dark:text-emerald-400 shrink-0">{m.score}%</span>
              </li>
            ))}
          </ul>
        )}
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => onNavigate?.('dashboard')} className={btnPrimary}>{ur ? 'ڈیش بورڈ پر جائیں' : 'Continue to dashboard'}<ArrowRight className="w-4 h-4" /></button>
          {allowed('careerAi') && <button type="button" onClick={() => onNavigate?.('careerAi')} className={btnGhost}><Sparkles className="w-4 h-4" />{ur ? 'میرے کیریئر میچز دیکھیں' : 'See my career matches'}</button>}
        </div>
      </section>
    </div>
  );
}

/** Interest quiz: a unique mix of statements + subject questions for each student. */
export function QuizTab({ profile, onUpdateProfile, onNavigate, lang = 'en' }) {
  const ur = lang === 'ur';
  const { user } = useAuth();
  const userId = user?.id || 'guest';
  const level = profile?.education?.level || null;
  const stream = profile?.education?.stream || profile?.preferredStream || null;
  const interestHint = String(profile?.topRiasecCluster || '').match(/[RIASEC]/)?.[0] || null;
  const [attempt, setAttempt] = useState(0);
  const [pack, setPack] = useState(() => buildPersonalQuiz(userId, 0));
  const [packSource, setPackSource] = useState('static');
  const steps = useMemo(() => [
    ...pack.riasec.slice(0, 30).map((q) => ({ kind: 'riasec', q })),
    ...(pack.psychology || []).map((q) => ({ kind: 'psych', q })),
    ...(pack.technical || []).map((q) => ({ kind: 'tech', q })),
  ], [pack]);
  const [phase, setPhase] = useState('loading'); // loading | intro | quiz | result
  const [step, setStep] = useState(0);
  const [riasecAnswers, setRiasecAnswers] = useState({});
  const [subjectAnswers, setSubjectAnswers] = useState({});
  const [psychAnswers, setPsychAnswers] = useState({});
  const [techAnswers, setTechAnswers] = useState({});
  const answersFor = (kind) => (kind === 'riasec' ? riasecAnswers : kind === 'psych' ? psychAnswers : kind === 'tech' ? techAnswers : subjectAnswers);
  const [result, setResult] = useState(null);
  const [savedAt, setSavedAt] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Show the last saved result if there is one.
  useEffect(() => {
    let alive = true;
    fetch('/api/quiz-results', { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : { data: [] }))
      .then(async (d) => {
        if (!alive) return;
        const rows = d.data || [];
        setAttempt(rows.length);
        const last = rows.find((x) => x.fullScores?.result) || rows[0];
        let startNow = false;
        try { startNow = sessionStorage.getItem('ns_start_quiz') === '1'; sessionStorage.removeItem('ns_start_quiz'); } catch { /* ignore */ }
        if (startNow) {
          setAttempt(rows.length);
          setPhase('intro');
          const next = await loadRiasecPack(userId, rows.length, level, stream, interestHint);
          if (!alive) return;
          setPack(next);
          setPackSource(next.source || 'static');
          setRiasecAnswers({});
          setSubjectAnswers({});
          setPsychAnswers({});
          setTechAnswers({});
          setStep(0);
          setPhase('quiz');
        } else if (last?.fullScores?.result) { setResult(last.fullScores.result); setSavedAt(last.date); setPhase('result'); }
        else setPhase('intro');
      })
      .catch(() => alive && setPhase('intro'));
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (phase !== 'quiz') return;
    try { localStorage.setItem(draftKey(userId, attempt), JSON.stringify({ step, riasec: riasecAnswers, subject: subjectAnswers, psych: psychAnswers, tech: techAnswers })); } catch { /* ignore */ }
  }, [phase, step, riasecAnswers, subjectAnswers, psychAnswers, techAnswers, userId, attempt]);

  const current = steps[step];
  const answered = current ? answersFor(current.kind)[current.q.id] != null : false;
  const doneCount = Object.keys(riasecAnswers).length + Object.keys(psychAnswers).length + Object.keys(techAnswers).length;
  const pct = Math.round((doneCount / Math.max(steps.length, 1)) * 100);

  const beginQuiz = async (nextAttempt = attempt) => {
    setPhase('loading');
    setError('');
    try {
      const next = await loadRiasecPack(userId, nextAttempt, level, stream, interestHint);
      setPack(next);
      setPackSource(next.source || 'static');
      setRiasecAnswers({});
      setSubjectAnswers({});
      setPsychAnswers({});
      setTechAnswers({});
      setStep(0);
      setPhase('quiz');
      try { localStorage.removeItem(draftKey(userId, nextAttempt)); } catch { /* ignore */ }
    } catch {
      setError(ur ? 'سوالات لوڈ نہیں ہو سکے۔' : 'Could not load quiz questions.');
      setPhase('intro');
    }
  };

  const answer = (value) => {
    const set = { riasec: setRiasecAnswers, psych: setPsychAnswers, tech: setTechAnswers }[current.kind] || setSubjectAnswers;
    set((a) => ({ ...a, [current.q.id]: value }));
    // move on automatically
    setTimeout(() => setStep((s) => Math.min(steps.length - 1, s + 1)), 180);
  };

  const finish = async () => {
    const missing = steps.findIndex((st) => answersFor(st.kind)[st.q.id] == null);
    if (missing >= 0) { setStep(missing); setError(ur ? 'براہ کرم تمام سوالات کے جواب دیں۔' : 'Please answer every question — this one was skipped.'); return; }
    setError('');
    const r = scoreQuiz(riasecAnswers, {}, pack.riasec.slice(0, 30), []);
    setSaving(true);
    // Parts 2 and 3: the server scores them (it keeps the technical answer key) and runs the career-field model.
    if (pack.psychology?.length && pack.technical?.length) {
      try {
        const pr = await fetch('/api/riasec/profile', {
          method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ riasecPct: r.riasecPct, psych: psychAnswers, tech: techAnswers }),
        });
        const body = await pr.json().catch(() => null);
        if (pr.ok && body?.data) r.profile = { ...body.data, traits: pack.traits, areas: pack.areas };
      } catch { /* the RIASEC result still stands */ }
    }
    setResult(r); setPhase('result');
    const topArea = AREAS[r.ranked[0]].en;
    const rec = RECOMMENDATIONS[recommendationGroup(level)][r.ranked[0]];
    const interest = `${r.code} - ${r.code.split('').map((l) => RIASEC_TYPES[l].en).join(', ')}`;
    // Unlock the rest of NexStep right away (the profile save runs alongside the result save).
    const profileSave = Promise.resolve(onUpdateProfile?.({ topRiasecCluster: interest })).catch(() => null);
    try {
      const saved = await fetch('/api/quiz-results', {
        method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: r.code,
          topTrait: `${RIASEC_TYPES[r.code[0]].en} · ${topArea}`,
          streamRecommendation: rec.title,
          fullScores: { version: 3, level, stream, source: packSource, seed: pack.seed, result: r, answers: { riasec: riasecAnswers, subject: subjectAnswers, psych: psychAnswers, tech: techAnswers } },
        }),
      });
      if (!saved.ok) throw new Error('Quiz result not saved');
      await profileSave;
      setAttempt((n) => n + 1);
      setSavedAt(new Date().toISOString());
      try { localStorage.removeItem(draftKey(userId, attempt)); } catch { /* ignore */ }
    } catch { setError(ur ? 'نتیجہ محفوظ نہیں ہو سکا۔' : 'Your result could not be saved. It is shown below — try again later.'); }
    finally { setSaving(false); }
  };

  const restart = () => beginQuiz(attempt);

  return (
    <div className="space-y-6 w-full">
      <header className="dash-head ns-pagehead">
        <div>
          <p className="dash-date">{ur ? 'آپ کی دلچسپیاں' : 'What you enjoy'}</p>
            <h1 className="dash-title">{ur ? 'دلچسپی کوئز' : <>Interest <em>quiz</em></>}</h1>
          <p className="dash-context">{ur ? 'تین حصے: 30 دلچسپی کے سوالات، 12 نفسیات، 12 تکنیکی — پھر AI ماڈل موزوں شعبے بتاتا ہے اور نمبروں کے ساتھ ملا کر کیریئر تجویز کرتا ہے۔' : 'Three parts: 30 interest statements, 12 on psychology and 12 technical questions. An AI model then picks the fields that fit you, combined with your marks.'}</p>
        </div>
      </header>

      {error && <p role="alert" className="flex items-start gap-2 rounded-xl px-3 py-2.5 text-sm bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300"><AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />{error}</p>}

      {phase === 'loading' ? (
        <div className="py-16 flex justify-center"><Loader2 className="w-5 h-5 animate-spin text-slate-400" /></div>
      ) : phase === 'intro' ? (
        <section className={`${card} p-6 sm:p-8 space-y-5`}>
          <div className="grid sm:grid-cols-3 gap-4">
            {[[ListChecks, ur ? '54 سوالات، 3 حصے' : '54 questions, 3 parts', ur ? 'دلچسپیاں (RIASEC)، نفسیات، تکنیکی صلاحیت' : 'Interests (RIASEC), psychology and technical aptitude'],
              [Clock, ur ? 'تقریباً 10 منٹ' : 'About 10 minutes', ur ? 'نتیجہ پروفائل میں محفوظ ہوتا ہے' : 'Your result is saved on your profile'],
              [Sparkles, ur ? 'ذاتی رہنمائی' : 'Personal next steps', level ? `${ur ? 'برائے' : 'For'} ${levelLabel(level, lang)}` : (ur ? 'آپ کی جماعت کے مطابق' : 'Matched to your class')]].map(([I, t, d]) => (
              <div key={t} className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-4">
                <I className="w-5 h-5 text-emerald-600" />
                <p className="mt-2 text-sm font-semibold text-slate-900 dark:text-white">{t}</p>
                <p className="mt-0.5 text-xs text-slate-500">{d}</p>
              </div>
            ))}
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-300">{ur ? 'پہلے دو حصوں میں کوئی جواب صحیح یا غلط نہیں — وہی چنیں جو آپ کے بارے میں سچ ہو۔ تیسرے حصے کے ہر سوال کا ایک درست جواب ہے۔' : 'In the first two parts there are no right or wrong answers — choose what is true for you. Each question in the third part has one right answer.'}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => beginQuiz(attempt)} className={btnPrimary}>{ur ? 'کوئز شروع کریں' : 'Start the quiz'}<ChevronRight className="w-4 h-4" /></button>
            {profile?.topRiasecCluster && <button type="button" onClick={() => beginQuiz(attempt)} className={btnGhost}><RotateCcw className="w-4 h-4" />{ur ? 'دلچسپی تبدیل کریں' : 'Change my interest'}</button>}
          </div>
        </section>
      ) : phase === 'quiz' ? (
        <section className={`${card} p-5 sm:p-8 space-y-6`}>
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>{ur ? SECTION[current.kind]?.ur : SECTION[current.kind]?.en}</span>
              <span>{ur ? 'سوال' : 'Question'} {step + 1} / {steps.length}</span>
            </div>
            <Bar value={pct} />
          </div>

          {current.kind === 'riasec' || current.kind === 'psych' ? (
            <div className="space-y-5">
              <p className="text-lg font-semibold text-slate-900 dark:text-white leading-snug">{ur ? current.q.textUr : current.q.textEn}</p>
              <div className="grid grid-cols-1 sm:grid-cols-5 gap-2" role="radiogroup" aria-label="How much do you agree?">
                {LIKERT.map((o) => {
                  const sel = answersFor(current.kind)[current.q.id] === o.value;
                  return (
                    <button key={o.value} type="button" role="radio" aria-checked={sel} onClick={() => answer(o.value)}
                      className={`h-12 sm:h-16 px-3 rounded-xl border text-sm font-medium cursor-pointer transition-colors ${sel ? 'border-emerald-500 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300' : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'}`}>
                      {ur ? o.ur : o.en}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              <p className="text-lg font-semibold text-slate-900 dark:text-white leading-snug">{ur ? (current.q.textUr ?? current.q.ur) : (current.q.textEn ?? current.q.en)}</p>
              <div className="grid sm:grid-cols-2 gap-2" role="radiogroup">
                {current.q.options.map((o, i) => {
                  const sel = answersFor(current.kind)[current.q.id] === i;
                  return (
                    <button key={i} type="button" role="radio" aria-checked={sel} onClick={() => answer(i)}
                      className={`min-h-12 px-4 py-2.5 rounded-xl border text-sm text-start cursor-pointer transition-colors flex items-center gap-2 ${sel ? 'border-emerald-500 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300 font-medium' : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'}`}>
                      {sel && <CheckCircle2 className="w-4 h-4 shrink-0" />}<span>{ur ? o.ur : o.en}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            <button type="button" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0} className={btnGhost}><ChevronLeft className="w-4 h-4" />{ur ? 'پچھلا' : 'Back'}</button>
            {step === steps.length - 1 ? (
              <button type="button" onClick={finish} disabled={!answered || saving} className={btnPrimary}>{saving && <Loader2 className="w-4 h-4 animate-spin" />}{ur ? 'نتیجہ دیکھیں' : 'See my result'}<CheckCircle2 className="w-4 h-4" /></button>
            ) : (
              <button type="button" onClick={() => setStep((s) => Math.min(steps.length - 1, s + 1))} disabled={!answered} className={btnPrimary}>{ur ? 'اگلا' : 'Next'}<ChevronRight className="w-4 h-4" /></button>
            )}
          </div>
        </section>
      ) : result && (
        <Results result={result} level={level} lang={lang} onRetake={restart} onNavigate={onNavigate} savedAt={savedAt}
          marks={Math.max(Number(profile?.marks?.matricPct) || 0, Number(profile?.marks?.fscPct) || 0)} />
      )}
    </div>
  );
}

export default QuizTab;
