import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  BookOpen, CheckCircle2, XCircle, Clock, BarChart3,
  Trophy, Play, RotateCcw, ChevronRight, AlertCircle,
  Loader2, Target, Lightbulb, TrendingUp, Stethoscope, Cog, PenLine, Landmark, Hospital, Crosshair, Dumbbell
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { passMarkFor, passResult } from '../../auth/accountRules.js';

/** Look of each test; the list itself comes from /api/mock-test/options for the student's class and group. */
const TEST_STYLE = {
  MDCAT: { icon: Stethoscope, color: 'emerald' },
  NUMS: { icon: Hospital, color: 'rose' },
  ECAT: { icon: Cog, color: 'blue' },
  NET: { icon: Landmark, color: 'amber' },
  'NTS-NAT': { icon: PenLine, color: 'purple' },
  GAT: { icon: PenLine, color: 'purple' },
};
const withStyle = (test) => ({ ...test, ...(TEST_STYLE[test.id] || { icon: Crosshair, color: 'emerald' }) });
const prettyTestType = (id) => (String(id).startsWith('PLACEMENT_') ? 'Starting test' : id);

const COLOR_MAP = {
  emerald: { bg: 'bg-emerald-50 dark:bg-emerald-950/30', border: 'border-emerald-200 dark:border-emerald-800', text: 'text-emerald-700 dark:text-emerald-300', btn: 'bg-emerald-600 hover:bg-emerald-700' },
  blue:    { bg: 'bg-blue-50 dark:bg-blue-950/30',   border: 'border-blue-200 dark:border-blue-800',   text: 'text-blue-700 dark:text-blue-300',   btn: 'bg-blue-600 hover:bg-blue-700' },
  purple:  { bg: 'bg-blue-50 dark:bg-blue-950/30', border: 'border-blue-200 dark:border-blue-800', text: 'text-blue-700 dark:text-blue-300', btn: 'bg-blue-600 hover:bg-blue-700' },
  amber:   { bg: 'bg-amber-50 dark:bg-amber-950/30',  border: 'border-amber-200 dark:border-amber-800',  text: 'text-amber-700 dark:text-amber-300',  btn: 'bg-amber-600 hover:bg-amber-700' },
  rose:    { bg: 'bg-rose-50 dark:bg-rose-950/30',   border: 'border-rose-200 dark:border-rose-800',   text: 'text-rose-700 dark:text-rose-300',   btn: 'bg-rose-600 hover:bg-rose-700' },
};

// ── Main Component ────────────────────────────────────────────────────────────
export function EntryTestPrepTab({ profile, lang = 'en' }) {
  const { apiFetch } = useAuth();
  const [view, setView]           = useState('home');   // home | setup | test | result
  const [selectedTest, setSelectedTest] = useState(null);
  const [selectedSubject, setSelectedSubject] = useState('');
  const [questionCount, setQuestionCount] = useState(20);
  const [session, setSession]     = useState(null);   // { sessionId, questions, testType }
  const [currentQ, setCurrentQ]   = useState(0);
  const [answers, setAnswers]     = useState({});     // { questionId: 'A'|'B'|'C'|'D'|null }
  const [revealed, setRevealed]   = useState({});     // show explanation after answer
  const [timeLeft, setTimeLeft]   = useState(0);
  const [startTime, setStartTime] = useState(null);
  const [result, setResult]       = useState(null);
  const [history, setHistory]     = useState([]);
  const [loading, setLoading]     = useState(false);
  const [error, setError]         = useState('');
  const [tests, setTests]         = useState(null);   // options for this class / group
  const [placement, setPlacement] = useState(null);   // { completed, lastScore }

  const loadOptions = useCallback(() => {
    apiFetch('/api/mock-test/options').then(r => r.ok ? r.json() : null).then(d => {
      setTests((d?.data || []).map(withStyle));
      setPlacement(d?.placement || null);
    }).catch(() => setTests([]));
  }, [apiFetch]);

  // Load the tests for this class and the history on mount
  useEffect(() => {
    loadOptions();
    apiFetch('/api/mock-test/history').then(r => r.ok ? r.json() : null).then(d => { if (d?.data) setHistory(d.data); }).catch(() => {});
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const openTest = (test) => {
    setSelectedTest(test);
    setSelectedSubject('');
    setQuestionCount(Math.min(test.kind === 'placement' ? test.questionCount : 20, test.questionCount || 20));
    setView('setup');
  };

  // Timer
  useEffect(() => {
    if (view !== 'test' || !session) return;
    const totalSecs = session.questions.length * 90;
    setTimeLeft(totalSecs);
    const interval = setInterval(() => {
      setTimeLeft(t => {
        if (t <= 1) { clearInterval(interval); handleFinish(); return 0; }
        return t - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [view, session]);

  const startTest = async () => {
    if (!selectedTest) return;
    setLoading(true); setError('');
    try {
      const body = { testType: selectedTest.id, questionCount, ...(selectedSubject && { subject: selectedSubject }) };
      const res  = await apiFetch('/api/mock-test/start', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(body) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to start test');
      setSession(data);
      setAnswers({});
      setRevealed({});
      setCurrentQ(0);
      setStartTime(Date.now());
      setView('test');
    } catch (e) { setError(e.message); }
    finally { setLoading(false); }
  };

  const selectAnswer = (qId, choice) => {
    if (answers[qId] !== undefined) return; // locked
    setAnswers(prev => ({ ...prev, [qId]: choice }));
    setRevealed(prev => ({ ...prev, [qId]: true }));
  };

  const handleFinish = async () => {
    if (!session) return;
    setLoading(true);
    const timeTaken = startTime ? Math.round((Date.now() - startTime) / 1000) : null;
    const answersArr = session.questions.map((q) => ({ questionId: q.id, chosen: answers[q.id] || null }));
    try {
      const res  = await apiFetch(`/api/mock-test/${session.sessionId}/finish`, { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ answers: answersArr, timeTakenSecs: timeTaken }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setResult({ ...data, timeTaken, totalQ: session.questions.length, testType: session.testType, answers, questions: session.questions });
      // Refresh history
      apiFetch('/api/mock-test/history').then(r=>r.json()).then(d=>{ if(d?.data) setHistory(d.data); }).catch(()=>{});
      loadOptions();
      setView('result');
    } catch (e) { setError(e.message); }
    finally { setLoading(false); }
  };

  const formatTime = (secs) => `${Math.floor(secs/60).toString().padStart(2,'0')}:${(secs%60).toString().padStart(2,'0')}`;

  // ── Home view ──────────────────────────────────────────────────────────────
  if (view === 'home') return (
    <div className="w-full space-y-8 pb-12">
      {/* Header */}
      <header className="dash-head ns-pagehead"><div>
        <p className="dash-date">{lang === 'ur' ? 'موک ٹیسٹ' : 'Mock tests'}</p>
        <h1 className="dash-title">{lang === 'ur' ? 'اپنی جماعت کے مطابق ٹیسٹ دیں' : <>Tests for your <em>class</em></>}</h1>
        <p className="dash-context">
          {lang === 'ur' ? 'پہلے آغاز کا ٹیسٹ دیں، پھر اپنے گروپ کے داخلہ ٹیسٹ کی مشق کریں۔' : 'Start with your class\'s starting test, then practise the entry tests that fit your group. Results are saved for your class.'}
        </p>
      </div></header>

      {tests === null && <p className="text-center text-sm text-slate-500 inline-flex items-center gap-2 w-full justify-center"><Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> Loading your tests…</p>}

      {/* Starting test — always first */}
      {tests?.filter(t => t.kind === 'placement').map(test => (
        <div key={test.id} className="p-5 sm:p-6 rounded-2xl border-2 border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/30 flex flex-col sm:flex-row sm:items-center gap-4">
          <span className="w-12 h-12 rounded-xl bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0"><Crosshair className="w-6 h-6" strokeWidth={1.75} aria-hidden="true" /></span>
          <div className="flex-1 min-w-0">
            <h2 className="font-bold text-lg text-emerald-800 dark:text-emerald-200">{test.label}</h2>
            <p className="text-sm text-slate-600 dark:text-slate-300">{test.desc} {test.questionCount} questions · {test.subjects.join(', ')}</p>
            {placement?.completed && <p className="text-xs text-emerald-700 dark:text-emerald-300 mt-1 font-semibold">Last score: {Math.round(placement.lastScore)}%</p>}
          </div>
          <button type="button" onClick={() => openTest(test)} className="ns-btn ns-btn-primary inline-flex items-center gap-2 shrink-0">
            <Play className="w-4 h-4" aria-hidden="true" /> {placement?.completed ? 'Retake starting test' : 'Start starting test'}
          </button>
        </div>
      ))}

      {tests && tests.some(t => t.kind === 'entry') && (
        <h2 className="text-lg font-bold text-slate-800 dark:text-white">{lang === 'ur' ? 'آپ کے گروپ کے داخلہ ٹیسٹ' : 'Entry tests for your group'}</h2>
      )}
      {tests && !tests.some(t => t.kind === 'entry') && (
        <p className="text-sm text-slate-500">{lang === 'ur' ? 'داخلہ ٹیسٹ جماعت 11 اور 12، ڈی اے ای اور یونیورسٹی کے لیے ہیں۔' : 'Entry-test practice opens in Class 11. Until then, the starting test shows where to focus.'}</p>
      )}

      {/* Entry test cards, most relevant for the student's group first */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {(tests || []).filter(t => t.kind === 'entry').map(test => {
          const c = COLOR_MAP[test.color];
          return (
            <motion.button key={test.id} whileHover={{ y: -3 }} whileTap={{ scale: 0.98 }}
              onClick={() => openTest(test)}
              className={`text-left p-5 rounded-2xl border-2 ${c.bg} ${c.border} transition-all`}>
              <div className="mb-3 w-11 h-11 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 flex items-center justify-center">{React.createElement(test.icon, { className: "w-5 h-5", strokeWidth: 1.75, "aria-hidden": true })}</div>
              <h3 className={`font-bold text-lg ${c.text}`}>{test.label}</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{test.desc}</p>
              {typeof test.predictedScore === 'number' && (
                <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 mt-1" title="From NexStep's IRT model, which learns from every answer students give">Predicted score: about {test.predictedScore}%</p>
              )}
              <div className="flex flex-wrap gap-1 mt-3">
                {test.subjects.map(s => (
                  <span key={s} className="px-2 py-0.5 rounded-full bg-white/60 dark:bg-slate-800/60 text-xs text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">{s}</span>
                ))}
              </div>
            </motion.button>
          );
        })}
      </div>

      {/* History */}
      {history.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-lg font-bold text-slate-800 dark:text-white flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-emerald-600" /> Recent Sessions
          </h2>
          <div className="space-y-2">
            {history.slice(0, 5).map((s, i) => (
              <div key={s.id || i} className="flex items-center justify-between p-4 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                <div>
                  <span className="font-semibold text-sm text-slate-800 dark:text-white">{prettyTestType(s.test_type)}</span>
                  {s.subject_filter && <span className="text-xs text-slate-500 ml-2">· {s.subject_filter}</span>}
                  <div className="text-xs text-slate-400 mt-0.5">{s.total_questions} questions · {new Date(s.started_at).toLocaleDateString('en-PK')}</div>
                </div>
                <div className={`text-xl font-black ${Number(s.score_pct) >= 70 ? 'text-emerald-600' : Number(s.score_pct) >= 50 ? 'text-amber-600' : 'text-red-500'}`}>
                  {Math.round(Number(s.score_pct))}%
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );

  // ── Setup view ─────────────────────────────────────────────────────────────
  if (view === 'setup' && selectedTest) {
    const c = COLOR_MAP[selectedTest.color];
    return (
      <div className="max-w-lg mx-auto space-y-6 pt-6">
        <button onClick={() => setView('home')} className="flex items-center gap-2 text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 text-sm">
          ← Back
        </button>
        <div className={`p-6 rounded-2xl border-2 ${c.bg} ${c.border} space-y-5`}>
          <div className="flex items-center gap-3">
            <span className="w-12 h-12 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">{React.createElement(selectedTest.icon, { className: "w-6 h-6", strokeWidth: 1.75, "aria-hidden": true })}</span>
            <div><h2 className={`text-xl font-bold ${c.text}`}>{selectedTest.label}</h2><p className="text-xs text-slate-500">{selectedTest.desc}</p></div>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">Subject (optional — leave blank for mixed)</label>
            <select value={selectedSubject} onChange={e => setSelectedSubject(e.target.value)}
              className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-sm text-slate-800 dark:text-white">
              <option value="">All subjects (mixed)</option>
              {selectedTest.subjects.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">Number of questions: {questionCount}</label>
            {/* Never offer more questions than the bank has for this test. */}
            <input type="range" min="5" max={Math.max(5, Math.min(40, selectedTest.questionCount || 40))} step="1" value={questionCount} onChange={e => setQuestionCount(Number(e.target.value))}
              className="w-full accent-emerald-600" />
            <div className="flex justify-between text-xs text-slate-400"><span>5 (quick)</span><span>{Math.max(5, Math.min(40, selectedTest.questionCount || 40))} available</span></div>
          </div>

          <div className="p-3 rounded-xl bg-white/60 dark:bg-slate-800/60 text-xs text-slate-600 dark:text-slate-300 space-y-1">
            <div className="flex items-center gap-2"><Clock className="w-3.5 h-3.5" /> Estimated time: ~{Math.round(questionCount * 1.5)} minutes</div>
            <div className="flex items-center gap-2"><Target className="w-3.5 h-3.5" /> Pass mark: {passMarkFor(selectedTest.id)}% · merit benchmark: 70%</div>
          </div>

          {error && <p className="text-sm text-red-500 flex items-center gap-1"><AlertCircle className="w-4 h-4"/>{error}</p>}

          <button onClick={startTest} disabled={loading}
            className={`w-full py-3 rounded-xl text-white font-bold flex items-center justify-center gap-2 ${c.btn} disabled:opacity-60 transition-all`}>
            {loading ? <Loader2 className="w-4 h-4 animate-spin"/> : <Play className="w-4 h-4"/>}
            {loading ? 'Loading questions...' : 'Start Practice Test'}
          </button>
        </div>
      </div>
    );
  }

  // ── Test view ──────────────────────────────────────────────────────────────
  if (view === 'test' && session) {
    const q = session.questions[currentQ];
    const answered = answers[q.id] !== undefined;
    const chosenAns = answers[q.id];
    const isRevealed = revealed[q.id];
    const progress = Math.round(((currentQ + 1) / session.questions.length) * 100);
    const timerColor = timeLeft < 60 ? 'text-red-500' : timeLeft < 180 ? 'text-amber-500' : 'text-emerald-600';
    const diffBadge = { Easy: 'bg-emerald-100 text-emerald-700', Medium: 'bg-amber-100 text-amber-700', Hard: 'bg-red-100 text-red-700' }[q.difficulty] || '';

    return (
      <div className="max-w-2xl mx-auto space-y-4 pb-12">
        {/* Top bar */}
        <div className="flex items-center justify-between p-3 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 sticky top-0 z-10">
          <div className="text-sm text-slate-500">{currentQ + 1} / {session.questions.length}</div>
          <div className="flex-1 mx-4">
            <div className="w-full h-2 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
              <div className="h-2 bg-emerald-500 rounded-full transition-all" style={{ width: `${progress}%` }} />
            </div>
          </div>
          <div className={`font-mono font-bold text-sm flex items-center gap-1 ${timerColor}`}>
            <Clock className="w-4 h-4" />{formatTime(timeLeft)}
          </div>
        </div>

        {/* Question card */}
        <AnimatePresence mode="wait">
          <motion.div key={q.id} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}
            className="p-6 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-3 flex-wrap">
                  <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300">{q.subject}</span>
                  {q.source === 'ai'
                    ? <span className="text-xs px-2 py-0.5 rounded-full bg-[var(--ns-surface-2)] text-[var(--ns-text-muted)]" title="Written by Gemini on the topics this test's past papers cover, and answer-checked. Not a real past-paper question.">AI-generated · past-paper style</span>
                    : q.chapter && <span className="text-xs text-[var(--ns-text-muted)]">{q.chapter}</span>}
                  <span className={`text-xs px-2 py-0.5 rounded-full font-semibold ${diffBadge}`}>{q.difficulty}</span>
                </div>
                <p className="text-slate-800 dark:text-white font-medium leading-relaxed">{q.question}</p>
              </div>
            </div>

            {/* Options */}
            <div className="space-y-2">
              {['A','B','C','D'].map(opt => {
                const optText = q.options[opt];
                let style = 'bg-slate-50 dark:bg-slate-700/50 border-slate-200 dark:border-slate-600 hover:border-emerald-400 cursor-pointer';
                if (isRevealed) {
                  // After answering, show correct (from session data — we need to check)
                  if (chosenAns === opt && chosenAns === (q._correct || chosenAns)) {
                    style = 'bg-emerald-50 dark:bg-emerald-900/30 border-emerald-400 cursor-default';
                  } else if (chosenAns === opt) {
                    style = 'bg-red-50 dark:bg-red-900/30 border-red-400 cursor-default';
                  } else {
                    style = 'bg-slate-50 dark:bg-slate-700/50 border-slate-200 dark:border-slate-600 cursor-default opacity-60';
                  }
                } else if (chosenAns === opt) {
                  style = 'bg-emerald-50 dark:bg-emerald-900/30 border-emerald-400 cursor-default';
                }
                return (
                  <button key={opt} onClick={() => selectAnswer(q.id, opt)} disabled={answered}
                    className={`w-full flex items-start gap-3 p-3.5 rounded-xl border-2 text-left text-sm transition-all ${style}`}>
                    <span className="font-bold text-slate-600 dark:text-slate-300 shrink-0 w-5">{opt}.</span>
                    <span className="text-slate-700 dark:text-slate-200">{optText}</span>
                  </button>
                );
              })}
            </div>

            {/* Explanation */}
            {isRevealed && q._explanation && (
              <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }}
                className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800">
                <div className="flex items-start gap-2 text-sm text-blue-800 dark:text-blue-300">
                  <Lightbulb className="w-4 h-4 shrink-0 mt-0.5 text-blue-600" />
                  <span>{q._explanation}</span>
                </div>
              </motion.div>
            )}
          </motion.div>
        </AnimatePresence>

        {/* Navigation */}
        <div className="flex gap-3">
          {currentQ > 0 && (
            <button onClick={() => setCurrentQ(i => i - 1)} className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800">
              ← Previous
            </button>
          )}
          {currentQ < session.questions.length - 1 ? (
            <button onClick={() => setCurrentQ(i => i + 1)} className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold flex items-center justify-center gap-2">
              Next <ChevronRight className="w-4 h-4" />
            </button>
          ) : (
            <button onClick={handleFinish} disabled={loading}
              className="flex-1 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-60">
              {loading ? <Loader2 className="w-4 h-4 animate-spin"/> : <Trophy className="w-4 h-4"/>}
              {loading ? 'Submitting...' : 'Finish & See Results'}
            </button>
          )}
        </div>

        {/* Skip to end */}
        {Object.keys(answers).length > 0 && (
          <button onClick={handleFinish} className="w-full text-center text-xs text-slate-400 hover:text-slate-600 py-1">
            Submit all answered ({Object.keys(answers).length}/{session.questions.length}) and finish
          </button>
        )}
      </div>
    );
  }

  // ── Result view ─────────────────────────────────────────────────────────────
  if (view === 'result' && result) {
    const pct = result.scorePct;
    const outcome = typeof result.passed === 'boolean'
      ? { passed: result.passed, passMark: result.passMark, label: result.passed ? 'Pass' : 'Fail' }
      : passResult(pct, result.testType);
    const grade = pct >= 80 ? { label: 'Excellent', color: 'text-emerald-600', bg: 'bg-emerald-50 dark:bg-emerald-950/30', emoji: Trophy }
                : pct >= 70 ? { label: 'Good',      color: 'text-blue-600',    bg: 'bg-blue-50 dark:bg-blue-950/30',    emoji: Crosshair }
                : pct >= 50 ? { label: 'Average',   color: 'text-amber-600',   bg: 'bg-amber-50 dark:bg-amber-950/30',  emoji: BookOpen }
                :             { label: 'Needs Work', color: 'text-red-600',     bg: 'bg-red-50 dark:bg-red-950/30',     emoji: Dumbbell };
    return (
      <div className="max-w-lg mx-auto space-y-6 py-8">
        <div className={`p-8 rounded-2xl text-center space-y-4 ${grade.bg}`}>
          <div className={`w-16 h-16 mx-auto rounded-2xl flex items-center justify-center ${grade.bg} ${grade.color}`}>{React.createElement(grade.emoji, { className: "w-8 h-8", strokeWidth: 1.75, "aria-hidden": true })}</div>
          <h2 className={`text-4xl font-black ${grade.color}`}>{pct}%</h2>
          <p className={`text-xl font-bold ${grade.color}`}>{grade.label}</p>
          <p className={`inline-block px-3 py-1 rounded-full text-sm font-bold ${outcome.passed ? 'bg-emerald-600 text-white' : 'bg-red-600 text-white'}`}>
            {outcome.label} · pass mark {outcome.passMark}%
          </p>
          <p className="text-sm text-slate-600 dark:text-slate-400">{result.message}</p>
        </div>
        <div className="grid grid-cols-3 gap-3">
          {[
            { label:'Correct', value: result.correct, color:'text-emerald-600', icon: CheckCircle2 },
            { label:'Incorrect', value: result.incorrect, color:'text-red-500', icon: XCircle },
            { label:'Skipped', value: result.skipped, color:'text-amber-600', icon: AlertCircle },
          ].map(({ label, value, color, icon: Icon }) => (
            <div key={label} className="p-4 bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 text-center">
              <Icon className={`w-5 h-5 mx-auto mb-1 ${color}`} />
              <div className={`text-2xl font-black ${color}`}>{value}</div>
              <div className="text-xs text-slate-500">{label}</div>
            </div>
          ))}
        </div>
        {result.timeTaken && (
          <p className="text-center text-sm text-slate-500">
            <Clock className="inline w-4 h-4 mr-1" />Time taken: {formatTime(result.timeTaken)}
          </p>
        )}
        <div className="flex gap-3">
          <button onClick={() => { setView('home'); setSession(null); setResult(null); }}
            className="flex-1 py-3 rounded-xl border-2 border-slate-200 dark:border-slate-700 text-sm font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-center gap-2">
            <RotateCcw className="w-4 h-4" /> Home
          </button>
          <button onClick={() => { setView('setup'); setSession(null); setResult(null); setAnswers({}); }}
            className="flex-1 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold flex items-center justify-center gap-2">
            <Play className="w-4 h-4" /> Try Again
          </button>
        </div>
      </div>
    );
  }

  return null;
}
