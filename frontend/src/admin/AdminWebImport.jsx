import React, { useCallback, useEffect, useState } from 'react';
import { Globe, ShieldAlert, ShieldCheck, ExternalLink } from 'lucide-react';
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

function recordTitle(r) {
  return r.name || r.title || '(untitled)';
}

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
      description={`${imp.type} · ${imp.records.length} found · ${formatDateTime(imp.createdAt)}${imp.createdBy ? ` · by ${imp.createdBy}` : ''}`}
      actions={(
        <div className="flex items-center gap-2">
          <Badge tone={RISK_TONE[imp.risk] || 'slate'}>{imp.risk} risk</Badge>
          <Badge tone={pending ? 'blue' : imp.status === 'REJECTED' ? 'slate' : 'green'}>{pending ? 'Waiting for review' : imp.status === 'REJECTED' ? 'Rejected' : 'Reviewed'}</Badge>
        </div>
      )}>
      <a href={imp.url} target="_blank" rel="noopener noreferrer" className="text-xs text-emerald-700 dark:text-emerald-400 hover:underline inline-flex items-center gap-1 break-all">{imp.url}<ExternalLink className="w-3 h-3 shrink-0" /></a>
      {imp.summary && <p className="text-sm text-slate-600 dark:text-slate-300 mt-2">{imp.summary}</p>}

      <div className={`mt-3 p-3 rounded-xl text-sm ${imp.issues.length ? 'bg-amber-50 dark:bg-amber-950/30' : 'bg-emerald-50 dark:bg-emerald-950/30'}`}>
        <p className="font-medium flex items-center gap-1.5 text-slate-900 dark:text-white">
          {imp.issues.length ? <ShieldAlert className="w-4 h-4 text-amber-600" /> : <ShieldCheck className="w-4 h-4 text-emerald-600" />}
          Security check {imp.issues.length ? `— ${imp.issues.length} warning${imp.issues.length === 1 ? '' : 's'}` : '— no problems found'}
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
                <p className="text-sm font-medium text-slate-900 dark:text-white">{i + 1}. {recordTitle(rec.data)}</p>
                <p className="text-xs text-slate-500 break-words">
                  {Object.entries(rec.data).filter(([k]) => !['name', 'title', 'description'].includes(k)).map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : v}`).join(' · ')}
                </p>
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

      <div className="mt-6 space-y-4">
        {items === null ? <Loading label="Loading imports…" />
          : items.length === 0 ? <Empty icon={Globe} title="No imports yet" message="Paste the link of an official page above to start." />
            : items.map((imp) => <ImportCard key={imp.id} imp={imp} onDone={load} />)}
      </div>
    </div>
  );
}

export default AdminWebImport;
