/**
 * Transnational pathways — the mobile version of the website's tabs/TransnationalTab.jsx:
 * hero, the IBCC formula note, the local A-Level + O-Level equivalency calculator and the pathway cards.
 */
import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TextInput, TouchableOpacity } from 'react-native';
import { Globe, Calculator, CheckCircle2, Award, Info, GraduationCap, FileCheck2 } from 'lucide-react-native';
import { useTheme } from '../../context/ThemeContext';
import { Colors, FontSize, FontWeight, Radius, Spacing, Fonts } from '../../utils/theme';
import { passingPercentProblem } from '../../auth/accountRules';
import { Card } from '../../components/Card';
import { SelectField, SampleDataNotice } from '../../components/SelectField';
import { apiClient } from '../../api/client';

type TransnationalPathway = { id: string; qualification: string; officialUrl?: string; hecEquivalencyFormula: string; keyRequirements: string[]; pakistanUniOptions: string[]; foreignUniOptions?: string[]; scholarshipOpportunities?: string };

const GRADE_VALUES: Record<string, number> = { 'A*': 90, A: 85, B: 75, C: 65, D: 55, E: 45 };
const GRADE_OPTIONS = Object.entries(GRADE_VALUES).map(([g, v]) => ({ value: g, label: `${g} (${v}% IBCC)` }));

export function TransnationalScreen() {
  const { dark, colors: c } = useTheme();
  // Pathways come from the API (GET /api/transnational), the same list the website shows.
  const [pathways, setPathways] = useState<TransnationalPathway[] | null>(null);
  useEffect(() => {
    let alive = true;
    apiClient.get('/api/transnational')
      .then(({ data }) => { if (alive) setPathways(Array.isArray(data?.data) ? data.data : []); })
      .catch(() => { if (alive) setPathways([]); });
    return () => { alive = false; };
  }, []);
  const TRANSNATIONAL_PATHWAYS = pathways ?? [];
  const [aGrades, setAGrades] = useState<Record<string, string>>({ sub1: 'A*', sub2: 'A', sub3: 'B' });
  const [oPct, setOPct] = useState('85');
  const [convertedScore, setConvertedScore] = useState<string | null>(null);
  const [oError, setOError] = useState('');

  const handleCalculateIbcc = () => {
    const problem = passingPercentProblem(oPct, 'O-Level equivalent', 'olevel');
    setOError(problem || '');
    if (problem) { setConvertedScore(null); return; }
    const s1 = GRADE_VALUES[aGrades.sub1] || 75;
    const s2 = GRADE_VALUES[aGrades.sub2] || 75;
    const s3 = GRADE_VALUES[aGrades.sub3] || 75;
    const avgA = (s1 + s2 + s3) / 3;
    const finalPct = (avgA * 0.6) + ((parseFloat(oPct) || 0) * 0.4);
    setConvertedScore(finalPct.toFixed(1));
  };

  const caps = { fontSize: 11, fontWeight: FontWeight.extrabold, letterSpacing: 0.6, textTransform: 'uppercase' as const };

  return (
    <ScrollView style={[styles.container, { backgroundColor: c.bg }]} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <SampleDataNotice />

      {/* Hero */}
      <Card dark={dark} elevated style={styles.card}>
        <View style={{ flexDirection: 'row', gap: Spacing.md, alignItems: 'flex-start' }}>
          <View style={styles.heroIcon}><Globe size={28} color="#fff" strokeWidth={2.25} /></View>
          <View style={{ flex: 1, gap: 6 }}>
            <View style={styles.heroPill}>
              <FileCheck2 size={13} color="#2f5a51" />
              <Text style={{ color: '#2f5a51', fontSize: 11, fontWeight: FontWeight.bold }}>IBCC Equivalency • HEC Recognized</Text>
            </View>
            <Text style={[styles.h1, { color: c.text }]}>Transnational Pathways (O/A-Levels & Foreign Degrees)</Text>
            <Text style={{ color: c.muted, fontSize: FontSize.sm, lineHeight: 20 }}>
              HEC IBCC Equivalency Formula, Cambridge/Edexcel conversion, and foreign/dual-qualification degree paths.
            </Text>
          </View>
        </View>
      </Card>

      {/* Formula note */}
      <View style={styles.alert}>
        <Info size={20} color="#264940" />
        <View style={{ flex: 1 }}>
          <Text style={{ color: '#1e3a8a', fontWeight: FontWeight.bold, fontSize: FontSize.sm }}>Official IBCC Equivalency Formula</Text>
          <Text style={{ color: '#334155', fontSize: FontSize.sm, marginTop: 2, lineHeight: 20 }}>
            Final Aggregate = <Text style={{ fontWeight: FontWeight.bold }}>60% A-Level Principal Subjects</Text> + <Text style={{ fontWeight: FontWeight.bold }}>40% O-Level Equivalent Percentage</Text>. Verified against IBCC (Islamabad) notification scale.
          </Text>
        </View>
      </View>

      {/* Calculator */}
      <Card dark={dark} elevated style={styles.card}>
        <View style={{ gap: 4, paddingBottom: Spacing.md, borderBottomWidth: 1, borderBottomColor: c.border }}>
          <View style={styles.row}>
            <Calculator size={20} color="#0f7a58" />
            <Text style={[styles.h2, { color: c.text, flex: 1 }]}>IBCC Equivalency Formula Calculator</Text>
          </View>
          <Text style={{ color: c.muted, fontSize: FontSize.sm, lineHeight: 20 }}>
            Select your 3 Principal A-Level grades and estimated O-Level percentage to calculate your official IBCC equivalent score out of 1100 marks.
          </Text>
          <View style={[styles.badge, { marginTop: 4 }]}>
            <Award size={13} color="#264940" />
            <Text style={{ color: '#264940', fontSize: FontSize.xs, fontWeight: FontWeight.bold }}>IBCC Scale</Text>
          </View>
        </View>

        {['sub1', 'sub2', 'sub3'].map((key, i) => (
          <SelectField key={key} label={`SUBJECT ${i + 1} GRADE`} value={aGrades[key]} options={GRADE_OPTIONS}
            onChange={(v) => setAGrades((prev) => ({ ...prev, [key]: v }))} />
        ))}
        <View style={{ gap: 4 }}>
          <Text style={{ color: c.muted, fontSize: FontSize.xs, fontWeight: FontWeight.semibold }}>O-LEVEL EQUIVALENT %</Text>
          <TextInput value={oPct} onChangeText={setOPct} keyboardType="numeric" accessibilityLabel="Estimated O-Level equivalent percentage for IBCC equivalency"
            style={[styles.input, { borderColor: c.border, backgroundColor: c.surface, color: c.text }]} />
        </View>

        <TouchableOpacity onPress={handleCalculateIbcc} style={styles.primaryBtn} accessibilityRole="button" accessibilityLabel="Calculate IBCC FSc equivalent aggregate score">
          <Calculator size={16} color="#fff" />
          <Text style={{ color: '#fff', fontWeight: FontWeight.bold, fontSize: FontSize.sm }}>Calculate IBCC Score</Text>
        </TouchableOpacity>
        {!!oError && <Text style={{ color: Colors.danger, fontSize: FontSize.xs }}>{oError}</Text>}
        <Text style={{ color: c.muted, fontSize: FontSize.xs }}>Calculation is local, no network call required.</Text>

        {convertedScore && (
          <View style={styles.result}>
            <View style={{ gap: 2 }}>
              <Text style={[caps, { color: '#0f7a58' }]}>Estimated IBCC Equivalent</Text>
              <Text style={{ color: c.muted, fontSize: FontSize.sm, fontWeight: FontWeight.semibold }}>
                FSc Equivalent Aggregate Score • {Number(convertedScore) >= 60 ? 'Meets PMDC & PEC eligibility thresholds' : 'Below the 60% PMDC & PEC eligibility threshold'}
              </Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={{ color: '#0d6349', fontSize: 30, fontWeight: FontWeight.extrabold }}>{convertedScore}%</Text>
              <Text style={{ color: c.text, fontSize: FontSize.sm, fontWeight: FontWeight.bold }}>approx. {Math.round(Number(convertedScore) * 11)} / 1100</Text>
            </View>
          </View>
        )}
      </Card>

      {/* Pathways */}
      {pathways === null && <Text style={{ color: c.muted, fontSize: FontSize.sm, textAlign: 'center' }}>Loading pathways…</Text>}
      {pathways !== null && TRANSNATIONAL_PATHWAYS.length === 0 && (
        <View style={{ alignItems: 'center', padding: Spacing.lg, gap: 4 }}>
          <Text style={{ color: c.text, fontWeight: FontWeight.bold }}>No pathways yet</Text>
          <Text style={{ color: c.muted, fontSize: FontSize.xs, textAlign: 'center' }}>O/A-Level and international pathways will appear here once they are added.</Text>
        </View>
      )}
      {TRANSNATIONAL_PATHWAYS.map((path) => (
        <Card key={path.id} dark={dark} elevated style={styles.card}>
          <View style={[styles.row, { paddingBottom: Spacing.sm, borderBottomWidth: 1, borderBottomColor: c.border }]}>
            <View style={styles.pathIcon}><GraduationCap size={22} color="#264940" /></View>
            <Text style={[styles.h2, { color: c.text, flex: 1 }]}>{path.qualification}</Text>
          </View>

          <View style={styles.ruleBox}>
            <View style={[styles.row, { gap: 6, marginBottom: 6 }]}>
              <FileCheck2 size={13} color="#2f5a51" />
              <Text style={[caps, { color: '#2f5a51' }]}>IBCC Conversion Rule</Text>
            </View>
            <Text style={{ color: c.text, fontWeight: FontWeight.semibold, fontSize: FontSize.sm, lineHeight: 20 }}>{path.hecEquivalencyFormula}</Text>
          </View>

          <View style={{ gap: 4 }}>
            <View style={[styles.row, { gap: 6 }]}>
              <CheckCircle2 size={13} color="#179068" />
              <Text style={[caps, { color: c.muted }]}>Mandatory Requirements</Text>
            </View>
            {path.keyRequirements.map((r, i) => <Text key={i} style={{ color: c.muted, fontSize: FontSize.sm, lineHeight: 20 }}>• {r}</Text>)}
          </View>

          <View style={{ gap: 4 }}>
            <View style={[styles.row, { gap: 6 }]}>
              <Globe size={13} color="#0ea5e9" />
              <Text style={[caps, { color: c.muted, flex: 1 }]}>Top Pakistani Universities Accepting This Pathway</Text>
            </View>
            {path.pakistanUniOptions.map((u, i) => <Text key={i} style={{ color: c.muted, fontSize: FontSize.sm, lineHeight: 20 }}>• {u}</Text>)}
          </View>
        </Card>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: Spacing.lg, paddingBottom: 60, gap: Spacing.lg },
  card: { padding: Spacing.lg, borderRadius: Radius['2xl'], gap: Spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  h1: { fontFamily: Fonts.display, fontSize: FontSize['2xl'], fontWeight: FontWeight.extrabold },
  h2: { fontSize: FontSize.lg, fontWeight: FontWeight.extrabold },
  heroIcon: { width: 56, height: 56, borderRadius: Radius['2xl'], backgroundColor: '#38bdf8', alignItems: 'center', justifyContent: 'center' },
  heroPill: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: 'rgba(59,130,246,0.1)', borderWidth: 1, borderColor: 'rgba(59,130,246,0.2)' },
  alert: { flexDirection: 'row', gap: Spacing.sm, padding: Spacing.md, borderRadius: Radius.xl, backgroundColor: '#eef3f2', borderWidth: 1, borderColor: '#bfdbfe' },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999, backgroundColor: '#eef3f2' },
  input: { borderWidth: 1, borderRadius: Radius.lg, paddingHorizontal: Spacing.md, paddingVertical: 9, fontSize: FontSize.sm },
  primaryBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: '#0f7a58', borderRadius: Radius.xl, paddingVertical: 12 },
  result: { gap: Spacing.sm, padding: Spacing.lg, borderRadius: Radius['2xl'], backgroundColor: 'rgba(16,185,129,0.1)', borderWidth: 1, borderColor: 'rgba(16,185,129,0.2)' },
  pathIcon: { width: 44, height: 44, borderRadius: Radius.lg, backgroundColor: 'rgba(59,130,246,0.2)', alignItems: 'center', justifyContent: 'center' },
  ruleBox: { padding: Spacing.md, borderRadius: Radius.xl, backgroundColor: 'rgba(59,130,246,0.05)', borderWidth: 1, borderColor: 'rgba(59,130,246,0.15)' },
});
