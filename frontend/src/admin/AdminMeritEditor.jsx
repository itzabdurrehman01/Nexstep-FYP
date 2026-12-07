import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Building2, Plus, Save, Search, Trash2, Undo2 } from 'lucide-react';
import { adminFetch } from './adminApi.js';
import { Badge, Button, Card, Empty, Field, Loading, Notice, inputClass } from './AdminUi.jsx';

export const INSTITUTION_TYPES = [
  { value: 'university', label: 'University' },
  { value: 'college', label: 'College (Inter / FSc)' },
  { value: 'school', label: 'School' },
  { value: 'polytechnic', label: 'Polytechnic / DAE institute' },
];

/** Current admission season, e.g. 2026-27. */
export function currentAcademicYear() {
  const y = new Date().getFullYear();
  return `${y}-${String(y + 1).slice(-2)}`;
}

const cell = 'h-9 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500';
const toInput = (v) => (v === null || v === undefined ? '' : String(v));
const weightTotal = (r) => (Number(r.matricWeight) || 0) + (Number(r.fscWeight) || 0) + (Number(r.testWeight) || 0);

/** Programme rows as editable strings, remembering the saved values to spot changes. */
function toRows(programs) {
  return programs.map((p) => {
    const row = {
      programName: p.programName, id: p.id, isSample: p.isSample, previous: p.previous,
      meritPct: toInput(p.meritPct), entryTest: p.entryTest || '',
      matricWeight: toInput(p.matricWeight), fscWeight: toInput(p.fscWeight), testWeight: toInput(p.testWeight),
      remove: false, isNew: false,
    };
    return { ...row, saved: JSON.stringify(row) };
  });
}
const changed = (r) => r.isNew || r.remove || JSON.stringify({ ...r, saved: undefined }) !== JSON.stringify({ ...JSON.parse(r.saved), saved: undefined });

/**
 * Merit for every programme one institution offers, for one academic year:
 * pick the type and institution, fill in merit per programme, save all at once.
 * With fixedInstitution (e.g. inside the university edit form) the chooser is hidden.
 */
export function AdminMeritEditor({ fixedType, fixedInstitution } = {}) {
  const fixed = Boolean(fixedInstitution);
  const [type, setType] = useState(fixedType || 'university');
  const [search, setSearch] = useState('');
  const [choices, setChoices] = useState(null);
  const [institution, setInstitution] = useState(fixedInstitution || '');
  const [year, setYear] = useState(currentAcademicYear());
  const [sheet, setSheet] = useState(null);
  const [rows, setRows] = useState([]);
  const [sourceUrl, setSourceUrl] = useState('');
  const [newProgram, setNewProgram] = useState('');
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Institution list for the chosen type.
  useEffect(() => {
    if (fixed) return undefined;
    let alive = true;
    setChoices(null);
    const t = setTimeout(async () => {
      try {
        const params = new URLSearchParams({ type });
        if (search.trim()) params.set('search', search.trim());
        const d = await adminFetch(`/admin/merit/institutions?${params}`);
        if (alive) setChoices({ list: d.data || [], total: d.total || 0 });
      } catch (err) { if (alive) { setError(err.message); setChoices({ list: [], total: 0 }); } }
    }, 250);
    return () => { alive = false; clearTimeout(t); };
  }, [type, search, fixed]);

  const loadSheet = useCallback(async (name, yr) => {
    if (!name) return;
    if (!/^20\d{2}-\d{2}$/.test(yr)) { setError('Academic year must look like 2026-27.'); return; }
    setLoading(true); setError('');
    try {
      const params = new URLSearchParams({ type, institution: name, year: yr });
      const d = (await adminFetch(`/admin/merit/programs?${params}`)).data;
      setSheet(d); setRows(toRows(d.programs));
    } catch (err) { setError(err.message); setSheet(null); setRows([]); }
    finally { setLoading(false); }
  }, [type]);

  useEffect(() => { if (!fixed) { setInstitution(''); setSheet(null); setRows([]); setNotice(''); } }, [type, fixed]);
  useEffect(() => { if (fixed) setInstitution(fixedInstitution); }, [fixed, fixedInstitution]);
  useEffect(() => { if (institution) loadSheet(institution, year); }, [institution, year, loadSheet]);

  const pending = useMemo(() => rows.filter(changed), [rows]);
  const setRow = (i, k, v) => setRows((list) => list.map((r, j) => (j === i ? { ...r, [k]: v } : r)));

  const addProgram = () => {
    const name = newProgram.trim().replace(/\s+/g, ' ');
    if (!name) return;
    if (rows.some((r) => r.programName.toLowerCase() === name.toLowerCase())) { setError(`${name} is already in the list.`); return; }
    const d = type === 'university' ? { matricWeight: '0', fscWeight: '50', testWeight: '50' } : { matricWeight: '100', fscWeight: '0', testWeight: '0' };
    setRows((list) => [...list, { programName: name, id: null, isSample: false, previous: null, meritPct: '', entryTest: '', ...d, remove: false, isNew: true, saved: '{}' }]);
    setNewProgram(''); setError('');
  };

  const save = async () => {
    setError(''); setNotice('');
    const toSend = pending.filter((r) => r.remove || r.meritPct !== '');
    for (const r of toSend) {
      if (r.remove) continue;
      const m = Number(r.meritPct);
      if (!Number.isFinite(m) || m < 0 || m > 100) { setError(`${r.programName}: merit must be between 0 and 100.`); return; }
      if (Math.abs(weightTotal(r) - 100) > 0.5) { setError(`${r.programName}: weights add up to ${weightTotal(r)}%, they must add up to 100%.`); return; }
    }
    if (!toSend.length) { setError('Enter a merit % for at least one programme, or mark one for removal.'); return; }
    setBusy(true);
    try {
      const body = {
        type, institution: sheet.institution.name, academicYear: year, sourceUrl: sourceUrl.trim() || undefined,
        rows: toSend.map((r) => (r.remove ? { programName: r.programName, remove: true } : {
          programName: r.programName, meritPct: Number(r.meritPct), entryTest: r.entryTest.trim() || null,
          matricWeight: Number(r.matricWeight) || 0, fscWeight: Number(r.fscWeight) || 0, testWeight: Number(r.testWeight) || 0,
        })),
      };
      const d = await adminFetch('/admin/merit/programs', { method: 'PUT', body });
      setSheet(d.data); setRows(toRows(d.data.programs));
      setNotice(`Saved ${d.saved} programme${d.saved === 1 ? '' : 's'}${d.removed ? `, removed ${d.removed}` : ''} for ${d.data.institution.name} (${year}).`);
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  };

  const years = useMemo(() => {
    const set = new Set([currentAcademicYear(), year, ...(sheet?.years || [])]);
    return [...set].sort().reverse();
  }, [sheet, year]);

  return (
    <div className="space-y-4">
      {!fixed && <Card title="1. Choose the institution" description="Each institution appears once. Merit is stored once per programme and academic year, so saving again updates it.">
        <div className="grid sm:grid-cols-3 gap-3">
          <Field label="Institution type" id="m-type">
            <select id="m-type" className={inputClass} value={type} onChange={(e) => setType(e.target.value)}>
              {INSTITUTION_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
          </Field>
          <div className="sm:col-span-2">
            <Field label="Search institution" id="m-search">
              <span className="relative block">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" aria-hidden="true" />
                <input id="m-search" type="search" className={`${inputClass} pl-9`} placeholder="Name or city" value={search} onChange={(e) => setSearch(e.target.value)} />
              </span>
            </Field>
          </div>
        </div>
        <div className="mt-3 max-h-64 overflow-y-auto rounded-xl border border-slate-100 dark:border-slate-800">
          {!choices ? <Loading /> : choices.list.length === 0 ? (
            <p className="p-4 text-sm text-slate-500">No institution matches. {search.trim() && (
              <button type="button" className="text-emerald-700 dark:text-emerald-400 font-semibold hover:underline" onClick={() => setInstitution(search.trim())}>Use “{search.trim()}”</button>
            )}</p>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {choices.list.map((o) => (
                <li key={o.name}>
                  <button type="button" onClick={() => setInstitution(o.name)}
                    className={`w-full text-left px-3 py-2.5 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/60 ${institution === o.name ? 'bg-emerald-50 dark:bg-emerald-950/30' : ''}`}>
                    <span className="min-w-0">
                      <span className="block text-sm font-medium text-slate-900 dark:text-white truncate">{o.name}</span>
                      {o.hint && <span className="block text-xs text-slate-500 truncate">{o.hint}</span>}
                    </span>
                    {o.entries > 0 ? <Badge tone="green">{o.entries} merit {o.entries === 1 ? 'entry' : 'entries'}</Badge> : <Badge>No merit yet</Badge>}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        {choices && choices.total > choices.list.length && <p className="mt-2 text-xs text-slate-500">Showing {choices.list.length} of {choices.total}. Search to narrow the list.</p>}
      </Card>}

      <Notice>{error}</Notice>
      <Notice kind="success">{notice}</Notice>

      {!institution ? (
        <Card><Empty icon={Building2} title="No institution selected" message="Pick an institution above to enter merit for every programme it offers." /></Card>
      ) : loading || !sheet ? <Card><Loading /></Card> : (
        <Card title={fixed ? `Merit by degree — ${sheet.institution.name}` : `2. Merit for ${sheet.institution.name}`}
          description="Each degree has its own merit, e.g. BS Computer Science 98% and BS Botany 97% at the same university. Leave a merit blank to keep it unchanged. Weights are the admission formula: Matric (or previous class) + Inter + entry test = 100%."
          actions={<Button onClick={save} loading={busy} disabled={!pending.length}><Save className="w-4 h-4" /> Save {pending.length ? `(${pending.length})` : ''}</Button>}>
          <div className="grid sm:grid-cols-3 gap-3 mb-4">
            <Field label="Academic year" id="m-year" hint="Format 2026-27">
              <input id="m-year" list="m-years" className={inputClass} value={year} onChange={(e) => setYear(e.target.value.trim())} />
              <datalist id="m-years">{years.map((y) => <option key={y} value={y} />)}</datalist>
            </Field>
            <div className="sm:col-span-2">
              <Field label="Source URL (optional, used for every programme saved now)" id="m-src">
                <input id="m-src" type="url" className={inputClass} placeholder="https://… official merit list" value={sourceUrl} onChange={(e) => setSourceUrl(e.target.value)} />
              </Field>
            </div>
          </div>

          <div className="overflow-x-auto -mx-2">
            <table className="w-full text-sm min-w-[760px]">
              <thead>
                <tr className="text-left text-xs text-slate-500">
                  <th className="px-2 py-2">Programme</th>
                  <th className="px-2 py-2">Entry test</th>
                  <th className="px-2 py-2" title="Matric / previous class weight">Matric %</th>
                  <th className="px-2 py-2">Inter %</th>
                  <th className="px-2 py-2">Test %</th>
                  <th className="px-2 py-2">Merit {year}</th>
                  <th className="px-2 py-2">Last year</th>
                  <th className="px-2 py-2"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {rows.map((r, i) => {
                  const total = weightTotal(r);
                  const badWeights = Math.abs(total - 100) > 0.5;
                  return (
                    <tr key={r.programName} className={r.remove ? 'opacity-50 line-through' : changed(r) ? 'bg-amber-50/60 dark:bg-amber-950/20' : ''}>
                      <td className="px-2 py-2">
                        <span className="font-medium text-slate-900 dark:text-white">{r.programName}</span>
                        <span className="ml-1 inline-flex gap-1 align-middle">
                          {r.isNew && <Badge tone="green">New</Badge>}
                          {r.isSample && <Badge tone="amber">Sample</Badge>}
                        </span>
                      </td>
                      <td className="px-2 py-2"><input aria-label={`${r.programName} entry test`} className={`${cell} w-24`} placeholder="ECAT…" value={r.entryTest} onChange={(e) => setRow(i, 'entryTest', e.target.value)} /></td>
                      {['matricWeight', 'fscWeight', 'testWeight'].map((k) => (
                        <td key={k} className="px-2 py-2">
                          <input aria-label={`${r.programName} ${k}`} type="number" min="0" max="100" step="0.01"
                            className={`${cell} w-16 ${badWeights ? 'border-red-400' : ''}`} value={r[k]} onChange={(e) => setRow(i, k, e.target.value)} />
                        </td>
                      ))}
                      <td className="px-2 py-2">
                        <input aria-label={`${r.programName} merit ${year}`} type="number" min="0" max="100" step="0.01" placeholder="—"
                          className={`${cell} w-20 font-semibold`} value={r.meritPct} onChange={(e) => setRow(i, 'meritPct', e.target.value)} />
                      </td>
                      <td className="px-2 py-2 text-xs text-slate-500 whitespace-nowrap">{r.previous ? `${r.previous.meritPct}% (${r.previous.academicYear})` : '—'}</td>
                      <td className="px-2 py-2 text-right">
                        {r.id && !r.remove && (
                          <button type="button" onClick={() => setRow(i, 'remove', true)} title={`Remove ${year} merit`} aria-label={`Remove ${r.programName} merit for ${year}`}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"><Trash2 className="w-4 h-4" /></button>
                        )}
                        {r.remove && (
                          <button type="button" onClick={() => setRow(i, 'remove', false)} title="Keep" aria-label={`Keep ${r.programName}`}
                            className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"><Undo2 className="w-4 h-4" /></button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="mt-4 flex flex-col sm:flex-row gap-2">
            <input aria-label="New programme name" className={`${inputClass} sm:max-w-sm`} placeholder="Add a programme this institution offers"
              value={newProgram} onChange={(e) => setNewProgram(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addProgram(); } }} />
            <Button type="button" variant="secondary" onClick={addProgram}><Plus className="w-4 h-4" /> Add programme</Button>
          </div>
        </Card>
      )}
    </div>
  );
}
