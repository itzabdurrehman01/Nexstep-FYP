import React, { useMemo, useState } from 'react';
import { CheckCircle2, ExternalLink, ShieldAlert, ShieldCheck, ShieldX } from 'lucide-react';
import { adminFetch } from './adminApi.js';
import { Badge, Button, Card, Field, Notice, PageHeader, inputClass } from './AdminUi.jsx';

/**
 * Post a job or internship found elsewhere (LinkedIn, a company site, a university notice board…).
 * Nothing is fetched from that site: an admin pastes the details and the link students apply through.
 * Before it can be published, the ad goes through NexStep's fake-job check (the trained model, the
 * Pakistani scam rules and link checks), and the verdict is shown here.
 */
const TYPES = ['Full-time', 'Part-time', 'Internship', 'Contract', 'Remote'];
const LEVELS = ['Internship', 'Entry level', 'Mid level', 'Senior'];
const PROVINCES = ['Punjab', 'Sindh', 'Khyber Pakhtunkhwa', 'Balochistan', 'Islamabad', 'Gilgit Baltistan', 'Azad Jammu & Kashmir', 'Pakistan (anywhere)'];
const EMPTY = { applicationUrl: '', title: '', company: '', employmentType: 'Full-time', experienceLevel: 'Entry level', city: '', province: '', salaryMin: '', salaryMax: '', expiresAt: '', requiredSkills: '', description: '' };

const hostOf = (url) => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; } };

/** What is sent to the server (the same body for the check and for saving). */
function toBody(f) {
  const num = (v) => (String(v).trim() === '' ? undefined : Number(String(v).replace(/[^\d]/g, '')) || undefined);
  return {
    title: f.title.trim(), company: f.company.trim(), description: f.description.trim(),
    applicationUrl: f.applicationUrl.trim(), employmentType: f.employmentType, experienceLevel: f.experienceLevel,
    city: f.city.trim() || undefined, province: f.province || undefined,
    location: [f.city.trim(), f.province].filter(Boolean).join(', ') || undefined,
    salaryMin: num(f.salaryMin), salaryMax: num(f.salaryMax), expiresAt: f.expiresAt || undefined,
    requiredSkills: f.requiredSkills.split(',').map((s) => s.trim()).filter(Boolean),
  };
}

function Verdict({ a }) {
  const tone = a.verdict === 'clean' ? 'emerald' : a.verdict === 'fake' ? 'red' : 'amber';
  const Icon = a.verdict === 'clean' ? ShieldCheck : a.verdict === 'fake' ? ShieldX : ShieldAlert;
  const title = a.verdict === 'clean' ? 'Looks genuine' : a.verdict === 'fake' ? 'Looks fake — publishing is blocked' : 'Suspicious — read the warnings before publishing';
  return (
    <div role="status" className={`rounded-2xl border p-4 space-y-2 ${tone === 'emerald' ? 'border-emerald-300 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950/30' : tone === 'red' ? 'border-red-300 bg-red-50 dark:border-red-900 dark:bg-red-950/30' : 'border-amber-300 bg-amber-50 dark:border-amber-900 dark:bg-amber-950/30'}`}>
      <p className="flex items-center gap-2 font-semibold text-slate-900 dark:text-white"><Icon className="w-5 h-5" aria-hidden="true" />{title}</p>
      <p className="text-sm text-slate-700 dark:text-slate-300">
        {typeof a.modelScore === 'number' && <>AI fake-job model: <b>{Math.round(a.modelScore * 100)}%</b> likely fraudulent{a.modelStatus === 'pending' ? ' (model awaiting approval, advisory only)' : ''}. </>}
        Overall risk score {Math.round((a.score ?? 0) * 100)}%.
      </p>
      {a.reasons?.length > 0 && <ul className="list-disc pl-5 text-sm text-slate-700 dark:text-slate-300 space-y-0.5">{a.reasons.map((r) => <li key={r}>{r}</li>)}</ul>}
    </div>
  );
}

export function AdminPostJob() {
  const [f, setF] = useState(EMPTY);
  const [check, setCheck] = useState(null); // { a, sig }
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [ack, setAck] = useState(false);
  const [posted, setPosted] = useState(null);
  const set = (k) => (e) => { setF((x) => ({ ...x, [k]: e.target.value })); setError(''); };

  const body = useMemo(() => toBody(f), [f]);
  const sig = JSON.stringify(body);
  const checked = check && check.sig === sig ? check.a : null; // any edit after a check means checking again
  const ready = body.title.length >= 3 && body.company.length >= 2 && body.description.length >= 80 && /^https:\/\//i.test(body.applicationUrl);
  const canPublish = checked && (checked.verdict === 'clean' || ack);

  const runCheck = async () => {
    setBusy('check'); setError(''); setAck(false);
    try { setCheck({ a: (await adminFetch('/admin/content-check/jobs', { method: 'POST', body })).data, sig }); }
    catch (e) { setError(e.message); } finally { setBusy(''); }
  };
  const publish = async () => {
    setBusy('save'); setError('');
    try {
      const res = await adminFetch('/admin/content/jobs', { method: 'POST', body: { ...body, overrideFraudCheck: checked.verdict === 'fake' && ack } });
      setPosted({ ...res.data, verdict: checked.verdict }); setF(EMPTY); setCheck(null); setAck(false);
    } catch (e) { setError(e.message); } finally { setBusy(''); }
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Post a job or internship"
        description="Add a job or internship you found elsewhere, such as LinkedIn, a company careers page or a university notice board. Paste its details and the link students apply through. NexStep does not read that site; the fake-job check reads what you paste." />

      {posted && (
        <Notice kind="success">
          <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="w-4 h-4" aria-hidden="true" />“{posted.title}” is live on the Jobs page{posted.verdict !== 'clean' ? ' (marked as checked by you)' : ''}.</span>
        </Notice>
      )}

      <Card title="The ad" description="Fields with * are required. The description should be the full ad text: the check reads it.">
        <div className="grid gap-4 md:grid-cols-2">
          <Field id="pj-url" label="Link to apply *" hint={hostOf(f.applicationUrl) ? `Students will be sent to ${hostOf(f.applicationUrl)}.` : 'For example the LinkedIn job or the company careers page.'}>
            <input id="pj-url" className={inputClass} type="url" inputMode="url" placeholder="https://www.linkedin.com/jobs/view/…" value={f.applicationUrl} onChange={set('applicationUrl')} />
          </Field>
          <Field id="pj-title" label="Job title *">
            <input id="pj-title" className={inputClass} value={f.title} onChange={set('title')} placeholder="Software Engineering Intern" />
          </Field>
          <Field id="pj-company" label="Company or organisation *">
            <input id="pj-company" className={inputClass} value={f.company} onChange={set('company')} placeholder="Systems Ltd" />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field id="pj-type" label="Type">
              <select id="pj-type" className={inputClass} value={f.employmentType} onChange={set('employmentType')}>{TYPES.map((t) => <option key={t}>{t}</option>)}</select>
            </Field>
            <Field id="pj-level" label="Level">
              <select id="pj-level" className={inputClass} value={f.experienceLevel} onChange={set('experienceLevel')}>{LEVELS.map((t) => <option key={t}>{t}</option>)}</select>
            </Field>
          </div>
          <Field id="pj-city" label="City">
            <input id="pj-city" className={inputClass} value={f.city} onChange={set('city')} placeholder="Lahore" />
          </Field>
          <Field id="pj-province" label="Province">
            <select id="pj-province" className={inputClass} value={f.province} onChange={set('province')}><option value="">—</option>{PROVINCES.map((t) => <option key={t}>{t}</option>)}</select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field id="pj-smin" label="Salary from (PKR / month)">
              <input id="pj-smin" className={inputClass} inputMode="numeric" value={f.salaryMin} onChange={set('salaryMin')} placeholder="60000" />
            </Field>
            <Field id="pj-smax" label="Salary to">
              <input id="pj-smax" className={inputClass} inputMode="numeric" value={f.salaryMax} onChange={set('salaryMax')} placeholder="90000" />
            </Field>
          </div>
          <Field id="pj-close" label="Closing date" hint="The job is taken down after this date.">
            <input id="pj-close" className={inputClass} type="date" value={f.expiresAt} onChange={set('expiresAt')} />
          </Field>
          <div className="md:col-span-2">
            <Field id="pj-skills" label="Skills asked for" hint="Separated by commas. Used by Career AI, Skill Gap and CV Match.">
              <input id="pj-skills" className={inputClass} value={f.requiredSkills} onChange={set('requiredSkills')} placeholder="React, Node.js, SQL" />
            </Field>
          </div>
          <div className="md:col-span-2">
            <Field id="pj-desc" label="Full ad text *" hint={`${body.description.length} characters (at least 80).`}>
              <textarea id="pj-desc" rows={9} className={`${inputClass} h-auto py-2`} value={f.description} onChange={set('description')} placeholder="Paste the whole job ad: duties, requirements, how to apply…" />
            </Field>
          </div>
        </div>
      </Card>

      <Card title="Fake-job check" description="Runs the trained model, the scam rules (fees, CNIC or bank details asked up front, WhatsApp-only contact…) and link checks on what you pasted. Change anything and it runs again.">
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="secondary" onClick={runCheck} loading={busy === 'check'} disabled={!ready || busy !== ''}>Check this ad</Button>
            {!ready && <span className="text-sm text-slate-500">Fill in the link, title, company and the full ad text first.</span>}
            {check && !checked && <Badge tone="amber">Edited since the check — check again</Badge>}
          </div>
          {checked && <Verdict a={checked} />}
          {checked && checked.verdict !== 'clean' && (
            <label className="flex items-start gap-2 text-sm text-slate-800 dark:text-slate-200">
              <input type="checkbox" className="mt-1" checked={ack} onChange={(e) => setAck(e.target.checked)} />
              <span>{checked.verdict === 'fake'
                ? 'I checked with the organisation that this job is genuine, and I take responsibility for publishing it.'
                : 'I read the warnings and checked the ad; it is genuine.'}</span>
            </label>
          )}
          {error && <Notice>{error}</Notice>}
          <div className="flex flex-wrap items-center gap-3">
            <Button onClick={publish} loading={busy === 'save'} disabled={!canPublish || busy !== ''}>Publish to the Jobs page</Button>
            {f.applicationUrl && hostOf(f.applicationUrl) && (
              <a href={f.applicationUrl} target="_blank" rel="noopener noreferrer" className="text-sm text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1 hover:underline">Open the original ad <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" /></a>
            )}
          </div>
        </div>
      </Card>
    </div>
  );
}

export default AdminPostJob;
