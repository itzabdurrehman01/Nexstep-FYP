/**
 * FSc stream & entry-test career mapper — the mobile version of the website's tabs/FscMapperTab.jsx:
 * marks/city/budget/interests/stream form → POST /api/calculate-fsc, the IBCC A-Level equivalence box,
 * the matched careers and the Pakistan entry tests guide (GET /api/entry-tests).
 */
import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput } from 'react-native';
import { Award, BookOpen, Calculator, ArrowRight, ChevronDown, ChevronUp, FileText } from 'lucide-react-native';
import { useTheme } from '../../context/ThemeContext';
import { Colors, FontSize, FontWeight, Radius, Spacing } from '../../utils/theme';
import { Card } from '../../components/Card';
import { SelectField, SampleDataNotice } from '../../components/SelectField';
import { fetchProfile } from '../../api/careers';
import { normalizeStream, streamsForLevel } from '../../config/access';
import { apiClient } from '../../api/client';
import { SourceStamp, formatDay } from '../../components/SourceStamp';
import { passingPercentProblem } from '../../auth/accountRules';

const GRADE_OPTIONS = [
  { value: '90', label: 'A* (90% Marks)' },
  { value: '85', label: 'A (85% Marks)' },
  { value: '75', label: 'B (75% Marks)' },
  { value: '65', label: 'C (65% Marks)' },
  { value: '55', label: 'D (55% Marks)' },
];

const profileStream = (p: any) => normalizeStream(p?.education?.stream || p?.preferredStream || p?.stream || '');

export function FscMapperScreen({ onNavigate }: Props) {
  const { dark, colors: c } = useTheme();
  const [profile, setProfile] = useState<any>(null);
  const [fscPct, setFscPct] = useState('80');
  const [entryTestScore, setEntryTestScore] = useState('75');
  const [stream, setStream] = useState('');
  const [city, setCity] = useState('');
  const [budgetAnnualPkr, setBudgetAnnualPkr] = useState('');
  const [interests, setInterests] = useState('');
  const [calcResult, setCalcResult] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [marksError, setMarksError] = useState('');
  const [expandedTest, setExpandedTest] = useState<string | null>(null);
  const [tests, setTests] = useState<any[]>([]);
  const [aLevelGrades, setALevelGrades] = useState(['90', '90', '90']);
  const today = new Date().toISOString().slice(0, 10);

  useEffect(() => {
    apiClient.get('/api/entry-tests').then(({ data }) => setTests(Array.isArray(data?.data) ? data.data : [])).catch(() => setTests([]));
    fetchProfile().then((p) => {
      if (!p) return;
      setProfile(p);
      if (p.marks?.fscPct) setFscPct(String(p.marks.fscPct));
      if (p.marks?.entryTestScore) setEntryTestScore(String(p.marks.entryTestScore));
      setStream(profileStream(p));
      if (p.city) setCity(p.city);
      const budget = p.budgetAnnualPkr || p.budget?.annualPkr;
      if (budget) setBudgetAnnualPkr(String(budget));
      setInterests(Array.isArray(p.interests) ? p.interests.join(', ') : (p.interests || ''));
    }).catch(() => {});
  }, []);

  const streamChoices = streamsForLevel(profile?.education?.level);
  const streamOptions = [
    ...streamChoices.map((s) => ({ value: s, label: s })),
    ...(stream && !streamChoices.includes(stream) ? [{ value: stream, label: stream }] : []),
  ];

  const ibccPct = Math.round(aLevelGrades.reduce((sum, g) => sum + Number(g), 0) / aLevelGrades.length);
  const ibccMarks = Math.round((ibccPct / 100) * 1100);

  const handleCalculateMerit = async () => {
    const problem = passingPercentProblem(fscPct, 'FSc percentage', 'fscUniversity') || passingPercentProblem(entryTestScore, 'Entry test score', 'entryTest');
    setMarksError(problem || '');
    if (problem) return;
    setLoading(true);
    try {
      const { data } = await apiClient.post('/api/calculate-fsc', {
        fscPct: parseFloat(fscPct) || 0,
        entryTestScore: parseFloat(entryTestScore) || 0,
        stream,
        city,
        budgetAnnualPkr,
        interests,
        topRiasecCluster: profile?.topRiasecCluster || profile?.riasecCode || '',
      });
      setCalcResult({
        ...data,
        aggregateScore: Number(data?.aggregateScore) || 0,
        matches: Array.isArray(data?.matches) ? data.matches.map((career: any) => ({
          ...career,
          topUniversities: Array.isArray(career?.topUniversities) ? career.topUniversities : [],
          entryTests: Array.isArray(career?.entryTests) ? career.entryTests : [],
        })) : [],
      });
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const input = [styles.input, { borderColor: c.border, backgroundColor: c.surface, color: c.text }];

  return (
    <ScrollView style={[styles.container, { backgroundColor: c.bg }]} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <SampleDataNotice />

      {/* Merit calculator card */}
      <Card dark={dark} elevated style={styles.card}>
        <View style={styles.row}>
          <Award size={20} color="#0f7a58" />
          <Text style={[styles.h1, { color: c.text }]}>FSc Stream & Entry Test Career Path Mapper</Text>
        </View>
        <Text style={{ color: c.muted, fontSize: FontSize.xs }}>Enter FSc Percentage & Entry Test Scores</Text>

        <Field c={c} label="FSc / Inter Percentage %">
          <TextInput value={fscPct} onChangeText={setFscPct} keyboardType="numeric" style={[input, { fontWeight: FontWeight.bold }]} />
        </Field>
        <Field c={c} label="Preferred city">
          <TextInput value={city} onChangeText={setCity} placeholder="e.g. Islamabad" placeholderTextColor={c.muted} style={input} />
        </Field>
        <Field c={c} label="Annual budget (PKR)">
          <TextInput value={budgetAnnualPkr} onChangeText={setBudgetAnnualPkr} keyboardType="numeric" placeholder="e.g. 250000" placeholderTextColor={c.muted} style={input} />
        </Field>
        <Field c={c} label="Interests or skills">
          <TextInput value={interests} onChangeText={setInterests} placeholder="e.g. coding, maths" placeholderTextColor={c.muted} style={input} />
        </Field>
        <Field c={c} label="Entry Test Score % (or Marks)">
          <TextInput value={entryTestScore} onChangeText={setEntryTestScore} keyboardType="numeric" style={[input, { fontWeight: FontWeight.bold }]} />
        </Field>
        <SelectField label="Preferred / Current Stream" value={stream} onChange={(v) => setStream(normalizeStream(v) || v)} options={streamOptions} placeholder="Select stream" />

        <TouchableOpacity onPress={handleCalculateMerit} disabled={loading} style={[styles.primaryBtn, loading && { opacity: 0.7 }]} accessibilityRole="button">
          <Calculator size={16} color="#fff" />
          <Text style={styles.primaryBtnText}>{loading ? 'Calculating Merit Score...' : 'Match Eligible Careers & Merit Cutoffs'}</Text>
        </TouchableOpacity>
        {!!marksError && <Text style={{ color: Colors.danger, fontSize: FontSize.xs, marginTop: Spacing.xs }}>{marksError}</Text>}
      </Card>

      {/* IBCC Cambridge A-Level equivalence */}
      <Card dark={dark} elevated style={styles.card}>
        <View style={styles.row}>
          <FileText size={20} color="#2f5a51" />
          <Text style={[styles.h2, { color: c.text, flex: 1 }]}>Cambridge O/A-Level IBCC Equivalence Calculator</Text>
        </View>
        <Text style={styles.ibccBadge}>Official IBCC Formula</Text>
        <Text style={{ color: c.muted, fontSize: FontSize.xs, lineHeight: 17 }}>
          Convert A-Level letter grades (A*, A, B, C, D) into certified IBCC percentage and 1100-mark aggregate for Pakistani medical and engineering admission.
        </Text>
        {['Subject 1', 'Subject 2', 'Subject 3'].map((sub, idx) => (
          <View key={sub} style={[styles.subBox, { borderColor: c.border, backgroundColor: c.surface2 }]}>
            <SelectField label={`${sub} Grade`} value={aLevelGrades[idx]} options={GRADE_OPTIONS}
              onChange={(v) => setALevelGrades((prev) => prev.map((g, i) => (i === idx ? v : g)))} />
          </View>
        ))}
        <View style={styles.ibccResult}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: '#12201a', fontWeight: FontWeight.bold, fontSize: FontSize.xs }}>Estimated IBCC Equivalent Marks:</Text>
            <Text style={{ color: '#475569', fontSize: FontSize.xs }}>
              {ibccPct >= 60 ? 'Meets eligibility for PMDC Medical & PEC Engineering entry tests.' : 'Below the 60% needed for PMDC Medical & PEC Engineering entry tests.'}
            </Text>
          </View>
          <Text style={{ color: '#0d6349', fontWeight: FontWeight.extrabold, fontSize: FontSize.lg }}>{ibccMarks} / 1100 ({ibccPct}%)</Text>
        </View>
      </Card>

      {/* Calculator output */}
      {calcResult && (
        <Card dark={dark} elevated style={styles.card}>
          <View style={[styles.row, { justifyContent: 'space-between', alignItems: 'flex-start' }]}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.h2, { color: c.text }]}>Matched Career Pathways</Text>
              <Text style={{ color: c.muted, fontSize: FontSize.xs }}>Based on Pakistan standard 50% FSc + 50% Entry Test aggregate formula</Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={{ color: c.muted, fontSize: FontSize.xs }}>Your Aggregate</Text>
              <Text style={{ color: '#0d6349', fontWeight: FontWeight.extrabold, fontSize: FontSize.xl }}>{calcResult.aggregateScore}%</Text>
            </View>
          </View>

          {calcResult.matches.map((car: any) => {
            const tone = car.fitCategory === 'Strong Match' ? { bg: '#d1fae5', fg: '#0e4f3c' }
              : car.fitCategory === 'Possible Match' ? { bg: '#f8e9c9', fg: '#855413' } : { bg: '#ffe4e6', fg: '#9f1239' };
            return (
              <View key={car.id} style={[styles.matchCard, { borderColor: c.border, backgroundColor: c.surface2 }]}>
                <View style={[styles.row, { justifyContent: 'space-between' }]}>
                  <Text style={{ color: c.text, fontWeight: FontWeight.bold, fontSize: FontSize.sm, flex: 1 }}>{car.title}</Text>
                  <Text style={[styles.fitPill, { backgroundColor: tone.bg, color: tone.fg }]}>{car.fitCategory}</Text>
                </View>
                <Text numberOfLines={2} style={{ color: c.muted, fontSize: FontSize.xs }}>{car.description}</Text>
                <View style={{ gap: 2 }}>
                  <Detail c={c} k="Suggested campuses:" v={car.topUniversities.length ? car.topUniversities.map((u: any) => (typeof u === 'string' ? u : `${u.name} (${u.city})`)).join(', ') : 'Review university options'} />
                  <Detail c={c} k="Entry Tests:" v={car.entryTests.join(', ')} />
                  <Detail c={c} k="Past cutoff:" v={car.historicalCutoff || 'See the verified year on each university.'} />
                  <Detail c={c} k="Scholarships:" v={(car.scholarships || []).join(', ') || 'HEC, PEEF, and provincial schemes'} />
                  <Detail c={c} k="Monthly Salary PKR:" v={String(car.avgSalaryPkr ?? '')} />
                </View>
                {Array.isArray(car.why) && car.why.slice(0, 3).map((reason: string, i: number) => (
                  <Text key={i} style={{ color: c.muted, fontSize: 11, lineHeight: 18 }}>• {reason}</Text>
                ))}
                <TouchableOpacity onPress={() => onNavigate?.('universities')} style={[styles.primaryBtn, { paddingVertical: 8 }]} accessibilityRole="button">
                  <Text style={styles.primaryBtnText}>View University Merit Cutoffs</Text>
                  <ArrowRight size={14} color="#fff" />
                </TouchableOpacity>
              </View>
            );
          })}
        </Card>
      )}

      {/* Entry test guide */}
      <Card dark={dark} elevated style={styles.card}>
        <View style={[styles.row, { paddingBottom: Spacing.sm, borderBottomWidth: 1, borderBottomColor: c.border }]}>
          <BookOpen size={20} color="#0f7a58" />
          <Text style={[styles.h2, { color: c.text, flex: 1 }]}>Pakistan Entry Tests Guide (MDCAT, ECAT, NTS-NAT, NUMS, GAT)</Text>
        </View>
        {tests.length === 0 && (
          <View style={{ alignItems: 'center', padding: Spacing.lg, gap: 4 }}>
            <Text style={{ color: c.text, fontWeight: FontWeight.bold }}>No entry tests yet</Text>
            <Text style={{ color: c.muted, fontSize: FontSize.xs, textAlign: 'center' }}>Entry test details (MDCAT, ECAT, NET, etc.) will appear here once they are added.</Text>
          </View>
        )}
        {tests.map((test) => {
          const isExpanded = expandedTest === test.id;
          return (
            <View key={test.id} style={[styles.testBox, { borderColor: c.border, backgroundColor: c.surface2 }]}>
              <TouchableOpacity onPress={() => setExpandedTest(isExpanded ? null : test.id)} style={[styles.row, { padding: Spacing.md }]} accessibilityRole="button" accessibilityState={{ expanded: isExpanded }}>
                <View style={{ flex: 1, gap: 2 }}>
                  <View style={[styles.row, { flexWrap: 'wrap' }]}>
                    <Text style={{ color: c.text, fontWeight: FontWeight.extrabold, fontSize: FontSize.sm }}>{test.name}</Text>
                    <Text style={styles.conducted}>{test.conductedBy}</Text>
                  </View>
                  <Text style={{ color: c.muted, fontSize: FontSize.xs }}>{test.fullName}</Text>
                  {(test.registrationDeadline || test.testDate) ? (
                    <Text style={{ color: c.text, fontSize: FontSize.xs, fontWeight: FontWeight.semibold, marginTop: 2 }}>
                      {test.registrationDeadline ? (test.registrationDeadline < today ? `Registration closed ${formatDay(test.registrationDeadline)}` : `Register by ${formatDay(test.registrationDeadline)}`) : ''}
                      {test.registrationDeadline && test.testDate ? ' · ' : ''}
                      {test.testDate ? `Test ${test.testDate < today ? 'was on' : 'on'} ${formatDay(test.testDate)}` : ''}
                    </Text>
                  ) : null}
                </View>
                {isExpanded ? <ChevronUp size={20} color={c.muted} /> : <ChevronDown size={20} color={c.muted} />}
              </TouchableOpacity>
              {isExpanded && (
                <View style={{ padding: Spacing.md, paddingTop: Spacing.sm, gap: Spacing.sm, backgroundColor: c.surface, borderTopWidth: 1, borderTopColor: c.border }}>
                  <Block c={c} k="Merit Cutoff & Eligibility:" v={test.cutoffRangePct} />
                  <Block c={c} k="Syllabus and paper pattern:" v={test.testPattern} />
                  <Block c={c} k="Registration Season:" v={test.registrationMonth} green />
                  {test.latestNotice ? <Block c={c} k="Latest official notice:" v={test.latestNotice} /> : null}
                  <View>
                    <Text style={{ color: c.text, fontWeight: FontWeight.bold, fontSize: FontSize.xs }}>Preparation Tips:</Text>
                    {(test.preparationTips || []).map((tip: string, idx: number) => (
                      <Text key={idx} style={{ color: c.muted, fontSize: FontSize.xs, marginTop: 3 }}>• {tip}</Text>
                    ))}
                  </View>
                  <SourceStamp sourceUrl={test.sourceUrl || test.officialUrl} retrievedAt={test.retrievedAt} verificationStatus={test.verificationStatus} freshnessStatus={test.freshnessStatus} color={c.muted} />
                </View>
              )}
            </View>
          );
        })}
      </Card>
    </ScrollView>
  );
}

function Field({ c, label, children }: { c: any; label: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: 4 }}>
      <Text style={[styles.label, { color: c.text }]}>{label}</Text>
      {children}
    </View>
  );
}

function Detail({ c, k, v }: { c: any; k: string; v: string }) {
  return <Text style={{ color: c.text, fontSize: FontSize.xs }}><Text style={{ fontWeight: FontWeight.bold }}>{k}</Text> {v}</Text>;
}

function Block({ c, k, v, green }: { c: any; k: string; v: string; green?: boolean }) {
  return (
    <View>
      <Text style={{ color: c.text, fontWeight: FontWeight.bold, fontSize: FontSize.xs }}>{k}</Text>
      <Text style={{ color: green ? '#0d6349' : c.muted, fontWeight: green ? FontWeight.semibold : FontWeight.normal, fontSize: FontSize.xs, marginTop: 2 }}>{v}</Text>
    </View>
  );
}

interface Props {
  onNavigate?: (route: string) => void;
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: Spacing.lg, paddingBottom: 60, gap: Spacing.lg },
  card: { padding: Spacing.lg, borderRadius: Radius['2xl'], gap: Spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  h1: { flex: 1, fontSize: FontSize.xl, fontWeight: FontWeight.bold },
  h2: { fontSize: FontSize.base, fontWeight: FontWeight.bold },
  label: { fontSize: FontSize.xs, fontWeight: FontWeight.bold },
  input: { borderWidth: 1, borderRadius: Radius.lg, paddingHorizontal: Spacing.md, paddingVertical: 8, fontSize: FontSize.sm },
  primaryBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: '#0f7a58', borderRadius: Radius.xl, paddingVertical: 11, paddingHorizontal: Spacing.lg },
  primaryBtnText: { color: '#fff', fontWeight: FontWeight.bold, fontSize: FontSize.xs },
  ibccBadge: { alignSelf: 'flex-start', backgroundColor: '#eef3f2', color: '#264940', borderColor: '#bfdbfe', borderWidth: 1, fontSize: FontSize.xs, fontWeight: FontWeight.bold, paddingHorizontal: 10, paddingVertical: 3, borderRadius: Radius.md },
  subBox: { padding: Spacing.sm, borderRadius: Radius.xl, borderWidth: 1 },
  ibccResult: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, padding: Spacing.md, borderRadius: Radius.xl, backgroundColor: '#ecfdf5', borderWidth: 1, borderColor: '#a7f3d0' },
  matchCard: { padding: Spacing.lg, borderRadius: Radius['2xl'], borderWidth: 1, gap: Spacing.sm },
  fitPill: { paddingHorizontal: 10, paddingVertical: 2, borderRadius: Radius.sm, fontSize: 11, fontWeight: FontWeight.bold, overflow: 'hidden' },
  testBox: { borderWidth: 1, borderRadius: Radius.xl, overflow: 'hidden' },
  conducted: { fontSize: 11, paddingHorizontal: 8, paddingVertical: 2, borderRadius: Radius.sm, backgroundColor: '#d1fae5', color: '#0e4f3c', fontWeight: FontWeight.bold, overflow: 'hidden' },
});
