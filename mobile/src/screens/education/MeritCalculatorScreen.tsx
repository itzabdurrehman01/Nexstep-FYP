/**
 * Merit Calculator — same inputs, dropdowns, wording and result cards as the website's
 * MeritCalculatorTab.jsx: programmes / years / universities come from the cut-off data,
 * filtered to the student's group, then POST /api/merit-cutoffs/calculator.
 */
import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Linking, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { AlertCircle, Calculator, CheckCircle2, ExternalLink, Info, Search, TrendingUp } from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import { apiClient } from '../../api/client';
import { fetchProfile } from '../../api/careers';
import { SampleDataNotice, SelectField } from '../../components/SelectField';
import { useTheme } from '../../context/ThemeContext';
import { profileStream, programmesForStream } from '../../utils/streamMatch';
import { FontSize, FontWeight, Radius, Spacing } from '../../utils/theme';

const PROGRAMS = [
  'Computer Science', 'Software Engineering', 'Electrical Engineering', 'Mechanical Engineering',
  'Civil Engineering', 'MBBS', 'BDS', 'Pharm-D', 'BBA', 'Economics', 'Physics', 'Mathematics',
  'Computer Engineering', 'Chemical Engineering', 'Aerospace Engineering',
];
const CHANCE: Record<string, { label: string; color: string; bg: string; border: string; icon: LucideIcon; iconColor: string }> = {
  LIKELY:        { label: 'Likely Admission', color: '#047857', bg: '#ecfdf5', border: '#a7f3d0', icon: CheckCircle2, iconColor: '#059669' },
  BORDERLINE:    { label: 'Borderline',       color: '#b45309', bg: '#fffbeb', border: '#fde68a', icon: AlertCircle,  iconColor: '#f59e0b' },
  UNLIKELY:      { label: 'Unlikely',         color: '#c2410c', bg: '#fff7ed', border: '#fed7aa', icon: TrendingUp,   iconColor: '#f97316' },
  VERY_UNLIKELY: { label: 'Very Unlikely',    color: '#b91c1c', bg: '#fef2f2', border: '#fecaca', icon: AlertCircle,  iconColor: '#ef4444' },
};

export function MeritCalculatorScreen() {
  const { colors: c } = useTheme();
  const [profile, setProfile] = useState<any>(null);
  const [fscPct, setFscPct] = useState('');
  const [testScore, setTestScore] = useState('');
  const [program, setProgram] = useState('Computer Science');
  const [year, setYear] = useState('2024-25');
  const [university, setUniversity] = useState('All');
  const [cutoffs, setCutoffs] = useState<any[]>([]);
  const [results, setResults] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    apiClient.get('/api/merit-cutoffs').then(({ data }) => setCutoffs(Array.isArray(data?.data) ? data.data : [])).catch(() => {});
    fetchProfile().then((p) => {
      setProfile(p);
      if (p?.marks?.fscPct) setFscPct(String(p.marks.fscPct));
      if (p?.marks?.entryTestScore) setTestScore(String(p.marks.entryTestScore));
      if (p?.targetCareer) setProgram(p.targetCareer);
    }).catch(() => {});
  }, []);
  const stream = profileStream(profile);

  const programOptions = useMemo(() => {
    const m = new Map<string, number>();
    cutoffs.forEach((r) => { if (r.academic_year === year) m.set(r.program_name, (m.get(r.program_name) || 0) + 1); });
    const counts = m.size ? m : new Map(PROGRAMS.map((p) => [p, 0]));
    // Only programmes the student's group can apply to, best matches first (same rule as the website).
    return programmesForStream([...counts.keys()].sort((a, b) => a.localeCompare(b)), stream)
      .map((p) => { const n = counts.get(p) || 0; return { value: p, label: p, hint: n ? `${n} ${n === 1 ? 'university' : 'universities'}` : undefined }; });
  }, [cutoffs, year, stream]);
  const universityOptions = useMemo(() => {
    const set = new Map<string, string>();
    cutoffs.forEach((r) => { if (r.program_name === program && r.academic_year === year) set.set(r.university_name, r.city); });
    return [...set].sort((a, b) => a[0].localeCompare(b[0])).map(([u, city]) => ({ value: u, label: u, hint: city || '' }));
  }, [cutoffs, program, year]);
  const yearOptions = useMemo(() => {
    const ys = [...new Set(cutoffs.map((r) => r.academic_year))].sort().reverse();
    return (ys.length ? ys : ['2024-25', '2023-24']).map((y, i) => ({ value: y, label: i === 0 ? `${y} (latest)` : y }));
  }, [cutoffs]);

  useEffect(() => {
    if (!programOptions.length) return;
    const saved = String(profile?.targetCareer || '').trim().toLowerCase();
    const matched = saved && (programOptions.find((o) => o.value.toLowerCase() === saved)
      || programOptions.find((o) => saved.includes(o.value.toLowerCase()) || o.value.toLowerCase().includes(saved)));
    if (matched) { setProgram(matched.value); return; }
    setProgram((cur) => (programOptions.some((o) => o.value === cur) ? cur : programOptions[0].value));
  }, [programOptions, profile?.targetCareer]);
  useEffect(() => { setUniversity('All'); }, [program, year]);

  const calculate = async () => {
    if (!fscPct || !testScore) { setError('Enter both FSc % and entry test score'); return; }
    setLoading(true); setError('');
    try {
      const { data } = await apiClient.post('/api/merit-cutoffs/calculator', { fscPct: Number(fscPct), entryTestScore: Number(testScore), programKeyword: program, year });
      setResults(data);
    } catch (e: any) { setError(e?.response?.data?.error || 'Calculator failed'); }
    finally { setLoading(false); }
  };

  const shown = (results?.results || []).filter((r: any) => university === 'All' || r.universityName === university);
  const programChoices = programOptions.some((o) => o.value === program) ? programOptions : [{ value: program, label: program, hint: 'Saved on your profile' }, ...programOptions];
  const field = [styles.field, { borderColor: c.border, backgroundColor: c.surface }];
  const label = [styles.label, { color: c.text }];

  return (
    <ScrollView style={{ backgroundColor: c.bg }} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={{ alignItems: 'center', gap: 6 }}>
        <View style={styles.pill}><Calculator size={15} color="#2563eb" /><Text style={{ color: '#1d4ed8', fontSize: FontSize.sm, fontWeight: FontWeight.semibold }}>Merit Cutoff Calculator</Text></View>
        <Text style={[styles.title, { color: c.text }]}>Will I Get In?</Text>
        <Text style={{ color: c.muted, fontSize: FontSize.sm, textAlign: 'center' }}>Compare your aggregate with past university merit cut-offs for your programme.</Text>
      </View>

      <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
        <Text style={label}>FSc / Inter Percentage</Text>
        <View style={field}><TextInput value={fscPct} onChangeText={setFscPct} keyboardType="decimal-pad" placeholder="e.g. 85.5" placeholderTextColor={c.muted} style={[styles.input, { color: c.text }]} /><Text style={{ color: c.muted }}>%</Text></View>
        <Text style={label}>Entry Test Score</Text>
        <View style={field}><TextInput value={testScore} onChangeText={setTestScore} keyboardType="decimal-pad" placeholder="e.g. 78.0" placeholderTextColor={c.muted} style={[styles.input, { color: c.text }]} /><Text style={{ color: c.muted }}>%</Text></View>
        <SelectField label="Program" value={program} onChange={setProgram} options={programChoices} searchPlaceholder="Search programme, e.g. MBBS, BS Computer Science…" />
        <SelectField label="Academic Year" value={year} onChange={setYear} options={yearOptions} searchPlaceholder="Search year…" />
        <SelectField label="University (optional)" value={university} onChange={setUniversity} options={universityOptions}
          allLabel={`All ${universityOptions.length} universities offering ${program}`} searchPlaceholder="Search university…" />
        <SampleDataNotice show={cutoffs.some((r) => r.is_sample)} />
        {!!fscPct && !!testScore && (
          <View style={[styles.row, styles.agg, { backgroundColor: c.surface2 }]}>
            <Info size={15} color={c.muted} />
            <Text style={{ color: c.muted, fontSize: FontSize.sm, flex: 1 }}>Your aggregate (50/50 formula): <Text style={{ color: c.text, fontWeight: FontWeight.bold }}>{((Number(fscPct) * 0.5) + (Number(testScore) * 0.5)).toFixed(1)}%</Text></Text>
          </View>
        )}
        {!!error && <View style={styles.row}><AlertCircle size={15} color="#ef4444" /><Text style={{ color: '#ef4444', fontSize: FontSize.sm }}>{error}</Text></View>}
        <TouchableOpacity onPress={() => void calculate()} disabled={loading} style={[styles.button, { opacity: loading ? 0.6 : 1 }]}>
          {loading ? <ActivityIndicator color="#fff" /> : <><Calculator size={16} color="#fff" /><Text style={{ color: '#fff', fontWeight: FontWeight.bold }}>Calculate My Chances</Text></>}
        </TouchableOpacity>
      </View>

      {results && (
        <View style={{ gap: Spacing.md }}>
          <Text style={{ color: c.text, fontSize: FontSize.lg, fontWeight: FontWeight.bold }}>Results for <Text style={{ color: '#2563eb' }}>{results.programSearched}</Text> — {results.year}</Text>
          {shown.length === 0 && (
            <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border, alignItems: 'center' }]}>
              <Search size={36} color={c.border} />
              <Text style={{ color: c.muted, textAlign: 'center' }}>{results.message}</Text>
              <Text style={{ color: c.muted, fontSize: FontSize.xs, textAlign: 'center' }}>Try searching &quot;Computer Science&quot;, &quot;MBBS&quot;, or &quot;Electrical Engineering&quot;</Text>
            </View>
          )}
          {shown.map((r: any, i: number) => {
            const cfg = CHANCE[r.chance] || CHANCE.UNLIKELY;
            return (
              <View key={`${r.universityName}-${i}`} style={[styles.result, { backgroundColor: cfg.bg, borderColor: cfg.border }]}>
                <View style={[styles.row, { alignItems: 'flex-start' }]}>
                  <View style={{ flex: 1 }}>
                    <View style={styles.row}><cfg.icon size={15} color={cfg.iconColor} /><Text style={{ color: '#1e293b', fontWeight: FontWeight.bold, fontSize: FontSize.sm, flex: 1 }}>{r.universityName}</Text></View>
                    <Text style={{ color: '#64748b', fontSize: FontSize.xs, marginTop: 2 }}>{r.programName}  <Text style={{ fontWeight: '700', color: r.estimate ? '#64748b' : '#047857' }}>{r.estimate ? 'Estimate' : 'Verified'}</Text></Text>
                  </View>
                  <Text style={[styles.chance, { color: cfg.color, borderColor: cfg.border }]}>{cfg.label}</Text>
                </View>
                <View style={[styles.row, { gap: 6 }]}>
                  {([[`${r.yourAggregate}%`, 'Your Score', '#1e293b', 'rgba(255,255,255,0.6)'], [`${r.meritCutoff}%`, `${results.year} Cutoff`, '#1e293b', 'rgba(255,255,255,0.6)'],
                    [`${r.gap >= 0 ? '+' : ''}${r.gap}%`, 'Gap', r.gap >= 0 ? '#047857' : '#dc2626', r.gap >= 0 ? '#ecfdf5' : '#fef2f2']] as [string, string, string, string][]).map(([v, l, col, bg]) => (
                    <View key={l} style={[styles.stat, { backgroundColor: bg }]}><Text style={{ color: col, fontWeight: FontWeight.bold, fontSize: FontSize.xs }}>{v}</Text><Text style={{ color: '#64748b', fontSize: FontSize.xs }}>{l}</Text></View>
                  ))}
                </View>
                {!!r.sourceUrl && (
                  <TouchableOpacity onPress={() => Linking.openURL(r.sourceUrl)} style={styles.row}><ExternalLink size={12} color="#2563eb" /><Text style={{ color: '#2563eb', fontSize: FontSize.xs }}>Source</Text></TouchableOpacity>
                )}
              </View>
            );
          })}
          <View style={[styles.row, styles.note]}>
            <AlertCircle size={15} color="#92400e" />
            <Text style={{ color: '#92400e', fontSize: FontSize.xs, flex: 1, lineHeight: 17 }}>Verified cutoffs come from published merit lists (tap Source). Cutoffs marked Estimate are approximate, not official figures. Merit changes every year, so always check the official admissions portal before applying.</Text>
          </View>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.lg, paddingBottom: 100, gap: Spacing.lg },
  pill:    { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 6, borderRadius: 99, backgroundColor: '#eff6ff', borderWidth: 1, borderColor: '#bfdbfe' },
  title:   { fontSize: FontSize['3xl'], fontWeight: FontWeight.extrabold },
  card:    { borderWidth: 1, borderRadius: Radius['2xl'], padding: Spacing.lg, gap: Spacing.sm },
  label:   { fontSize: FontSize.sm, fontWeight: FontWeight.semibold, marginTop: 4 },
  field:   { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: Radius.lg, paddingHorizontal: Spacing.md },
  input:   { flex: 1, paddingVertical: 10, fontSize: FontSize.sm },
  row:     { flexDirection: 'row', alignItems: 'center', gap: 6 },
  agg:     { padding: Spacing.md, borderRadius: Radius.lg },
  button:  { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 46, borderRadius: Radius.lg, backgroundColor: '#2563eb', marginTop: 4 },
  result:  { borderWidth: 2, borderRadius: Radius['2xl'], padding: Spacing.lg, gap: Spacing.sm },
  chance:  { fontSize: FontSize.xs, fontWeight: FontWeight.extrabold, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 99, borderWidth: 1, overflow: 'hidden' },
  stat:    { flex: 1, alignItems: 'center', padding: 8, borderRadius: Radius.md },
  note:    { alignItems: 'flex-start', padding: Spacing.md, borderRadius: Radius.lg, backgroundColor: '#fffbeb', borderWidth: 1, borderColor: '#fde68a' },
});
