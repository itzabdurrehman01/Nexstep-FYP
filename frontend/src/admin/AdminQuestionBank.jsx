import React, { useCallback, useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { adminFetch } from './adminApi.js';
import { Badge, Button, Card, Loading, Notice, PageHeader } from './AdminUi.jsx';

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

  /** Tops every test up to its target, one request at a time, until full (or a test stops getting new questions). */
  const fillAll = async () => {
    stopRef.current = false; setError(''); setMsg('');
    let list = rows.filter((r) => r.ai < r.target);
    let added = 0;
    for (const [i, r] of list.entries()) {
      let have = r.ai;
      while (have < r.target && !stopRef.current) {
        setFill({ test: r.label, done: i, total: list.length, added, have, target: r.target });
        try {
          const { data } = await adminFetch(`/admin/question-bank/${encodeURIComponent(r.id)}/top-up?max=${Math.min(40, r.target - have)}`, { method: 'POST' });
          if (!data.added) { setError(`${r.label}: stopped — ${data.error || 'no new questions passed the answer check this time'}. Try again later.`); break; }
          have += data.added; added += data.added;
        } catch (e) { setError(`${r.label}: ${e.message}`); break; }
      }
      if (stopRef.current) break;
    }
    setFill(null);
    setMsg(stopRef.current ? `Stopped. ${added} questions added.` : `Done. ${added} questions added.`);
    await load();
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
                Filling {fill.test} ({fill.have} / {fill.target}) · test {fill.done + 1} of {fill.total} · {fill.added} added so far. Keep this page open.
              </p>
              <Button variant="secondary" onClick={() => { stopRef.current = true; }}>Stop after this batch</Button>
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
    </div>
  );
}

export default AdminQuestionBank;
