import React, { useRef, useState } from 'react';
import {
  AlertCircle, FileUp, Loader2, ScanSearch,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { CvResults } from '../cv/CvResults.jsx';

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
          Upload your CV. NexStep finds your skills, education and experience from its keywords, then shows jobs, careers, degrees and courses related to them.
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

      {result && <CvResults result={result} onReset={reset} />}
    </div>
  );
}
