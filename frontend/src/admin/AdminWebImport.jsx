import React, { useCallback, useEffect, useState } from 'react';
import { Globe, ShieldAlert, ShieldCheck, ExternalLink, RefreshCw } from 'lucide-react';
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
};

function ImportCard({ imp, onDone }) {
  const pending = imp.status === 'PENDING';
  const [picked, setPicked] = useState(() => new Set(imp.risk === 'high' ? [] : imp.records.map((_, i) => i)));
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const toggle = (i) => setPicked((s) => { const n = new Set(s); if (n.has(i)) n.delete(i); else n.add(i); return n; });
  const approve = async () => {
    setBusy(true); setErr(''); setMsg('');
    try {
      const d = await adminFetch(`/admin/web-import/${imp.id}/approve`, { method: 'POST', body: { indexes: [...picked] } });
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
              {pending && <input type="checkbox" className="mt-1 w-4 h-4 accent-emerald-600" checked={picked.has(i)} onChange={() => toggle(i)} aria-label={`Select ${recordTitle(rec.data)}`} />}
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-slate-900 dark:text-white">
                  {i + 1}. {recordTitle(rec.data)}
                  {rec.action && <span className={`ml-2 text-[11px] font-semibold ${rec.action === 'update' ? 'text-amber-700' : 'text-emerald-700'}`}>{rec.action === 'update' ? 'Change' : 'New'}</span>}
                </p>
                {rec.action === 'update' && rec.changes ? (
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

const RUN_TONE = { QUEUED: 'blue', NO_CHANGE: 'green', ALREADY_QUEUED: 'blue', FAILED: 'red', BUSY: 'amber' };
const RUN_LABEL = { QUEUED: 'Changes queued', NO_CHANGE: 'No changes', ALREADY_QUEUED: 'Already queued', FAILED: 'Failed', BUSY: 'Running' };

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
      setMsg(r.status === 'FAILED' ? '' : `${r.recordsFound} read, ${r.unchanged} unchanged, ${r.queued} queued for review.`);
      if (r.status === 'FAILED') setErr(`The check failed: ${r.error}. Published data was not changed.`);
      load(); onRan();
    } catch (e) { setErr(e.message); } finally { setBusy(''); }
  };
  return (
    <Card title="Automatic sources" description="NexStep reads these official pages on a schedule (robots.txt respected, a few requests a week). Changes wait below for your approval; a failed check never changes published data.">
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
