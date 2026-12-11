/**
 * Degree to Career — the mobile version of the website's tabs/DegreeCareerTab.jsx.
 * Compare degrees only (degree facts side by side), then see the jobs each degree's field leads to.
 * When the student has a target career, its degrees come first, with other degrees that fit their
 * interest (RIASEC), marks and stream beside it as side support. "All degrees" lists every degree.
 * Degrees: config/degreesData.ts. Jobs, salary bands and hiring sectors: config/careersData.ts.
 */
import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Linking, ActivityIndicator } from 'react-native';
import {
  ArrowRightLeft, BookOpen, Briefcase, Building2, CheckCircle2, CheckSquare, DollarSign, GraduationCap, Grid,
  Plus, Search, Sparkles, Square, Target, TrendingUp, X,
} from 'lucide-react-native';
import { fetchProfile } from '../../api/careers';
import { onDataChanged } from '../../utils/liveData';
import { useTheme } from '../../context/ThemeContext';
import { useLanguage } from '../../context/LanguageContext';
import { FontSize, FontWeight, Radius, Spacing } from '../../utils/theme';
import { SampleDataNotice, SelectField } from '../../components/SelectField';
import { apiClient } from '../../api/client';
import { useCareers, useDegrees } from '../../utils/catalog';
import {
  degreeFields, sortDegrees, degreeOutcomes, degreesForTarget, matchDegree, recommendDegrees,
  type Career, type Degree, type MatchProfile,
} from '../../utils/degreeMatch';

const GREEN = '#0f7a58';
const MAX_COMPARE = 4;

/** Rows of the comparison: degree facts only. */
const COMPARE_ROWS: { key: string; label: string; get: (d: Degree) => string }[] = [
  { key: 'field', label: 'Field', get: (d) => d.field },
  { key: 'duration', label: 'Duration', get: (d) => d.duration },
  { key: 'credit', label: 'Credit hours', get: (d) => d.creditHours },
  { key: 'elig', label: 'Who can apply', get: (d) => d.eligibility },
  { key: 'tests', label: 'Entry tests', get: (d) => d.entryTests.join(', ') },
  { key: 'fee', label: 'Fee per year (PKR, approx.)', get: (d) => d.feePerYearPkr },
  { key: 'accr', label: 'Accreditation', get: (d) => d.accreditation },
  { key: 'diff', label: 'Admission difficulty', get: (d) => `${d.difficulty}/10` },
  { key: 'subjects', label: 'Core subjects', get: (d) => d.coreSubjects.join(', ') },
  { key: 'unis', label: 'Where to study', get: (d) => d.topUniversities.join(', ') },
];

const SORTS: Record<string, (a: Degree, b: Degree) => number> = {
  field: () => 0,
  name: (a, b) => a.name.localeCompare(b.name),
  difficulty: (a, b) => b.difficulty - a.difficulty,
  easiest: (a, b) => a.difficulty - b.difficulty,
};

/** Degrees, careers and fields from the API, shared with every part of this screen. */
const Cat = React.createContext<{ degrees: Degree[]; careers: Career[]; fields: string[] }>({ degrees: [], careers: [], fields: [] });
const useCat = () => React.useContext(Cat);
type Outcomes = { certifications?: { provider: string; title: string; url: string }[]; postgraduateOptions?: { degree: string; test: string; note?: string }[] };
const demandColor = (d?: string) => (d === 'Very High' || d === 'High' ? ['#0d6349', 'rgba(16,185,129,0.12)'] : d === 'Medium' ? ['#a96c15', 'rgba(245,158,11,0.14)'] : ['#5d6a63', 'rgba(100,116,139,0.12)']);

type Profile = MatchProfile & { targetCareer?: string | null; education?: { stream?: string | null; program?: string | null; degree?: string | null } | null };

export function DegreeCareerScreen({ onNavigate }: { onNavigate?: (route: string) => void } = {}) {
  const { colors: c } = useTheme();
  const { language } = useLanguage();
  const ur = language === 'ur';
  const [viewMode, setViewMode] = useState<'compare' | 'directory'>('compare');
  const [profile, setProfile] = useState<Profile | null>(null);

  useEffect(() => {
    let live = true;
    const load = () => fetchProfile().then((p: Profile) => { if (live) setProfile(p); }).catch(() => {});
    load();
    const off = onDataChanged(load);
    return () => { live = false; if (typeof off === 'function') off(); };
  }, []);

  const degreeList = useDegrees();
  const careerList = useCareers();
  const [outcomes, setOutcomes] = useState<Outcomes | null>(null);
  useEffect(() => {
    let alive = true;
    apiClient.get('/api/degree-outcomes').then((r) => { if (alive) setOutcomes(r.data); }).catch(() => {});
    return () => { alive = false; };
  }, []);
  const DEGREES = useMemo(() => sortDegrees(degreeList.data), [degreeList.data]);
  const CAREERS_DATA = careerList.data;
  const catalog = useMemo(() => ({ degrees: DEGREES, careers: CAREERS_DATA, fields: degreeFields(DEGREES) }), [DEGREES, CAREERS_DATA]);
  const DEGREE_FIELDS = catalog.fields;
  const FREE_CERTS = outcomes?.certifications || [];
  const GENERAL_POSTGRAD = outcomes?.postgraduateOptions || [];

  const targetDegrees = useMemo(() => degreesForTarget(profile?.targetCareer, CAREERS_DATA, DEGREES), [profile?.targetCareer, CAREERS_DATA, DEGREES]);
  const initial = useMemo(() => {
    const e = profile?.education;
    const mine = matchDegree([e?.program, e?.degree, e?.stream, profile?.preferredStream].filter(Boolean).join(' '), DEGREES);
    const side = recommendDegrees(profile, DEGREES, { exclude: targetDegrees.map((d) => d.id), related: targetDegrees, limit: 1 })[0]?.degree.id;
    return [...new Set([...targetDegrees.map((d) => d.id), mine, side, ...DEGREES.map((d) => d.id)].filter(Boolean) as string[])].slice(0, 2);
  }, [targetDegrees, profile, DEGREES]);
  const [picked, setPicked] = useState<string[]>(initial);
  const [touched, setTouched] = useState(false);
  useEffect(() => { if (!touched) setPicked(initial); }, [initial, touched]);
  const choose = (ids: string[]) => { setTouched(true); setPicked(ids); };
  const openInCompare = (ids: string[]) => { choose([...new Set([...ids, ...picked])].slice(0, MAX_COMPARE)); setViewMode('compare'); };
  const toggle = (id: string) => {
    if (picked.includes(id)) { if (picked.length > 1) choose(picked.filter((x) => x !== id)); }
    else if (picked.length < MAX_COMPARE) choose([...picked, id]);
  };

  const card = [styles.card, { backgroundColor: c.surface, borderColor: c.border }];

  if (degreeList.loading || degreeList.error || !DEGREES.length) {
    return (
      <View style={{ flex: 1, backgroundColor: c.bg, alignItems: 'center', justifyContent: 'center', padding: Spacing.xl, gap: Spacing.md }}>
        {degreeList.loading ? <ActivityIndicator color={GREEN} /> : <GraduationCap size={28} color={GREEN} />}
        <Text style={{ color: c.text, fontWeight: FontWeight.bold, textAlign: 'center' }} accessibilityRole={degreeList.error ? 'alert' : undefined}>
          {degreeList.loading ? 'Loading degrees…' : degreeList.error || 'No degrees are listed yet.'}
        </Text>
        {!!degreeList.error && (
          <TouchableOpacity onPress={degreeList.retry} style={[styles.ghostBtn, { borderColor: c.border }]} accessibilityRole="button">
            <Text style={{ color: c.text, fontWeight: FontWeight.bold }}>Try again</Text>
          </TouchableOpacity>
        )}
      </View>
    );
  }

  return (
    <Cat.Provider value={catalog}>
    <ScrollView style={{ flex: 1, backgroundColor: c.bg }} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <SampleDataNotice ur={ur} />

      <View style={card}>
        <View style={{ flexDirection: 'row', gap: Spacing.md, alignItems: 'flex-start' }}>
          <View style={styles.heroIcon}><GraduationCap size={26} color="#fff" strokeWidth={2.25} /></View>
          <View style={{ flex: 1, gap: 6 }}>
            <View style={styles.pill}><BookOpen size={12} color={GREEN} /><Text style={{ color: GREEN, fontSize: 11, fontWeight: FontWeight.bold }}>{DEGREES.length} degrees • {DEGREE_FIELDS.length} fields</Text></View>
            <Text style={{ color: c.text, fontSize: FontSize.xl, fontWeight: FontWeight.extrabold }}>{ur ? 'ڈگری سے کیریئر' : 'Degree to Career'}</Text>
            <Text style={{ color: c.muted, fontSize: FontSize.sm, lineHeight: 20 }}>{ur ? 'ڈگریوں کا موازنہ کریں، پھر ہر ڈگری کے شعبے میں ملازمتیں دیکھیں۔' : 'Compare degrees side by side, then see the jobs each degree’s field leads to.'}</Text>
          </View>
        </View>
        <View style={[styles.tabs, { backgroundColor: c.surface2 }]} accessibilityRole="tablist">
          {([['compare', 'Compare degrees', ArrowRightLeft], ['directory', `All ${DEGREES.length} degrees`, Grid]] as const).map(([id, label, Icon]) => {
            const on = viewMode === id;
            return (
              <TouchableOpacity key={id} onPress={() => setViewMode(id)} accessibilityRole="tab" accessibilityState={{ selected: on }} style={[styles.tabBtn, on && { backgroundColor: c.surface }]}>
                <Icon size={14} color={on ? GREEN : c.muted} />
                <Text style={{ color: on ? GREEN : c.muted, fontSize: FontSize.xs, fontWeight: FontWeight.bold, flexShrink: 1 }}>{label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      <TargetPanel profile={profile} targetDegrees={targetDegrees} onCompare={openInCompare} onNavigate={onNavigate} ur={ur} />

      {viewMode === 'compare'
        ? <CompareView picked={picked} setPicked={choose} ur={ur} />
        : <DirectoryView picked={picked} onToggle={toggle} onShowCompare={() => setViewMode('compare')} ur={ur} />}

      <View style={card}>
        <Text style={[styles.h3, { color: c.text }]}>Free certificates for any field</Text>
        {FREE_CERTS.map((cert) => (
          <TouchableOpacity key={cert.provider} onPress={() => { void Linking.openURL(cert.url); }} accessibilityRole="link">
            <Text style={{ color: c.muted, fontSize: FontSize.xs, lineHeight: 18 }}><Text style={{ color: GREEN, fontWeight: FontWeight.bold }}>{cert.provider}</Text> — {cert.title}</Text>
          </TouchableOpacity>
        ))}
        <Text style={[styles.h3, { color: c.text }]}>After a bachelor degree</Text>
        {GENERAL_POSTGRAD.map((p) => (
          <Text key={p.degree} style={{ color: c.muted, fontSize: FontSize.xs, lineHeight: 18 }}>
            <Text style={{ color: c.text, fontWeight: FontWeight.bold }}>{p.degree}</Text> — {p.note}. Test: {p.test}
          </Text>
        ))}
      </View>
    </ScrollView>
    </Cat.Provider>
  );
}

/** Target first; other degrees that fit the student beside it. */
function TargetPanel({ profile, targetDegrees, onCompare, onNavigate, ur }: {
  profile: Profile | null; targetDegrees: Degree[]; onCompare: (ids: string[]) => void; onNavigate?: (r: string) => void; ur: boolean;
}) {
  const { colors: c } = useTheme();
  const target = String(profile?.targetCareer || '').trim();
  const { degrees: DEGREES, careers: CAREERS_DATA } = useCat();
  const others = recommendDegrees(profile, DEGREES, { exclude: targetDegrees.map((d) => d.id), related: targetDegrees, limit: 4 });
  const hasQuiz = Boolean(profile?.topRiasecCluster);
  const hasMarks = Number(profile?.marks?.fscPct) > 0 || Number(profile?.marks?.matricPct) > 0;
  const small = { color: c.muted, fontSize: FontSize.xs, lineHeight: 18 };
  return (
    <>
      <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
        <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
          <View style={styles.iconBox}><Target size={20} color={GREEN} /></View>
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>{ur ? 'آپ کا ہدف' : 'Your target'}</Text>
            <Text style={{ color: c.text, fontSize: FontSize.lg, fontWeight: FontWeight.extrabold }} numberOfLines={2}>{target || 'No target career set yet'}</Text>
          </View>
        </View>
        {!target ? (
          <>
            <Text style={small}>Set a target career (for example &quot;Doctor&quot;, &quot;Software Engineer&quot; or &quot;Chartered Accountant&quot;) and this page will show the degrees that lead to it first.</Text>
            {onNavigate && (
              <TouchableOpacity onPress={() => onNavigate('settings')} style={styles.cta} accessibilityRole="button">
                <Text style={{ color: '#fff', fontWeight: FontWeight.bold, fontSize: FontSize.xs }}>Set my target career</Text>
              </TouchableOpacity>
            )}
          </>
        ) : targetDegrees.length === 0 ? (
          <Text style={small}>We could not link &quot;{target}&quot; to a degree in our list yet. Try a common job title in Settings. The degrees below still fit your interests and marks.</Text>
        ) : (
          <>
            <Text style={small}>Degrees that lead to this target, and the jobs in that field:</Text>
            {targetDegrees.map((d) => {
              const o = degreeOutcomes(d, CAREERS_DATA);
              return (
                <View key={d.id} style={[styles.box, { backgroundColor: 'rgba(16,185,129,0.08)', borderWidth: 1, borderColor: 'rgba(16,185,129,0.3)' }]}>
                  <Text style={{ color: c.text, fontWeight: FontWeight.bold }}>{ur ? d.nameUr : d.name}</Text>
                  <Text style={{ color: GREEN, fontSize: 11, fontWeight: FontWeight.bold }}>{d.field} · {d.duration} · {d.entryTests.join(', ')}</Text>
                  <Chips items={o.jobs.slice(0, 5)} />
                  <Text style={small}><Text style={{ fontWeight: FontWeight.bold, color: c.text }}>Salary: </Text>{o.salary}</Text>
                </View>
              );
            })}
            {targetDegrees.length > 1 && (
              <TouchableOpacity onPress={() => onCompare(targetDegrees.map((d) => d.id))} style={[styles.ghostBtn, { borderColor: c.border }]} accessibilityRole="button">
                <ArrowRightLeft size={14} color={GREEN} /><Text style={{ color: GREEN, fontWeight: FontWeight.bold, fontSize: FontSize.xs }}>Compare these degrees</Text>
              </TouchableOpacity>
            )}
          </>
        )}
      </View>

      <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]} accessibilityLabel="Other degrees that fit you">
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Sparkles size={16} color={GREEN} />
          <Text style={[styles.h3, { color: c.text }]}>{target ? 'Other degrees that fit you' : 'Degrees that fit you'}</Text>
        </View>
        <Text style={small}>Matched to your interests (RIASEC), marks and stream. Tap one to compare it.</Text>
        {others.map(({ degree: d, score, reasons }) => (
          <TouchableOpacity key={d.id} onPress={() => onCompare([...targetDegrees.map((t) => t.id).slice(0, 2), d.id])}
            style={[styles.box, { borderWidth: 1, borderColor: c.border }]} accessibilityRole="button">
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
              <Text style={{ color: c.text, fontWeight: FontWeight.bold, flex: 1 }}>{d.name}</Text>
              <View style={[styles.badge, { backgroundColor: 'rgba(16,185,129,0.12)' }]}><Text style={{ color: '#0d6349', fontSize: 11, fontWeight: FontWeight.bold }}>{score}% fit</Text></View>
            </View>
            <Text style={{ color: c.muted, fontSize: 11 }}>{d.field}</Text>
            {reasons.map((r) => (
              <View key={r} style={{ flexDirection: 'row', gap: 4, alignItems: 'flex-start' }}>
                <CheckCircle2 size={12} color={GREEN} style={{ marginTop: 2 }} />
                <Text style={{ color: c.muted, fontSize: 11, flex: 1 }}>{r}</Text>
              </View>
            ))}
          </TouchableOpacity>
        ))}
        {(!hasQuiz || !hasMarks) && (
          <Text style={{ color: '#a96c15', fontSize: 11 }}>{!hasQuiz ? 'Take the interest quiz' : 'Add your Matric / Inter marks in Settings'} for a closer match.</Text>
        )}
      </View>
    </>
  );
}

function Chips({ items }: { items: string[] }) {
  const { colors: c } = useTheme();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
      {items.map((j) => <View key={j} style={[styles.chip, { backgroundColor: c.surface, borderColor: c.border }]}><Text style={{ color: c.text, fontSize: 11 }}>{j}</Text></View>)}
    </View>
  );
}

function CompareView({ picked, setPicked, ur }: { picked: string[]; setPicked: (ids: string[]) => void; ur: boolean }) {
  const { colors: c } = useTheme();
  const { degrees: DEGREES, careers: CAREERS_DATA } = useCat();
  const byId = (id: string) => DEGREES.find((d) => d.id === id);
  const DEGREE_OPTIONS = DEGREES.map((d) => ({ value: d.id, label: d.name, hint: d.field }));
  const degrees = picked.map(byId).filter(Boolean) as Degree[];
  const setSlot = (i: number, id: string | null) => {
    const next = [...picked];
    if (id) next[i] = id; else next.splice(i, 1);
    setPicked([...new Set(next)]);
  };
  const COL = 190;

  // One card per field (or per degree when the degree has its own job list).
  const groups: { key: string; field: string; degrees: Degree[] }[] = [];
  for (const d of degrees) {
    const key = d.careerId || d.id;
    const g = groups.find((x) => x.key === key);
    if (g) g.degrees.push(d); else groups.push({ key, field: d.field, degrees: [d] });
  }

  return (
    <>
      <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
        {picked.map((id, i) => (
          <View key={`slot-${i}`} style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
            <View style={{ flex: 1 }}>
              <SelectField label={`Degree ${i + 1}`} value={id} onChange={(v) => setSlot(i, v)}
                options={DEGREE_OPTIONS.filter((o) => o.value === id || !picked.includes(o.value))} searchPlaceholder="Search degrees…" />
            </View>
            {picked.length > 2 && (
              <TouchableOpacity onPress={() => setSlot(i, null)} accessibilityLabel={`Remove degree ${i + 1}`} style={{ padding: 10 }}>
                <X size={18} color={c.muted} />
              </TouchableOpacity>
            )}
          </View>
        ))}
        {picked.length < MAX_COMPARE && (
          <TouchableOpacity onPress={() => setPicked([...picked, DEGREES.find((d) => !picked.includes(d.id))!.id])} style={[styles.ghostBtn, { borderColor: c.border }]} accessibilityRole="button">
            <Plus size={14} color={GREEN} /><Text style={{ color: GREEN, fontWeight: FontWeight.bold, fontSize: FontSize.xs }}>Add another degree</Text>
          </TouchableOpacity>
        )}

        <ScrollView horizontal showsHorizontalScrollIndicator>
          <View>
            <View style={{ flexDirection: 'row' }}>
              <Text style={[styles.label, { width: 110, paddingVertical: 6 }]}>Degree</Text>
              {degrees.map((d) => <Text key={d.id} style={{ width: COL, color: c.text, fontWeight: FontWeight.extrabold, paddingVertical: 6, paddingRight: 10 }}>{ur ? d.nameUr : d.name}</Text>)}
            </View>
            {COMPARE_ROWS.map((row) => (
              <View key={row.key} style={{ flexDirection: 'row', borderTopWidth: 1, borderTopColor: c.border }}>
                <Text style={{ width: 110, color: c.muted, fontSize: 11, fontWeight: FontWeight.bold, paddingVertical: 8, paddingRight: 6 }}>{row.label}</Text>
                {degrees.map((d) => <Text key={d.id} style={{ width: COL, color: c.text, fontSize: 12, lineHeight: 17, paddingVertical: 8, paddingRight: 10 }}>{row.get(d)}</Text>)}
              </View>
            ))}
          </View>
        </ScrollView>
      </View>

      <View style={{ gap: 4 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Briefcase size={18} color={GREEN} />
          <Text style={[styles.h2, { color: c.text }]}>{ur ? 'اس شعبے میں ملازمتیں' : 'Jobs in each field'}</Text>
        </View>
        <Text style={{ color: c.muted, fontSize: FontSize.xs }}>Suggested jobs for the field of each degree you are comparing.</Text>
      </View>
      {groups.map(({ key, field, degrees: ds }) => {
        const o = degreeOutcomes(ds[0], CAREERS_DATA);
        const [fg, bg] = demandColor(o.demandLevel);
        return (
          <View key={key} style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: c.text, fontWeight: FontWeight.bold }}>{field}</Text>
                <Text style={{ color: GREEN, fontSize: 11, fontWeight: FontWeight.bold }}>After: {ds.map((d) => d.name).join(' · ')}</Text>
              </View>
              <View style={[styles.badge, { backgroundColor: bg }]}><TrendingUp size={12} color={fg} /><Text style={{ color: fg, fontSize: 11, fontWeight: FontWeight.bold }}>{o.demandLevel}</Text></View>
            </View>
            <Chips items={o.jobs} />
            <View style={[styles.box, { backgroundColor: c.surface2 }]}>
              <View style={{ flexDirection: 'row', gap: 4 }}><DollarSign size={12} color={GREEN} style={{ marginTop: 2 }} /><Text style={{ color: c.text, fontSize: FontSize.xs, flex: 1 }}><Text style={{ fontWeight: FontWeight.bold }}>Salary (entry → mid → senior): </Text>{o.salary}</Text></View>
              {o.hiringSectors.length > 0 && <View style={{ flexDirection: 'row', gap: 4 }}><Building2 size={12} color={GREEN} style={{ marginTop: 2 }} /><Text style={{ color: c.text, fontSize: FontSize.xs, flex: 1 }}><Text style={{ fontWeight: FontWeight.bold }}>Who hires: </Text>{o.hiringSectors.join(' · ')}</Text></View>}
              {o.growth && <Text style={{ color: c.muted, fontSize: FontSize.xs }}>Outlook: {o.growth}</Text>}
              {o.postgraduate.length > 0 && <Text style={{ color: c.muted, fontSize: FontSize.xs }}>Further study: {o.postgraduate.map((p) => p.degree).join(' · ')}</Text>}
            </View>
          </View>
        );
      })}
    </>
  );
}

/** Every degree, filterable, each with a tick box to add it to the comparison. */
function DirectoryView({ picked, onToggle, onShowCompare, ur }: { picked: string[]; onToggle: (id: string) => void; onShowCompare: () => void; ur: boolean }) {
  const { degrees: DEGREES, careers: CAREERS_DATA, fields: DEGREE_FIELDS } = useCat();
  const { colors: c } = useTheme();
  const [search, setSearch] = useState('');
  const [field, setField] = useState('All');
  const [sort, setSort] = useState('field');
  const q = search.trim().toLowerCase();
  const rows = DEGREES.map((d) => ({ d, o: degreeOutcomes(d, CAREERS_DATA) })).filter(({ d, o }) => {
    if (field !== 'All' && d.field !== field) return false;
    if (!q) return true;
    return `${d.name} ${d.field} ${d.eligibility} ${d.entryTests.join(' ')} ${d.topUniversities.join(' ')} ${o.jobs.join(' ')}`.toLowerCase().includes(q) || d.nameUr.includes(search.trim());
  }).sort((a, b) => SORTS[sort](a.d, b.d));

  return (
    <>
      <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
        <View style={[styles.search, { backgroundColor: c.surface2, borderColor: c.border }]}>
          <Search size={16} color={c.muted} />
          <TextInput value={search} onChangeText={setSearch} placeholder="Search a degree, job, entry test or university..." placeholderTextColor={c.muted}
            accessibilityLabel="Search degrees" style={{ flex: 1, color: c.text, fontSize: FontSize.sm, paddingVertical: 10 }} />
        </View>
        <SelectField label="Field" value={field} onChange={setField} allLabel={`All fields (${DEGREES.length} degrees)`}
          options={DEGREE_FIELDS.map((f) => ({ value: f, label: f, hint: String(DEGREES.filter((d) => d.field === f).length) }))} />
        <SelectField label="Sort" value={sort} onChange={setSort}
          options={[{ value: 'field', label: 'By field' }, { value: 'name', label: 'A–Z' }, { value: 'difficulty', label: 'Hardest admission' }, { value: 'easiest', label: 'Easiest admission' }]} />
        <TouchableOpacity onPress={onShowCompare} style={styles.cta} accessibilityRole="button">
          <Text style={{ color: '#fff', fontWeight: FontWeight.bold, fontSize: FontSize.xs }}>Compare {picked.length} selected</Text>
        </TouchableOpacity>
        <Text style={{ color: c.muted, fontSize: 11 }}>Showing {rows.length} of {DEGREES.length} degrees. Tick up to {MAX_COMPARE} to compare them side by side.</Text>
      </View>

      {rows.length === 0 ? (
        <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border, alignItems: 'center' }]}>
          <GraduationCap size={32} color={c.muted} strokeWidth={1.8} />
          <Text style={{ color: c.text, fontWeight: FontWeight.bold }}>No matching degrees</Text>
          <TouchableOpacity onPress={() => { setSearch(''); setField('All'); }} style={styles.cta}><Text style={{ color: '#fff', fontWeight: FontWeight.bold, fontSize: FontSize.xs }}>Clear filters</Text></TouchableOpacity>
        </View>
      ) : rows.map(({ d, o }) => {
        const on = picked.includes(d.id);
        const full = !on && picked.length >= MAX_COMPARE;
        return (
          <TouchableOpacity key={d.id} onPress={() => onToggle(d.id)} disabled={full} activeOpacity={0.8}
            accessibilityRole="checkbox" accessibilityState={{ checked: on, disabled: full }} aria-checked={on} accessibilityLabel={`Compare ${d.name}`}
            style={[styles.card, { backgroundColor: on ? 'rgba(16,185,129,0.08)' : c.surface, borderColor: on ? GREEN : c.border, opacity: full ? 0.6 : 1 }]}>
            <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
              {on ? <CheckSquare size={20} color={GREEN} /> : <Square size={20} color={c.muted} />}
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ color: c.text, fontWeight: FontWeight.bold }}>{ur ? d.nameUr : d.name}</Text>
                <Text style={{ color: GREEN, fontSize: 11, fontWeight: FontWeight.bold }}>{d.field}</Text>
              </View>
              <Text style={{ color: c.muted, fontSize: 11 }}>{d.difficulty}/10</Text>
            </View>
            <Text style={{ color: c.muted, fontSize: FontSize.xs, lineHeight: 18 }}>
              {d.duration} · {d.entryTests.join(', ')}{'\n'}Fee/year: PKR {d.feePerYearPkr}{'\n'}Who can apply: {d.eligibility}
            </Text>
            <Text style={{ color: c.text, fontSize: FontSize.xs, lineHeight: 18 }}><Text style={{ fontWeight: FontWeight.bold }}>Jobs: </Text>{o.jobs.slice(0, 3).join(', ')}</Text>
          </TouchableOpacity>
        );
      })}
    </>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.lg, paddingBottom: 60, gap: Spacing.lg },
  card: { borderRadius: Radius['2xl'], borderWidth: 1, padding: Spacing.lg, gap: Spacing.md },
  h2: { fontSize: FontSize.lg, fontWeight: FontWeight.extrabold },
  h3: { fontSize: FontSize.sm, fontWeight: FontWeight.bold },
  heroIcon: { width: 52, height: 52, borderRadius: Radius['2xl'], backgroundColor: GREEN, alignItems: 'center', justifyContent: 'center' },
  iconBox: { width: 40, height: 40, borderRadius: Radius.xl, backgroundColor: 'rgba(16,185,129,0.1)', alignItems: 'center', justifyContent: 'center' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999, backgroundColor: 'rgba(16,185,129,0.1)' },
  tabs: { flexDirection: 'row', padding: 4, borderRadius: Radius.xl, gap: 4 },
  tabBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, paddingVertical: 8, paddingHorizontal: 6, borderRadius: Radius.lg },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: Radius.lg, paddingHorizontal: Spacing.md },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999, alignSelf: 'flex-start' },
  box: { borderRadius: Radius.xl, padding: Spacing.md, gap: 6 },
  label: { color: '#5d6a63', fontSize: 11, fontWeight: FontWeight.extrabold, textTransform: 'uppercase' },
  chip: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, borderWidth: 1 },
  cta: { backgroundColor: GREEN, paddingHorizontal: 14, paddingVertical: 10, borderRadius: Radius.lg, alignItems: 'center', alignSelf: 'flex-start' },
  ghostBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', borderWidth: 1, paddingHorizontal: 12, paddingVertical: 8, borderRadius: Radius.lg },
});
