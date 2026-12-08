import React, { useRef, useState } from 'react';
import {
  AlertCircle, Briefcase, BookOpen, CheckCircle2, ExternalLink, FileUp, GraduationCap, Loader2,
  RotateCcw, ScanSearch, Sparkles, Target, XCircle,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';

/**
 * CV Match — upload a CV (PDF, Word or text). The server reads it with the keyword and pattern
 * logic from our ADBMS "AI Resume Screening" project and returns related jobs, careers and courses.
 */
const MAX_BYTES = 1_400_000;
const ACCEPT = '.pdf,.docx,.txt';

function Card({ children, className = '' }) {
  return <div className={`ns-card p-5 ${className}`}>{children}</div>;
}

const toBase64 = (file) => new Promise((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(String(r.result).split(',')[1] || '');
  r.onerror = () => reject(new Error('Could not read the file.'));
  r.readAsDataURL(file);
});

function Chips({ items, tone = 'green' }) {
  const cls = tone === 'green'
    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300'
    : 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300';
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map((s) => <span key={s} className={`text-xs font-semibold px-2.5 py-1 rounded-full ${cls}`}>{s}</span>)}
    </div>
  );
}

export function CvMatchTab() {
  const { apiFetch } = useAuth();
  const inputRef = useRef(null);
  const [file, setFile] = useState(null);
  const [text, setText] = useState('');
  const [mode, setMode] = useState('file');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  const pick = (f) => {
    setError('');
    if (!f) return;
    const ext = f.name.split('.').pop().toLowerCase();
    if (!['pdf', 'docx', 'txt'].includes(ext)) { setError('Please choose a PDF, Word (.docx) or text (.txt) file.'); return; }
    if (f.size > MAX_BYTES) { setError('The file is too big. Please choose a CV under 1.4 MB.'); return; }
    setFile(f);
  };

  const analyze = async () => {
    setBusy(true); setError('');
    try {
      const body = mode === 'file' ? { fileName: file.name, data: await toBase64(file) } : { text };
      const r = await apiFetch('/api/cv/analyze', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const d = await r.json().catch(() => null);
      if (!r.ok) throw new Error(d?.error || 'Could not read this CV. Please try again.');
      setResult(d.data);
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  };

  const reset = () => { setResult(null); setFile(null); setText(''); setError(''); if (inputRef.current) inputRef.current.value = ''; };
  const ready = mode === 'file' ? !!file : text.trim().length >= 40;

  return (
    <div className="w-full space-y-5 pb-12">
      <Card className="bg-gradient-to-br from-emerald-50 to-white dark:from-emerald-950/30 dark:to-slate-900">
        <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 uppercase tracking-wide">CV reader</p>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white mt-1">CV Match</h1>
        <p className="text-sm text-slate-600 dark:text-slate-300 mt-1 max-w-3xl">
          Upload your CV. NexStep finds your skills, education and experience from its keywords, then shows jobs, careers and courses related to them.
          Your file is read once and not saved.
        </p>
      </Card>

      {!result && (
        <Card>
          <div role="tablist" aria-label="How to add your CV" className="inline-flex gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/70">
            {[['file', 'Upload file'], ['text', 'Paste text']].map(([id, label]) => (
              <button key={id} type="button" role="tab" aria-selected={mode === id} onClick={() => { setMode(id); setError(''); }}
                className={`h-9 px-4 rounded-lg text-sm ${mode === id ? 'bg-white dark:bg-slate-900 shadow-sm font-semibold text-slate-900 dark:text-white' : 'text-slate-600 dark:text-slate-300'}`}>{label}</button>
            ))}
          </div>

          {mode === 'file' ? (
            <label
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => { e.preventDefault(); pick(e.dataTransfer.files?.[0]); }}
              className="mt-4 flex flex-col items-center justify-center gap-2 p-8 rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-emerald-500 cursor-pointer text-center">
              <FileUp className="w-8 h-8 text-emerald-600" aria-hidden="true" />
              <span className="text-sm font-semibold text-slate-900 dark:text-white">{file ? file.name : 'Choose your CV or drop it here'}</span>
              <span className="text-xs text-slate-500">PDF, Word (.docx) or text (.txt), up to 1.4 MB</span>
              <input ref={inputRef} type="file" accept={ACCEPT} className="sr-only" onChange={(e) => pick(e.target.files?.[0])} aria-label="Choose your CV file" />
            </label>
          ) : (
            <textarea value={text} onChange={(e) => setText(e.target.value)} rows={10} maxLength={60000}
              placeholder="Paste the text of your CV here…" aria-label="CV text"
              className="mt-4 w-full p-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white" />
          )}

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button type="button" onClick={analyze} disabled={!ready || busy} className="ns-btn-solid px-5 py-2.5 rounded-xl text-sm inline-flex items-center gap-2 disabled:opacity-50">
              {busy ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <ScanSearch className="w-4 h-4" aria-hidden="true" />}
              {busy ? 'Reading your CV…' : 'Read my CV'}
            </button>
            {error && <p className="text-sm text-red-600 flex items-center gap-2" role="alert"><AlertCircle className="w-4 h-4" />{error}</p>}
          </div>
        </Card>
      )}

      {result && (
        <>
          <Card>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">What we found in your CV</h2>
                <p className="text-xs text-slate-500">{result.words} words read · {result.method}</p>
              </div>
              <button type="button" onClick={reset} className="ns-btn ns-btn-ghost px-4 py-2 rounded-xl text-sm inline-flex items-center gap-1.5"><RotateCcw className="w-4 h-4" />Read another CV</button>
            </div>
            <div className="mt-4 grid md:grid-cols-3 gap-4">
              <div className="md:col-span-2">
                <p className="text-sm font-semibold text-slate-900 dark:text-white mb-2 flex items-center gap-1.5"><Sparkles className="w-4 h-4 text-emerald-600" />Skills ({result.skills.length})</p>
                {result.skills.length ? <Chips items={result.skills} /> : <p className="text-sm text-slate-500">No known skills found. Add a clear “Skills” section to your CV.</p>}
              </div>
              <div className="space-y-3">
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-1.5"><Briefcase className="w-4 h-4 text-emerald-600" />Experience</p>
                  <p className="text-sm text-slate-700 dark:text-slate-300">{result.experience.years ? `About ${result.experience.years} year${result.experience.years === 1 ? '' : 's'}` : 'No work years found'}</p>
                  {result.experience.roles.slice(0, 3).map((r) => <p key={r} className="text-xs text-slate-500 truncate">{r}</p>)}
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-1.5"><GraduationCap className="w-4 h-4 text-emerald-600" />Education</p>
                  {result.education.length ? result.education.slice(0, 3).map((e) => (
                    <p key={e.line} className="text-xs text-slate-600 dark:text-slate-400">{[e.degree, e.institution, e.year].filter(Boolean).join(' · ') || e.line}</p>
                  )) : <p className="text-sm text-slate-500">No education lines found</p>}
                </div>
              </div>
            </div>
          </Card>

          <Card>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2"><Briefcase className="w-5 h-5 text-emerald-600" />Jobs that match your CV</h2>
            <p className="text-xs text-slate-500 mt-0.5">Score = Skill 50% + Experience 30% + Education 20%.</p>
            {result.jobs.length === 0 ? <p className="text-sm text-slate-500 mt-3">No job in NexStep matches these skills yet.</p> : (
              <ul className="mt-3 space-y-3">
                {result.jobs.map((j) => (
                  <li key={j.id} className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900 dark:text-white">{j.title}{j.isSample && <span className="ml-2 text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300">Sample</span>}</p>
                        <p className="text-xs text-slate-500">{[j.company, j.city, j.type, j.experience].filter(Boolean).join(' · ')}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-2xl font-bold text-emerald-700 dark:text-emerald-400">{j.score.overall}%</p>
                        <p className="text-[11px] text-slate-500">Skill {j.score.skill} · Exp {j.score.experience} · Edu {j.score.education}</p>
                      </div>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs">
                      <span className="text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1"><CheckCircle2 className="w-3.5 h-3.5" />{j.score.matched.join(', ')}</span>
                      {j.score.missing.length > 0 && <span className="text-amber-700 dark:text-amber-400 inline-flex items-center gap-1"><XCircle className="w-3.5 h-3.5" />Missing: {j.score.missing.join(', ')}</span>}
                    </div>
                    <a href={j.applyUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-emerald-700 dark:text-emerald-400 hover:underline">Apply <ExternalLink className="w-3.5 h-3.5" /></a>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <div className="grid lg:grid-cols-2 gap-5">
            <Card>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2"><Target className="w-5 h-5 text-emerald-600" />Careers that fit</h2>
              {result.careers.length === 0 ? <p className="text-sm text-slate-500 mt-3">No career matches yet.</p> : (
                <ul className="mt-3 space-y-3">
                  {result.careers.map((c) => (
                    <li key={c.id}>
                      <div className="flex justify-between text-sm"><span className="font-semibold text-slate-900 dark:text-white">{c.title}</span><span className="text-slate-500">{c.fit}%</span></div>
                      <div className="h-2 mt-1 rounded bg-slate-100 dark:bg-slate-800 overflow-hidden"><div className="h-full bg-emerald-500 rounded" style={{ width: `${c.fit}%` }} /></div>
                      <p className="text-xs text-slate-500 mt-1">You have: {c.matched.join(', ')}</p>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
            <Card>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2"><BookOpen className="w-5 h-5 text-emerald-600" />Skills to add, and courses for them</h2>
              {result.missingSkills.length > 0 ? <div className="mt-3"><Chips items={result.missingSkills} tone="amber" /></div> : <p className="text-sm text-slate-500 mt-3">No missing skills for your best matches.</p>}
              <ul className="mt-4 space-y-2">
                {result.courses.map((c) => (
                  <li key={c.id}>
                    <a href={c.url} target="_blank" rel="noopener noreferrer" className="block p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 hover:bg-emerald-50 dark:hover:bg-emerald-900/20">
                      <span className="text-sm font-semibold text-slate-900 dark:text-white inline-flex items-center gap-1">{c.title}<ExternalLink className="w-3 h-3 text-slate-400" /></span>
                      <span className="block text-xs text-slate-500">{[c.provider, c.price].filter(Boolean).join(' · ')} · Teaches {c.teaches.join(', ')}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
