import React, { useCallback, useEffect, useState } from 'react';
import { ShieldAlert, Sparkles } from 'lucide-react';
import { adminFetch } from './adminApi.js';
import { Badge, Button, Card, ConfirmButton, Loading, Notice, PageHeader } from './AdminUi.jsx';

/**
 * Mock-test question bank: Gemini writes questions for each entry test in the pattern of its past papers,
 * a second Gemini pass checks every answer, and only confirmed questions are kept. A daily job tops
 * the emptiest tests up; an admin can add more here.
 */
export function AdminQuestionBank() {
  const [rows, setRows] = useState(null);
  const [aiEnabled, setAiEnabled] = useState(true);
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [fill, setFill] = useState(null); // { test, done, total, added }
  const stopRef = React.useRef(false);

  const load = useCallback(async () => {
    try { const d = await adminFetch('/admin/question-bank'); setRows(d.data); setAiEnabled(d.aiEnabled !== false); }
    catch (e) { setError(e.message); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const topUp = async (id) => {
    setBusy(id); setError(''); setMsg('');
    try {
      const { data } = await adminFetch(`/admin/question-bank/${encodeURIComponent(id)}/top-up`, { method: 'POST' });
      if (data.error) setError(`${id}: no questions added — ${data.error}`);
      else setMsg(`${id}: ${data.added} new question${data.added === 1 ? '' : 's'} added${data.rejected ? `, ${data.rejected} dropped because the answer check disagreed` : ''}.`);
      await load();
    } catch (e) { setError(e.message); } finally { setBusy(''); }
  };

  /**
   * Fills every bank on the server: each request only starts a background job (about 4.5 minutes, one at a
   * time), and this page just checks the counts every 15 seconds and starts the next job when one ends.
   * The server keeps working even if this page is hidden for a while.
   */
  const fillAll = async () => {
    stopRef.current = false; setError(''); setMsg('');
    const startTotal = rows.reduce((n, r) => n + r.ai, 0);
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    let idle = 0;
    while (!stopRef.current) {
      let d;
      try { d = await adminFetch('/admin/question-bank'); } catch (e) { setError(e.message); await sleep(15_000); continue; }
      setRows(d.data);
      const left = d.data.filter((r) => r.ai < r.target);
      const total = d.data.reduce((n, r) => n + r.ai, 0);
      if (!left.length) break;
      setFill({ test: d.job?.running ? 'a background job' : 'starting a job', done: d.data.length - left.length, total: d.data.length, added: total - startTotal, have: total, target: d.data.reduce((n, r) => n + r.target, 0) });
      if (!d.job?.running) {
        if (d.job?.lastResult?.error) setError(`Last job: ${d.job.lastResult.error}`);
        try { await adminFetch('/admin/question-bank/fill', { method: 'POST' }); } catch (e) { setError(e.message); }
        idle += 1; if (idle > 12 && total === startTotal) { setError('No questions are being added. Check that Gemini is working, then try again.'); break; }
      }
      await sleep(15_000);
    }
    const d = await adminFetch('/admin/question-bank').catch(() => null);
    if (d) setRows(d.data);
    setFill(null);
    const added = (d?.data ?? rows).reduce((n, r) => n + r.ai, 0) - startTotal;
    setMsg(stopRef.current ? `Stopped. ${added} questions added; a job already running finishes on the server.` : `Every test is full. ${added} questions added.`);
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Mock test questions"
        description="Gemini writes practice questions for each entry test on the topics its past papers cover, at the same level. A second Gemini pass answers every question without seeing the key, and only questions where both agree are kept. Students see them as “AI-generated · past-paper style”; they are not real past-paper questions. Entry tests use only these questions." />
      {!aiEnabled && <Notice>Gemini is not configured on the server, so no questions can be generated.</Notice>}
      {error && <Notice>{error}</Notice>}
      {msg && <Notice kind="success">{msg}</Notice>}
      {rows && (
        <div className="flex flex-wrap items-center gap-3">
          {!fill ? (
            <Button onClick={fillAll} disabled={!!busy || !aiEnabled || rows.every((r) => r.ai >= r.target)}>
              <Sparkles className="w-4 h-4" aria-hidden="true" /> Fill every test to full
            </Button>
          ) : (
            <>
              <p role="status" className="text-sm text-slate-700 dark:text-slate-300">
                Filling in the background ({fill.test}) · {fill.done} of {fill.total} tests full · {fill.have} / {fill.target} questions · {fill.added} added so far.
              </p>
              <Button variant="secondary" onClick={() => { stopRef.current = true; }}>Stop</Button>
            </>
          )}
        </div>
      )}
      <Card title="Tests" description={`Each test aims for ${rows?.[0]?.target ?? 60} AI questions. Each click adds up to 20 (about a minute). A daily job also fills the emptiest tests.`}>
        {!rows ? <Loading /> : (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {rows.map((r) => (
              <li key={r.id} className="py-3 flex flex-wrap items-center gap-3">
                <div className="flex-1 min-w-[12rem]">
                  <p className="font-semibold text-slate-900 dark:text-white">{r.label}</p>
                  <p className="text-xs text-slate-500">{r.subjects.join(' · ')}</p>
                </div>
                <Badge tone={r.ai >= r.target ? 'green' : r.ai > 0 ? 'amber' : 'slate'}>{r.ai} / {r.target} AI</Badge>
                <Button variant="secondary" onClick={() => topUp(r.id)} loading={busy === r.id} disabled={!!busy || !!fill || !aiEnabled || r.ai >= r.target}>
                  <Sparkles className="w-4 h-4" aria-hidden="true" /> Add 20
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <AnswerKeyCheck />
    </div>
  );
}

/**
 * Questions whose real student answers suggest a wrong key (few pick the key, most pick the same other
 * option). Retiring one takes it out of every test; students' past answers are kept.
 */
function AnswerKeyCheck() {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const load = useCallback(async () => {
    try { setRows((await adminFetch('/admin/question-bank/suspects')).data); } catch (e) { setError(e.message); }
  }, []);
  useEffect(() => { load(); }, [load]);
  const retire = async (id) => {
    setBusy(id); setError('');
    try { await adminFetch(`/admin/question-bank/questions/${encodeURIComponent(id)}/retire`, { method: 'POST' }); await load(); }
    catch (e) { setError(e.message); } finally { setBusy(''); }
  };
  return (
    <Card title={<span className="inline-flex items-center gap-2"><ShieldAlert className="w-4 h-4" aria-hidden="true" />Check answer keys</span>}
      description="From students' real answers: a question answered at least 10 times where almost nobody picks the key, often because most pick the same other option, probably has a wrong key.">
      {error && <Notice>{error}</Notice>}
      {!rows ? <Loading /> : !rows.length ? <p className="text-sm text-slate-500">No questions flagged. Keys are checked again as more students answer.</p> : (
        <ul className="divide-y divide-slate-100 dark:divide-slate-800">
          {rows.map((q) => (
            <li key={q.id} className="py-3 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="amber">{q.testType} · {q.subject}</Badge>
                <span className="text-xs text-slate-500">{q.answers} answers</span>
                <span className="flex-1" />
                <ConfirmButton onConfirm={() => retire(q.id)} disabled={!!busy} confirmLabel="Click again to retire">Retire question</ConfirmButton>
              </div>
              <p className="text-sm font-medium text-slate-900 dark:text-white">{q.question}</p>
              <ul className="grid sm:grid-cols-2 gap-1 text-sm">
                {['A', 'B', 'C', 'D'].map((o) => (
                  <li key={o} className={o === String(q.correct).toUpperCase() ? 'font-semibold text-emerald-700 dark:text-emerald-400' : 'text-slate-700 dark:text-slate-300'}>
                    {o}. {q.options[o]} <span className="text-xs text-slate-500">— chosen {q.chosen[o]}×{o === String(q.correct).toUpperCase() ? ' (key)' : ''}</span>
                  </li>
                ))}
              </ul>
              <p className="text-xs text-amber-700 dark:text-amber-400">{q.reason}</p>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

export default AdminQuestionBank;
