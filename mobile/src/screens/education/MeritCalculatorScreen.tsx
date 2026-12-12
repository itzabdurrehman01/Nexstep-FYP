/**
 * Merit Calculator — same inputs, rules and result cards as the website's MeritCalculatorTab.jsx:
 * choose the admission (university / college / polytechnic / school), enter the marks that
 * admission uses, pick a programme from the published merit, then POST /api/merit-cutoffs/calculator.
 * Each institution uses its own formula; one result per institution. Below it, the merit lists
 * (GET /api/merit-lists): each institution once, each programme with its latest merit.
 */
import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Linking, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { AlertCircle, Calculator, CheckCircle2, ExternalLink, Info, ListOrdered, PencilLine, Search, TrendingDown, TrendingUp } from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import { apiClient } from '../../api/client';
import { fetchProfile } from '../../api/careers';
import { SampleDataNotice, SelectField } from '../../components/SelectField';
import { useTheme } from '../../context/ThemeContext';
import { profileStream, programmeRouteNote, programmesForStream } from '../../utils/streamMatch';
import { entryTestKindForProgramme, passingPercentProblem } from '../../auth/accountRules';
import { FontSize, FontWeight, Radius, Spacing, Fonts } from '../../utils/theme';

type AdmissionType = 'university' | 'college' | 'polytechnic' | 'school';
const ADMISSION_TYPES: { value: AdmissionType; label: string; plural: string; one: string }[] = [
  { value: 'university', label: 'University', plural: 'universities', one: 'university' },
  { value: 'college', label: 'College (FSc)', plural: 'colleges', one: 'college' },
  { value: 'polytechnic', label: 'Polytechnic', plural: 'polytechnics', one: 'polytechnic' },
  { value: 'school', label: 'School', plural: 'schools', one: 'school' },
];
const typeInfo = (t: AdmissionType) => ADMISSION_TYPES.find((o) => o.value === t)!;

/** The admission a student at this class applies for next. */
function admissionTypeForLevel(level?: string): AdmissionType {
  const l = String(level || '').toLowerCase();
  if (l === 'class8') return 'school';
  if (l === 'class9' || l === 'class10') return 'college';
  return 'university';
}

type Weights = { matric: number; inter: number; test: number };
const formulaText = (w?: Weights) => (!w ? '' : ([['Matric', w.matric], ['Inter', w.inter], ['Test', w.test]] as [string, number][])
  .filter(([, v]) => Number(v) > 0).map(([l, v]) => `${l} ${Number(v)}%`).join(' · '));

const CHANCE: Record<string, { label: string; color: string; bg: string; border: string; icon: LucideIcon; iconColor: string }> = {
  LIKELY:        { label: 'Likely Admission', color: '#0d6349', bg: '#ecfdf5', border: '#a7f3d0', icon: CheckCircle2, iconColor: '#0f7a58' },
  BORDERLINE:    { label: 'Borderline',       color: '#a96c15', bg: '#fcf6ea', border: '#fde68a', icon: AlertCircle,  iconColor: '#e3a03a' },
  UNLIKELY:      { label: 'Unlikely',         color: '#c2410c', bg: '#fff7ed', border: '#fed7aa', icon: TrendingUp,   iconColor: '#f97316' },
  VERY_UNLIKELY: { label: 'Very Unlikely',    color: '#7f3829', bg: '#fbf0ec', border: '#fecaca', icon: AlertCircle,  iconColor: '#b9533a' },
  NEEDS_INPUT:   { label: 'Needs your marks', color: '#475569', bg: '#f6f2ea', border: '#e4dccd', icon: PencilLine,   iconColor: '#94a3b8' },
};

const forecastKey = (u: string, p: string) => `${String(u).trim().toLowerCase()}|${String(p).trim().toLowerCase()}`;

/** Next year's merit forecasts from NexStep's self-training merit model (same as the website). */
function useMeritForecasts() {
  const [map, setMap] = useState(() => new Map<string, any>());
  useEffect(() => {
    let alive = true;
    apiClient.get('/api/ml/merit-forecast').then(({ data }) => {
      if (alive && data?.data?.length) setMap(new Map(data.data.map((f: any) => [forecastKey(f.university, f.program), f])));
    }).catch(() => {});
    return () => { alive = false; };
  }, []);
  return map;
}

// Standard normal CDF — the same approximation the server's merit model uses.
function phi(z: number) {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const d = 0.3989423 * Math.exp(-z * z / 2);
  const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return z > 0 ? 1 - p : p;
}

function ForecastLine({ f, aggregate }: { f?: any; aggregate: any }) {
  if (!f) return null;
  const agg = Number(aggregate);
  const chance = aggregate !== null && aggregate !== undefined && Number.isFinite(agg) ? Math.round(phi((agg - f.predicted) / f.sigma) * 100) : null;
  return (
    <Text style={{ color: '#475569', fontSize: FontSize.xs, lineHeight: 17 }}>
      <Text style={{ fontWeight: FontWeight.bold }}>Forecast for {f.nextYear}:</Text> about {f.predicted}% (likely {f.low80}–{f.high80}%)
      {chance !== null ? <Text> · your chance about <Text style={{ fontWeight: FontWeight.bold }}>{chance}%</Text></Text> : null}
      <Text style={{ color: '#94a3b8' }}> · trained model, {f.years} years of verified merit lists</Text>
    </Text>
  );
}

export function MeritCalculatorScreen() {
  const { colors: c } = useTheme();
  const [profile, setProfile] = useState<any>(null);
  const [type, setType] = useState<AdmissionType>('university');
  const [matricPct, setMatricPct] = useState('');
  const [fscPct, setFscPct] = useState('');
  const [testScore, setTestScore] = useState('');
  const [program, setProgram] = useState('');
  const [year, setYear] = useState('latest');
  const [institution, setInstitution] = useState('All');
  const [cutoffs, setCutoffs] = useState<any[]>([]);
  const [results, setResults] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const isUni = type === 'university';
  const info = typeInfo(type);

  useEffect(() => {
    fetchProfile().then((p) => {
      setProfile(p);
      setType(admissionTypeForLevel(p?.education?.level || p?.educationLevel));
      if (p?.marks?.matricPct) setMatricPct(String(p.marks.matricPct));
      if (p?.marks?.fscPct) setFscPct(String(p.marks.fscPct));
      if (p?.marks?.entryTestScore) setTestScore(String(p.marks.entryTestScore));
      if (p?.targetCareer) setProgram(p.targetCareer);
    }).catch(() => {});
  }, []);
  useEffect(() => {
    let alive = true;
    setCutoffs([]); setResults(null); setError('');
    apiClient.get('/api/merit-cutoffs', { params: { type } })
      .then(({ data }) => { if (alive) setCutoffs(Array.isArray(data?.data) ? data.data : []); }).catch(() => {});
    return () => { alive = false; };
  }, [type]);
  const stream = profileStream(profile);

  const inYear = (r: any) => year === 'latest' || r.academic_year === year;
  const programOptions = useMemo(() => {
    const m = new Map<string, Set<string>>();
    cutoffs.forEach((r) => {
      if (!inYear(r)) return;
      if (!m.has(r.program_name)) m.set(r.program_name, new Set());
      m.get(r.program_name)!.add(String(r.university_name).toLowerCase());
    });
    const names = [...m.keys()].sort((a, b) => a.localeCompare(b));
    // Universities: every programme, direct routes first; others are labelled, not hidden (same as the website).
    return (isUni ? programmesForStream(names, stream) : names).map((p) => {
      const n = m.get(p)?.size || 0;
      const note = isUni ? programmeRouteNote(p, stream) : '';
      return { value: p, label: p, count: n, hint: `${n} ${n === 1 ? info.one : info.plural}${note ? ` · ${note}` : ''}` };
    });
  }, [cutoffs, year, stream, isUni]); // eslint-disable-line react-hooks/exhaustive-deps
  const institutionOptions = useMemo(() => {
    const set = new Map<string, string>();
    cutoffs.forEach((r) => { if (r.program_name === program && inYear(r)) set.set(r.university_name, r.city); });
    return [...set].sort((a, b) => a[0].localeCompare(b[0])).map(([u, city]) => ({ value: u, label: u, hint: city || '' }));
  }, [cutoffs, program, year]); // eslint-disable-line react-hooks/exhaustive-deps
  const yearOptions = useMemo(() => {
    const ys = [...new Set(cutoffs.map((r) => String(r.academic_year)))].sort().reverse();
    return [{ value: 'latest', label: 'Latest available (each institution)' }, ...ys.map((y) => ({ value: y, label: y }))];
  }, [cutoffs]);

  useEffect(() => {
    if (!programOptions.length) return;
    const saved = String(profile?.targetCareer || '').trim().toLowerCase();
    const matched = isUni && saved && (programOptions.find((o) => o.value.toLowerCase() === saved)
      || programOptions.find((o) => saved.includes(o.value.toLowerCase()) || o.value.toLowerCase().includes(saved)));
    if (matched) { setProgram(matched.value); return; }
    // Otherwise the programme offered by the most institutions.
    setProgram((cur) => (programOptions.some((o) => o.value === cur) ? cur : programOptions.reduce((a, b) => (b.count > a.count ? b : a)).value));
  }, [programOptions, profile?.targetCareer]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setInstitution('All'); }, [program, year, type]);

  const calculate = async () => {
    const marks = isUni ? [matricPct, fscPct, testScore] : [matricPct, testScore];
    if (!marks.some((v) => v.trim() !== '')) { setError(isUni ? 'Enter your FSc % and entry test score.' : 'Enter your Matric (or previous class) %.'); return; }
    if (marks.some((v) => v.trim() !== '' && (!Number.isFinite(Number(v)) || Number(v) < 0 || Number(v) > 100))) { setError('Marks must be between 0 and 100.'); return; }
    if (!program) { setError('Choose a programme.'); return; }
    const failed = passingPercentProblem(matricPct, 'Matric')
      || (isUni ? passingPercentProblem(fscPct, 'FSc', 'fscUniversity') : null)
      || passingPercentProblem(testScore, 'Entry test score', entryTestKindForProgramme(program));
    if (failed) { setError(failed); return; }
    const num = (v: string) => (v.trim() === '' ? null : Number(v));
    setLoading(true); setError('');
    try {
      const { data } = await apiClient.post('/api/merit-cutoffs/calculator', {
        institutionType: type, matricPct: num(matricPct), fscPct: isUni ? num(fscPct) : null, entryTestScore: num(testScore), programKeyword: program, year,
      });
      setResults(data);
    } catch (e: any) { setError(e?.response?.data?.error || 'Calculator failed'); }
    finally { setLoading(false); }
  };

  const shown = (results?.results || []).filter((r: any) => institution === 'All' || r.universityName === institution);
  const forecasts = useMeritForecasts();
  const programChoices = !program || programOptions.some((o) => o.value === program) ? programOptions : [{ value: program, label: program, hint: 'Saved on your profile' }, ...programOptions];
  const field = [styles.field, { borderColor: c.border, backgroundColor: c.surface }];
  const label = [styles.label, { color: c.text }];
  const markInput = (text: string, value: string, set: (v: string) => void, placeholder: string) => (
    <>
      <Text style={label}>{text}</Text>
      <View style={field}><TextInput value={value} onChangeText={set} keyboardType="decimal-pad" placeholder={placeholder} placeholderTextColor={c.muted} style={[styles.input, { color: c.text }]} /><Text style={{ color: c.muted }}>%</Text></View>
    </>
  );

  return (
    <ScrollView style={{ backgroundColor: c.bg }} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={{ alignItems: 'center', gap: 6 }}>
        <View style={styles.pill}><Calculator size={15} color="#2f5a51" /><Text style={{ color: '#264940', fontSize: FontSize.sm, fontWeight: FontWeight.semibold }}>Merit Cutoff Calculator</Text></View>
        <Text style={[styles.title, { color: c.text }]}>Will I Get In?</Text>
        <Text style={{ color: c.muted, fontSize: FontSize.sm, textAlign: 'center' }}>Compare your aggregate with the merit each university, college or school published for your programme.</Text>
      </View>

      <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
        <Text style={label}>Admission to</Text>
        <View style={styles.types}>
          {ADMISSION_TYPES.map((t) => {
            const on = t.value === type;
            return (
              <TouchableOpacity key={t.value} onPress={() => setType(t.value)} accessibilityRole="radio" accessibilityState={{ selected: on }}
                style={[styles.type, { borderColor: on ? '#3f6f65' : c.border, backgroundColor: on ? '#eef3f2' : c.surface }]}>
                <Text style={{ color: on ? '#264940' : c.text, fontSize: FontSize.sm, fontWeight: FontWeight.semibold }}>{t.label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
        {markInput(type === 'school' ? 'Previous class / Matric %' : 'Matric / SSC %', matricPct, setMatricPct, 'e.g. 88.5')}
        {isUni && markInput('FSc / Inter %', fscPct, setFscPct, 'e.g. 85.5')}
        {markInput(isUni ? 'Entry test %' : 'Admission test % (if any)', testScore, setTestScore, 'e.g. 78.0')}
        <SelectField label="Programme" value={program} onChange={setProgram} options={programChoices}
          placeholder={programOptions.length ? 'Choose a programme' : `No merit published for ${info.plural} yet`}
          searchPlaceholder="Search programme, e.g. MBBS, FSc Pre-Medical…" />
        <SelectField label="Merit year" value={year} onChange={setYear} options={yearOptions} searchPlaceholder="Search year…" />
        <SelectField label="Institution (optional)" value={institution} onChange={setInstitution} options={institutionOptions}
          allLabel={`All ${institutionOptions.length} ${info.plural} offering ${program || 'this programme'}`} searchPlaceholder="Search…" />
        <SampleDataNotice show={cutoffs.some((r) => r.is_sample)} />
        <View style={[styles.row, styles.agg, { backgroundColor: c.surface2, alignItems: 'flex-start' }]}>
          <Info size={15} color={c.muted} />
          <Text style={{ color: c.muted, fontSize: FontSize.xs, flex: 1, lineHeight: 17 }}>Each institution has its own formula (for example ECAT: Matric 17% · FSc 50% · Test 33%). Your aggregate is worked out with that formula on every result.</Text>
        </View>
        {!!error && <View style={styles.row}><AlertCircle size={15} color="#b9533a" /><Text style={{ color: '#b9533a', fontSize: FontSize.sm, flex: 1 }}>{error}</Text></View>}
        <TouchableOpacity onPress={() => void calculate()} disabled={loading || !programOptions.length} style={[styles.button, { opacity: loading || !programOptions.length ? 0.6 : 1 }]}>
          {loading ? <ActivityIndicator color="#fff" /> : <><Calculator size={16} color="#fff" /><Text style={{ color: '#fff', fontWeight: FontWeight.bold }}>Calculate My Chances</Text></>}
        </TouchableOpacity>
      </View>

      {results && (
        <View style={{ gap: Spacing.md }}>
          <Text style={{ color: c.text, fontSize: FontSize.lg, fontWeight: FontWeight.bold }}>Results for <Text style={{ color: '#2f5a51' }}>{results.programSearched}</Text> — {results.year === 'latest' ? 'latest merit' : results.year}</Text>
          {shown.length === 0 && (
            <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border, alignItems: 'center' }]}>
              <Search size={36} color={c.border} />
              <Text style={{ color: c.muted, textAlign: 'center' }}>{results.message || 'No merit found for this choice.'}</Text>
            </View>
          )}
          {shown.map((r: any) => {
            const cfg = CHANCE[r.chance] || CHANCE.UNLIKELY;
            return (
              <View key={`${r.universityName}-${r.programName}`} style={[styles.result, { backgroundColor: cfg.bg, borderColor: cfg.border }]}>
                <View style={[styles.row, { alignItems: 'flex-start' }]}>
                  <View style={{ flex: 1 }}>
                    <View style={styles.row}><cfg.icon size={15} color={cfg.iconColor} /><Text style={{ color: '#1e293b', fontWeight: FontWeight.bold, fontSize: FontSize.sm, flex: 1 }}>{r.universityName}</Text></View>
                    <Text style={{ color: '#5d6a63', fontSize: FontSize.xs, marginTop: 2 }}>{r.programName}{r.entryTest ? ` · ${r.entryTest}` : ''}{r.city ? ` · ${r.city}` : ''}  <Text style={{ fontWeight: '700', color: r.estimate ? '#5d6a63' : '#0d6349' }}>{r.estimate ? 'Estimate' : 'Verified'}</Text></Text>
                    {!!r.weights && <Text style={{ color: '#94a3b8', fontSize: 11, marginTop: 2 }}>Formula: {formulaText(r.weights)}</Text>}
                  </View>
                  <Text style={[styles.chance, { color: cfg.color, borderColor: cfg.border }]}>{cfg.label}</Text>
                </View>
                {r.chance === 'NEEDS_INPUT' ? (
                  <Text style={{ color: '#475569', fontSize: FontSize.sm }}>Merit {r.academicYear}: <Text style={{ fontWeight: FontWeight.bold }}>{r.meritCutoff}%</Text>. Enter your {(r.needs || []).join(' and ')} to check this one.</Text>
                ) : (
                  <View style={[styles.row, { gap: 6 }]}>
                    {([[`${r.yourAggregate}%`, 'Your Score', '#1e293b', 'rgba(255,255,255,0.6)'], [`${r.meritCutoff}%`, `${r.academicYear} Merit`, '#1e293b', 'rgba(255,255,255,0.6)'],
                      [`${r.gap >= 0 ? '+' : ''}${r.gap}%`, 'Gap', r.gap >= 0 ? '#0d6349' : '#9c4430', r.gap >= 0 ? '#ecfdf5' : '#fbf0ec']] as [string, string, string, string][]).map(([v, l, col, bg]) => (
                      <View key={l} style={[styles.stat, { backgroundColor: bg }]}><Text style={{ color: col, fontWeight: FontWeight.bold, fontSize: FontSize.xs }}>{v}</Text><Text style={{ color: '#5d6a63', fontSize: FontSize.xs }}>{l}</Text></View>
                    ))}
                  </View>
                )}
                <ForecastLine f={forecasts.get(forecastKey(r.universityName, r.programName))} aggregate={r.yourAggregate} />
                {!!r.sourceUrl && (
                  <TouchableOpacity onPress={() => Linking.openURL(r.sourceUrl)} style={styles.row}><ExternalLink size={12} color="#2f5a51" /><Text style={{ color: '#2f5a51', fontSize: FontSize.xs }}>Source</Text></TouchableOpacity>
                )}
              </View>
            );
          })}
          <View style={[styles.row, styles.note]}>
            <AlertCircle size={15} color="#855413" />
            <Text style={{ color: '#855413', fontSize: FontSize.xs, flex: 1, lineHeight: 17 }}>Verified merit comes from published merit lists (tap Source). Merit marked Estimate is approximate, not an official figure. Merit changes every year, so always check the official admissions portal before applying.</Text>
          </View>
        </View>
      )}

      <MeritLists type={type} />
    </ScrollView>
  );
}

/** Published merit, one card per institution, each programme once with its latest merit. */
function MeritLists({ type }: { type: AdmissionType }) {
  const { colors: c } = useTheme();
  const info = typeInfo(type);
  const [search, setSearch] = useState('');
  const [data, setData] = useState<{ list: any[]; total: number } | null>(null);
  const [limit, setLimit] = useState(6);

  useEffect(() => {
    let alive = true;
    setData(null);
    const t = setTimeout(() => {
      apiClient.get('/api/merit-lists', { params: { type, limit: 200, ...(search.trim() ? { search: search.trim() } : {}) } })
        .then(({ data: d }) => { if (alive) setData({ list: Array.isArray(d?.data) ? d.data : [], total: d?.total || 0 }); })
        .catch(() => { if (alive) setData({ list: [], total: 0 }); });
    }, 300);
    return () => { alive = false; clearTimeout(t); };
  }, [type, search]);
  useEffect(() => { setLimit(6); }, [type, search]);

  return (
    <View style={{ gap: Spacing.md }}>
      <View style={styles.row}><ListOrdered size={18} color="#2f5a51" /><Text style={{ color: c.text, fontSize: FontSize.lg, fontWeight: FontWeight.bold }}>Merit lists — {info.plural}</Text></View>
      <View style={[styles.field, { borderColor: c.border, backgroundColor: c.surface }]}>
        <Search size={15} color={c.muted} />
        <TextInput value={search} onChangeText={setSearch} placeholder={`Search ${info.plural} or city`} placeholderTextColor={c.muted} style={[styles.input, { color: c.text }]} />
      </View>
      {!data ? <ActivityIndicator color="#2f5a51" /> : data.list.length === 0 ? (
        <Text style={{ color: c.muted, textAlign: 'center' }}>No merit has been published for {info.plural}{search ? ' matching your search' : ''} yet.</Text>
      ) : (
        <>
          <Text style={{ color: c.muted, fontSize: FontSize.xs }}>{data.total} {data.total === 1 ? info.one : info.plural} with published merit.</Text>
          {data.list.slice(0, limit).map((inst) => (
            <View key={inst.name} style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
              <Text style={{ color: c.text, fontWeight: FontWeight.bold, fontSize: FontSize.sm }}>{inst.name}</Text>
              {!!inst.city && <Text style={{ color: c.muted, fontSize: FontSize.xs }}>{inst.city}</Text>}
              {inst.programs.map((p: any) => {
                const diff = p.previous ? Math.round((p.latest.meritPct - p.previous.meritPct) * 100) / 100 : null;
                return (
                  <View key={p.programName} style={[styles.row, styles.listRow, { borderTopColor: c.border }]}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: c.text, fontSize: FontSize.xs }}>{p.programName}</Text>
                      <Text style={{ color: c.muted, fontSize: 10 }}>{formulaText(p.weights)} · {p.estimate ? 'Estimate' : 'Verified'}</Text>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={{ color: c.text, fontSize: FontSize.xs, fontWeight: FontWeight.bold }}>{p.latest.meritPct}% <Text style={{ color: c.muted, fontWeight: FontWeight.normal }}>{p.latest.academicYear}</Text></Text>
                      {diff != null && diff !== 0 && (
                        <View style={styles.row}>
                          {diff > 0 ? <TrendingUp size={11} color="#9c4430" /> : <TrendingDown size={11} color="#0f7a58" />}
                          <Text style={{ color: diff > 0 ? '#9c4430' : '#0f7a58', fontSize: 10 }}>{diff > 0 ? '+' : ''}{diff}</Text>
                        </View>
                      )}
                    </View>
                  </View>
                );
              })}
            </View>
          ))}
          {data.list.length > limit && (
            <TouchableOpacity onPress={() => setLimit((n) => n + 6)} style={[styles.more, { borderColor: c.border }]}>
              <Text style={{ color: c.text, fontWeight: FontWeight.semibold, fontSize: FontSize.sm }}>Show more ({data.list.length - limit} more)</Text>
            </TouchableOpacity>
          )}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.lg, paddingBottom: 100, gap: Spacing.lg },
  pill:    { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 6, borderRadius: 99, backgroundColor: '#eef3f2', borderWidth: 1, borderColor: '#bfdbfe' },
  title:   { fontFamily: Fonts.display, fontSize: FontSize['3xl'], fontWeight: FontWeight.extrabold },
  card:    { borderWidth: 1, borderRadius: Radius['2xl'], padding: Spacing.lg, gap: Spacing.sm },
  label:   { fontSize: FontSize.sm, fontWeight: FontWeight.semibold, marginTop: 4 },
  types:   { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  type:    { flexGrow: 1, flexBasis: '45%', borderWidth: 1, borderRadius: Radius.lg, paddingVertical: 10, paddingHorizontal: 12 },
  field:   { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: Radius.lg, paddingHorizontal: Spacing.md },
  input:   { flex: 1, paddingVertical: 10, fontSize: FontSize.sm },
  row:     { flexDirection: 'row', alignItems: 'center', gap: 6 },
  agg:     { padding: Spacing.md, borderRadius: Radius.lg },
  button:  { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 46, borderRadius: Radius.lg, backgroundColor: '#2f5a51', marginTop: 4 },
  result:  { borderWidth: 2, borderRadius: Radius['2xl'], padding: Spacing.lg, gap: Spacing.sm },
  chance:  { fontSize: FontSize.xs, fontWeight: FontWeight.extrabold, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 99, borderWidth: 1, overflow: 'hidden' },
  stat:    { flex: 1, alignItems: 'center', padding: 8, borderRadius: Radius.md },
  note:    { alignItems: 'flex-start', padding: Spacing.md, borderRadius: Radius.lg, backgroundColor: '#fcf6ea', borderWidth: 1, borderColor: '#fde68a' },
  listRow: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 6, alignItems: 'flex-start' },
  more:    { alignItems: 'center', paddingVertical: 12, borderWidth: 1, borderRadius: Radius.lg },
});
