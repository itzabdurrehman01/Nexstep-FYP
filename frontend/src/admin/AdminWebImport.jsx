import React, { useCallback, useEffect, useState } from 'react';
import { Globe, ShieldAlert, ShieldCheck, ExternalLink, RefreshCw, Bot, Flag } from 'lucide-react';
import { adminFetch, formatDateTime } from './adminApi.js';
import { Badge, Button, Card, ConfirmButton, Empty, Loading, Notice, PageHeader, inputClass } from './AdminUi.jsx';

/**
 * Web import — fetch one official page, let Gemini extract records and check the page for risks,
 * then approve the records you want. Nothing reaches students before approval.
 */
const TYPES = [
  { id: 'scholarships', label: 'Scholarships' },
  { id: 'jobs', label: 'Jobs' },
  { id: 'courses', label: 'Courses' },
  { id: 'universities', label: 'Universities' },
];
const RISK_TONE = { low: 'green', medium: 'amber', high: 'red' };

const TYPE_LABEL = { scholarships: 'scholarships', jobs: 'jobs', courses: 'courses', universities: 'universities', entry_tests: 'entry test dates', merit_cutoffs: 'merit cut-offs' };
const ACTION = { create: ['emerald', 'New'], update: ['amber', 'Change'], restore: ['blue', 'Listed again'], remove: ['red', 'Removed from source'] };
const VERDICT = { fake: ['red', 'Looks fake — blocked'], suspicious: ['amber', 'Suspicious'], clean: ['green', 'Passed fake-data check'] };

function recordTitle(r) {
  if (r.programName) return `${r.institutionName} — ${r.programName}${r.academicYear ? ` (${r.academicYear})` : ''}`;
  return r.name || r.title || '(untitled)';
}

const show = (v) => {
  if (v === null || v === undefined || v === '') return '(empty)';
  if (Array.isArray(v)) return v.join(', ');
  return /^\d{4}-\d{2}-\d{2}T/.test(String(v)) ? String(v).slice(0, 10) : String(v);
};

const STATUS = {
  PENDING: ['blue', 'Waiting for review'], REJECTED: ['slate', 'Rejected'], SUPERSEDED: ['slate', 'Replaced by a newer scan'], REVIEWED: ['green', 'Reviewed'],
  AUTO_APPLIED: ['green', 'Published automatically'],
};

function ImportCard({ imp, onDone }) {
  const pending = imp.status === 'PENDING';
  // Flagged records start unticked; a "fake" one can only be ticked after the admin confirms it is genuine.
  const [picked, setPicked] = useState(() => new Set(imp.risk === 'high' && imp.origin !== 'scheduled' ? [] : imp.records.map((r, i) => (r.assessment && r.assessment.verdict !== 'clean' ? -1 : i)).filter((i) => i >= 0)));
  const [overrides, setOverrides] = useState(() => new Set());
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const toggle = (i) => setPicked((s) => { const n = new Set(s); if (n.has(i)) n.delete(i); else n.add(i); return n; });
  const approve = async () => {
    setBusy(true); setErr(''); setMsg('');
    try {
      const d = await adminFetch(`/admin/web-import/${imp.id}/approve`, { method: 'POST', body: { indexes: [...picked], overrides: [...overrides] } });
      const failed = d.data.results.filter((r) => !r.ok);
      setMsg(`${d.data.saved} saved to the live site.${failed.length ? ` ${failed.length} not saved: ${failed.map((f) => `#${f.index + 1} ${f.error}`).join('; ')}` : ''}`);
      onDone();
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };
  const reject = async () => {
    setBusy(true); setErr('');
    try { await adminFetch(`/admin/web-import/${imp.id}/reject`, { method: 'POST' }); onDone(); } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };

  return (
    <Card
      title={imp.title || imp.url}
      description={`${TYPE_LABEL[imp.type] || imp.type} · ${imp.records.length} ${imp.origin === 'scheduled' ? 'change(s)' : 'found'} · ${formatDateTime(imp.createdAt)}${imp.createdBy ? ` · by ${imp.createdBy}` : ''}`}
      actions={(
        <div className="flex items-center gap-2">
          {imp.origin === 'scheduled' && <Badge tone="slate">Automatic scan</Badge>}
          <Badge tone={RISK_TONE[imp.risk] || 'slate'}>{imp.risk} risk</Badge>
          <Badge tone={(STATUS[imp.status] || STATUS.REVIEWED)[0]}>{(STATUS[imp.status] || STATUS.REVIEWED)[1]}</Badge>
        </div>
      )}>
      <a href={imp.url} target="_blank" rel="noopener noreferrer" className="text-xs text-emerald-700 dark:text-emerald-400 hover:underline inline-flex items-center gap-1 break-all">{imp.url}<ExternalLink className="w-3 h-3 shrink-0" /></a>
      {imp.summary && <p className="text-sm text-slate-600 dark:text-slate-300 mt-2">{imp.summary}</p>}

      <div className={`mt-3 p-3 rounded-xl text-sm ${imp.issues.length ? 'bg-amber-50 dark:bg-amber-950/30' : 'bg-emerald-50 dark:bg-emerald-950/30'}`}>
        <p className="font-medium flex items-center gap-1.5 text-slate-900 dark:text-white">
          {imp.issues.length ? <ShieldAlert className="w-4 h-4 text-amber-600" /> : <ShieldCheck className="w-4 h-4 text-emerald-600" />}
          {imp.origin === 'scheduled' ? 'Notes' : 'Security check'} {imp.issues.length ? `— ${imp.issues.length} ${imp.origin === 'scheduled' ? 'to look at' : `warning${imp.issues.length === 1 ? '' : 's'}`}` : '— no problems found'}
        </p>
        {imp.issues.length > 0 && <ul className="mt-1 list-disc pl-6 text-slate-700 dark:text-slate-300">{imp.issues.map((x) => <li key={x}>{x}</li>)}</ul>}
        {imp.risk === 'high' && pending && <p className="mt-1 text-red-700 dark:text-red-400">High risk: nothing is selected. Check the page yourself before approving anything.</p>}
      </div>

      {imp.records.length === 0 ? <p className="text-sm text-slate-500 mt-3">No records were found on this page.</p> : (
        <ul className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
          {imp.records.map((rec, i) => (
            <li key={i} className="py-2.5 flex gap-3">
              {pending && <input type="checkbox" className="mt-1 w-4 h-4 accent-emerald-600 disabled:opacity-40" checked={picked.has(i)} onChange={() => toggle(i)}
                disabled={rec.assessment?.verdict === 'fake' && !overrides.has(i)} aria-label={`Select ${recordTitle(rec.data)}`} />}
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-slate-900 dark:text-white">
                  {i + 1}. {recordTitle(rec.data)}
                  {rec.action && ACTION[rec.action] && <span className="ml-2"><Badge tone={ACTION[rec.action][0] === 'emerald' ? 'green' : ACTION[rec.action][0]}>{ACTION[rec.action][1]}</Badge></span>}
                  {rec.assessment && <span className="ml-1"><Badge tone={VERDICT[rec.assessment.verdict]?.[0] || 'slate'}>{VERDICT[rec.assessment.verdict]?.[1] || rec.assessment.verdict}</Badge></span>}
                </p>
                {rec.reason && <p className="text-xs text-slate-600 dark:text-slate-300">{rec.reason}</p>}
                {rec.assessment?.reasons?.length > 0 && (
                  <ul className="mt-1 text-xs text-red-700 dark:text-red-300 list-disc pl-5">{rec.assessment.reasons.map((x) => <li key={x}>{x}</li>)}</ul>
                )}
                {pending && rec.assessment?.verdict === 'fake' && (
                  <label className="mt-1 inline-flex items-center gap-1.5 text-xs text-slate-700 dark:text-slate-300">
                    <input type="checkbox" className="w-3.5 h-3.5 accent-red-600" checked={overrides.has(i)}
                      onChange={() => setOverrides((s) => { const n = new Set(s); if (n.has(i)) { n.delete(i); setPicked((p) => { const q = new Set(p); q.delete(i); return q; }); } else n.add(i); return n; })} />
                    I checked with the organisation that this is genuine
                  </label>
                )}
                {(rec.action === 'update' || rec.action === 'restore') && rec.changes && Object.keys(rec.changes).length ? (
                  <p className="text-xs text-slate-600 dark:text-slate-300 break-words">
                    {Object.entries(rec.changes).map(([k, c]) => `${k}: ${show(c.from)} → ${show(c.to)}`).join(' · ')}
                  </p>
                ) : (
                  <p className="text-xs text-slate-500 break-words">
                    {Object.entries(rec.data).filter(([k]) => !['name', 'title', 'description', 'institutionName', 'programName'].includes(k)).map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : v}`).join(' · ')}
                  </p>
                )}
                {rec.sourceUrl && <a href={rec.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-[11px] text-emerald-700 dark:text-emerald-400 hover:underline break-all">{rec.sourceUrl}</a>}
                {rec.data.description && <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 line-clamp-2">{rec.data.description}</p>}
                {rec.notes?.length > 0 && <p className="text-xs text-amber-700 dark:text-amber-400 mt-0.5">{rec.notes.join('; ')}</p>}
              </div>
            </li>
          ))}
        </ul>
      )}

      {pending && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button onClick={approve} loading={busy} disabled={picked.size === 0}>Approve {picked.size} selected</Button>
          <ConfirmButton onConfirm={reject} disabled={busy} confirmLabel="Click again to reject">Reject all</ConfirmButton>
        </div>
      )}
      <div className="mt-2"><Notice kind="success">{msg}</Notice><Notice>{err}</Notice></div>
    </Card>
  );
}

const RUN_TONE = { QUEUED: 'blue', NO_CHANGE: 'green', ALREADY_QUEUED: 'blue', FAILED: 'red', BUSY: 'amber', AUTO_APPLIED: 'green' };
const RUN_LABEL = { QUEUED: 'Changes queued', NO_CHANGE: 'No changes', ALREADY_QUEUED: 'Already queued', FAILED: 'Failed', BUSY: 'Running', AUTO_APPLIED: 'Updated automatically' };

/** The official sites NexStep reads on a schedule; their changes appear in the list below. */
function LiveSources({ onRan }) {
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const load = useCallback(() => {
    adminFetch('/admin/live-sources').then((d) => setData(d.data)).catch((e) => { setData({ sources: [], runs: [] }); setErr(e.message); });
  }, []);
  useEffect(() => { load(); }, [load]);
  const run = async (slug) => {
    setBusy(slug); setErr(''); setMsg('');
    try {
      const d = await adminFetch(`/admin/live-sources/${slug}/run`, { method: 'POST' });
      const r = d.data;
      if (r.status === 'BUSY') { setErr(r.notes?.[0] || 'A check of this source is already running.'); load(); return; }
      setMsg(r.status === 'FAILED' ? '' : `${r.recordsFound} read, ${r.unchanged} unchanged${r.autoApplied ? `, ${r.autoApplied} published automatically` : ''}, ${r.queued} queued for review.`);
      if (r.status === 'FAILED') setErr(`The check failed: ${r.error}. Published data was not changed.`);
      load(); onRan();
    } catch (e) { setErr(e.message); } finally { setBusy(''); }
  };
  return (
    <Card title="Automatic sources" description="NexStep reads these official pages on a schedule (robots.txt respected, one request every few seconds). New, changed and removed items are found each run. Government jobs (NJP) and DigiSkills courses update automatically when they pass the fake-data check; everything else waits below for your approval. A failed check never changes published data.">
      {data === null ? <Loading label="Loading sources…" /> : (
        <ul className="divide-y divide-slate-100 dark:divide-slate-800">
          {data.sources.map((s) => (
            <li key={s.slug} className="py-2.5 flex flex-col sm:flex-row sm:items-center gap-2">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-slate-900 dark:text-white flex items-center gap-2">
                  {s.name}
                  {s.lastStatus && <Badge tone={RUN_TONE[s.lastStatus] || 'slate'}>{RUN_LABEL[s.lastStatus] || s.lastStatus}</Badge>}
                </p>
                <p className="text-xs text-slate-500">
                  <a href={s.officialUrl} target="_blank" rel="noopener noreferrer" className="hover:underline">{s.publisher}</a>
                  {' · '}every {s.refreshDays === 1 ? 'day' : `${s.refreshDays} days`}
                  {' · '}last checked {s.lastCheckedAt ? formatDateTime(s.lastCheckedAt) : 'never'}
                  {s.nextRunAt ? ` · next ${formatDateTime(s.nextRunAt)}` : ''}
                </p>
                {s.lastStatus === 'FAILED' && s.lastError && <p className="text-xs text-red-700 dark:text-red-400 mt-0.5">{s.lastError}</p>}
              </div>
              <Button onClick={() => run(s.slug)} loading={busy === s.slug} disabled={!!busy}><RefreshCw className="w-4 h-4" />Check now</Button>
            </li>
          ))}
        </ul>
      )}
      {busy && <p className="text-xs text-slate-500 mt-2">Reading the official pages slowly, one request every few seconds — this can take up to a minute.</p>}
      <div className="mt-2"><Notice kind="success">{msg}</Notice><Notice>{err}</Notice></div>
    </Card>
  );
}

/** The trained fake-job detector: its test results, and the admin switch that lets it block jobs (ML guardrail). */
function FraudModelCard() {
  const [m, setM] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => { adminFetch('/admin/live-sources/fraud-model').then((d) => setM(d.data)).catch((e) => setErr(e.message)); }, []);
  const decide = async (approve) => {
    setBusy(true); setErr('');
    try { setM((await adminFetch('/admin/live-sources/fraud-model/approve', { method: 'POST', body: { approve } })).data); }
    catch (e) { setErr(e.message); } finally { setBusy(false); }
  };
  const approved = m?.approvalStatus === 'APPROVED';
  const pct = (x) => (x == null ? '—' : `${Math.round(x * 1000) / 10}%`);
  return (
    <Card title={<span className="inline-flex items-center gap-2"><Bot className="w-4 h-4" />AI fake-job detector</span>}
      description="Trained on 17,879 labelled job ads (EMSCAD) plus real Pakistani government ads from the National Jobs Portal. Scam rules for Pakistan (fees by JazzCash/Easypaisa, CNIC requests, ‘no test’ government jobs) always apply on top."
      actions={m && <Badge tone={approved ? 'green' : 'amber'}>{approved ? 'Approved — blocks fake jobs' : 'Pending — advisory only'}</Badge>}>
      {!m ? (err ? <Notice>{err}</Notice> : <Loading label="Loading model…" />) : (
        <>
          <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
            {[['Precision', pct(m.metrics.precision)], ['Recall', pct(m.metrics.recall)], ['F1 score', pct(m.metrics.f1)],
              ['Avg. precision', `${pct(m.metrics.averagePrecision)} vs ${pct(m.baselineComparison?.baselineMetricValue)} rules`],
              ['ROC AUC', pct(m.metrics.rocAuc)], ['False alarms on PK govt ads', `${m.metrics.pkGovFalseAlarmRate === 0 ? '0' : pct(m.metrics.pkGovFalseAlarmRate)} of ${m.metrics.pkGovHeldOut ?? '—'}`],
              ['Features', m.features?.toLocaleString()], ['Version', m.version]].map(([k, v]) => (
              <div key={k} className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3"><dt className="text-xs text-slate-500">{k}</dt><dd className="font-semibold text-slate-900 dark:text-white mt-0.5 break-words">{v}</dd></div>
            ))}
          </dl>
          <p className="text-xs text-slate-500 mt-3">Measured on {m.metrics.testSize?.toLocaleString()} held-out ads ({m.metrics.testFraudulent} fake) that the model never saw. Until approved, a high score only marks a job “suspicious”. Jobs from official government portals are never blocked by the model alone.</p>
          <div className="mt-3 flex gap-2">
            {approved
              ? <Button variant="secondary" onClick={() => decide(false)} loading={busy}>Put back on hold</Button>
              : <Button onClick={() => decide(true)} loading={busy}>Approve the model to block fake jobs</Button>}
          </div>
          <Notice>{err}</Notice>
        </>
      )}
    </Card>
  );
}

/** Published items the fake-data check flagged: hidden from students when "fake"; clear or take down. */
function FlaggedContent() {
  const [rows, setRows] = useState(null);
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const load = useCallback(() => { adminFetch('/admin/live-sources/flagged').then((d) => setRows(d.data)).catch((e) => { setRows([]); setErr(e.message); }); }, []);
  useEffect(() => { load(); }, [load]);
  const act = async (key, path, done) => {
    setBusy(key); setErr(''); setMsg('');
    try { const d = await adminFetch(path, { method: 'POST' }); setMsg(done(d.data)); load(); } catch (e) { setErr(e.message); } finally { setBusy(''); }
  };
  const rescan = () => act('rescan', '/admin/live-sources/flagged/rescan', (d) => {
    const t = Object.values(d).reduce((a, v) => ({ checked: a.checked + v.checked, fake: a.fake + v.fake, suspicious: a.suspicious + v.suspicious }), { checked: 0, fake: 0, suspicious: 0 });
    return `Checked ${t.checked} published items: ${t.fake} fake, ${t.suspicious} suspicious.`;
  });
  return (
    <Card title={<span className="inline-flex items-center gap-2"><Flag className="w-4 h-4" />Flagged content</span>}
      description="Published items the fake-data check doubts. Fake ones are already hidden from students; suspicious ones stay visible until you decide."
      actions={<Button variant="secondary" onClick={rescan} loading={busy === 'rescan'}><RefreshCw className="w-4 h-4" />Check everything again</Button>}>
      {rows === null ? <Loading label="Loading…" /> : rows.length === 0 ? <p className="text-sm text-slate-500">Nothing flagged — every published item passed the check.</p> : (
        <ul className="divide-y divide-slate-100 dark:divide-slate-800">
          {rows.map((r) => (
            <li key={`${r.type}-${r.id}`} className="py-2.5">
              <p className="text-sm font-medium text-slate-900 dark:text-white flex flex-wrap items-center gap-2">
                {r.label}<Badge tone="slate">{r.type}</Badge><Badge tone={VERDICT[r.verdict]?.[0]}>{VERDICT[r.verdict]?.[1]}</Badge>{!r.isActive && <Badge tone="slate">Taken down</Badge>}
              </p>
              <ul className="mt-1 text-xs text-slate-600 dark:text-slate-300 list-disc pl-5">{(r.reasons || []).map((x) => <li key={x}>{x}</li>)}</ul>
              <div className="mt-1.5 flex gap-2">
                <Button variant="secondary" loading={busy === `c${r.id}`} onClick={() => act(`c${r.id}`, `/admin/live-sources/flagged/${r.type}/${r.id}/clear`, () => `"${r.label}" cleared — students can see it.`)}>It is genuine</Button>
                {r.isActive && <Button variant="ghost" loading={busy === `h${r.id}`} onClick={() => act(`h${r.id}`, `/admin/live-sources/flagged/${r.type}/${r.id}/hide`, () => `"${r.label}" taken down.`)}>Take it down</Button>}
              </div>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-2"><Notice kind="success">{msg}</Notice><Notice>{err}</Notice></div>
    </Card>
  );
}

/** Dates for entry tests whose official site can't be read automatically (images, PDFs, robots.txt). */
function EntryTestRow({ test, onSaved }) {
  const [form, setForm] = useState({
    registrationDeadline: test.registrationDeadline || '', testDate: test.testDate || '',
    latestNotice: test.latestNotice || '', sourceUrl: test.noticeUrl || test.sourceUrl || test.officialUrl || '',
  });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const save = async (e) => {
    e.preventDefault();
    setBusy(true); setErr(''); setMsg('');
    try { await adminFetch(`/admin/live-sources/entry-tests/${test.id}`, { method: 'PUT', body: form }); setMsg('Saved — students see these dates now.'); onSaved(); }
    catch (e2) { setErr(e2.message); } finally { setBusy(false); }
  };
  return (
    <li className="py-3">
      <p className="text-sm font-medium text-slate-900 dark:text-white flex items-center gap-2">
        {test.name}
        <Badge tone={test.verificationStatus === 'VERIFIED' ? 'green' : 'amber'}>{test.verificationStatus === 'VERIFIED' ? 'Dates confirmed' : 'No confirmed dates'}</Badge>
        {test.retrievedAt && <span className="text-xs text-slate-500 font-normal">checked {formatDateTime(test.retrievedAt)}</span>}
      </p>
      <form onSubmit={save} className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-2">
        <label className="text-xs text-slate-600 dark:text-slate-300">Registration deadline<input type="date" value={form.registrationDeadline} onChange={set('registrationDeadline')} className={inputClass} /></label>
        <label className="text-xs text-slate-600 dark:text-slate-300">Test date<input type="date" value={form.testDate} onChange={set('testDate')} className={inputClass} /></label>
        <label className="text-xs text-slate-600 dark:text-slate-300 sm:col-span-2">Official page these dates come from<input type="url" required value={form.sourceUrl} onChange={set('sourceUrl')} placeholder="https://…" className={inputClass} /></label>
        <label className="text-xs text-slate-600 dark:text-slate-300 sm:col-span-2">Notice (optional)<input type="text" maxLength={600} value={form.latestNotice} onChange={set('latestNotice')} placeholder="e.g. MDCAT 2027 registration closes 15 July" className={inputClass} /></label>
        <div className="sm:col-span-2 flex items-center gap-2">
          <Button type="submit" loading={busy}>Save dates</Button>
          <Notice kind="success">{msg}</Notice><Notice>{err}</Notice>
        </div>
      </form>
    </li>
  );
}

function EntryTestDates() {
  const [tests, setTests] = useState(null);
  const [err, setErr] = useState('');
  const load = useCallback(() => {
    adminFetch('/admin/live-sources/entry-tests').then((d) => setTests(d.data)).catch((e) => { setTests([]); setErr(e.message); });
  }, []);
  useEffect(() => { load(); }, [load]);
  return (
    <Card title="Entry test dates" description="NUST dates are read automatically. ECAT (UET blocks robots), MDCAT, NAT, GAT and NUMS publish dates as images or PDFs, so enter them here from the official notice. A later automatic reading still goes through review.">
      {tests === null ? <Loading label="Loading entry tests…" /> : (
        <ul className="divide-y divide-slate-100 dark:divide-slate-800">
          {tests.map((t) => <EntryTestRow key={t.id} test={t} onSaved={load} />)}
        </ul>
      )}
      <Notice>{err}</Notice>
    </Card>
  );
}

export function AdminWebImport() {
  const [url, setUrl] = useState('');
  const [type, setType] = useState('scholarships');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [items, setItems] = useState(null);

  const load = useCallback(() => {
    adminFetch('/admin/web-import').then((d) => setItems(d.data)).catch((e) => { setItems([]); setError(e.message); });
  }, []);
  useEffect(() => { load(); }, [load]);

  const run = async (e) => {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      const d = await adminFetch('/admin/web-import', { method: 'POST', body: { url, type } });
      setItems((list) => [d.data, ...(list || [])]);
      setUrl('');
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };

  return (
    <div>
      <PageHeader title="Web import" description="Read an official web page, let AI pull out the records and check the page for risks, then approve what is correct." />
      <Card title="Import from a link" description="Only https links on official sites (.gov.pk, .edu.pk, HEC, PEEF, PSEB, universities). One page per import; robots.txt is respected.">
        <form onSubmit={run} className="flex flex-col sm:flex-row gap-2">
          <input type="url" required value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://www.hec.gov.pk/english/scholarshipsgrants/…" className={`${inputClass} flex-1`} aria-label="Page link" />
          <select value={type} onChange={(e) => setType(e.target.value)} className={`${inputClass} sm:w-44`} aria-label="What to import">
            {TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
          </select>
          <Button type="submit" loading={busy}><Globe className="w-4 h-4" />{busy ? 'Reading the page…' : 'Import'}</Button>
        </form>
        {busy && <p className="text-xs text-slate-500 mt-2">Fetching the page and asking Gemini — this can take up to 40 seconds.</p>}
        <div className="mt-2"><Notice>{error}</Notice></div>
      </Card>

      <div className="mt-6"><LiveSources onRan={load} /></div>
      <div className="mt-6"><FraudModelCard /></div>
      <div className="mt-6"><FlaggedContent /></div>
      <div className="mt-6"><EntryTestDates /></div>

      <div className="mt-6 space-y-4">
        {items === null ? <Loading label="Loading imports…" />
          : items.length === 0 ? <Empty icon={Globe} title="No imports yet" message="Paste the link of an official page above to start." />
            : items.map((imp) => <ImportCard key={imp.id} imp={imp} onDone={load} />)}
      </div>
    </div>
  );
}

export default AdminWebImport;
