import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, ActivityIndicator } from 'react-native';
import { AlertTriangle, ArrowRight, Wrench } from 'lucide-react-native';
import { SelectField } from '../../components/SelectField';
import { useTheme } from '../../context/ThemeContext';
import { Colors, FontSize, FontWeight, Radius, Spacing, Fonts } from '../../utils/theme';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { apiClient } from '../../api/client';
import { fetchProfile } from '../../api/careers';
import { scoresProblem } from '../../auth/accountRules';

const GREEN = '#0f7a58';

interface Props {
  onNavigate?: (route: string) => void;
}

/** Same boards as the website; thresholds come from the server. */
const BOARDS = [
  { id: 'FBISE', label: 'FBISE Islamabad (1100 Marks)' }, { id: 'BISE Lahore', label: 'BISE Lahore (1100 Marks)' },
  { id: 'BISE Gujranwala', label: 'BISE Gujranwala (1100 Marks)' }, { id: 'BISE Rawalpindi', label: 'BISE Rawalpindi (1100 Marks)' },
  { id: 'BISE Faisalabad', label: 'BISE Faisalabad (1100 Marks)' }, { id: 'BISE Multan', label: 'BISE Multan (1100 Marks)' },
  { id: 'BISE Sahiwal', label: 'BISE Sahiwal (1100 Marks)' }, { id: 'BSEK Karachi', label: 'BSEK Karachi (Sindh 850 Marks Normalizer)' },
  { id: 'BISE Peshawar', label: 'BISE Peshawar (KPK 1100 Marks)' }, { id: 'BISE Quetta', label: 'BISE Quetta (Balochistan 1100 Marks)' },
];
/** The same three group cards as the website's Grade 8 tab. */
const GROUPS = [
  { id: 'science_bio', tag: 'Bio', title: 'Science (Biology Group)', desc: 'Mandatory for students aiming for MBBS, BDS, Nursing, Biotechnology, and Pharmacy.', subjects: 'Physics, Chemistry, Biology, Math', target: 'FSc Pre-Medical' },
  { id: 'science_cs', tag: 'CS', title: 'Science (Computer Group)', desc: 'Ideal for future Software Engineers, AI Specialists, Electrical/Mechanical Engineers, and Data Scientists.', subjects: 'Physics, Chemistry, Computer Science, Math', target: 'ICS / Pre-Engineering' },
  { id: 'arts', tag: 'FA', title: 'Commerce / Humanities', desc: 'Best for Law (LLB), Business, Graphic Design, Media Studies, Chartered Accountancy, and Public Administration.', subjects: 'General Math, Civics, Economics, Computer Arts', target: 'ICOM / FA / TEVTA Trade' },
];
/** Same as the website: pick the group card from the saved stream. */
function groupFromStream(stream: string) {
  const s = String(stream || '').toLowerCase();
  if (s.includes('bio') || s.includes('medical')) return 'science_bio';
  if (s.includes('computer') || s.includes('ics') || s.includes('engineer')) return 'science_cs';
  if (['art', 'human', 'icom', 'commerce', 'fa', 'technical'].some((w) => s.includes(w))) return 'arts';
  return '';
}
const BOARD_BY_PROVINCE: Record<string, string> = { Punjab: 'BISE Lahore', Sindh: 'BSEK Karachi', KPK: 'BISE Peshawar', 'Khyber Pakhtunkhwa': 'BISE Peshawar', Balochistan: 'BISE Quetta', Islamabad: 'FBISE', 'AJK/GB': 'FBISE' };
const MATRIC_SUBJECTS: [string, string][] = [
  ['mathematics', 'Mathematics Marks %'], ['biology', 'Science / Bio Marks %'], ['english', 'English Marks %'],
  ['physics', 'Physics %'], ['chemistry', 'Chemistry %'], ['computer', 'Computer %'], ['urdu', 'Urdu %'],
];

export function Grade8MatricScreen({ onNavigate }: Props) {
  const { dark, colors: c } = useTheme();
  const [activeSubTab, setActiveSubTab] = useState<'grade8' | 'matric'>('matric')
  const [selectedGroup, setSelectedGroup] = useState('science_cs');;

  // Grade 8 evaluator state
  const [g8Math, setG8Math] = useState('75');
  const [g8Science, setG8Science] = useState('78');
  const [g8English, setG8English] = useState('70');
  const [g8Computer, setG8Computer] = useState('82');
  const [g8Result, setG8Result] = useState<any>(null);
  const [g8Loading, setG8Loading] = useState(false);

  // Matric BISE state
  const [totalPct, setTotalPct] = useState('');
  const [subjectMarks, setSubjectMarks] = useState<Record<string, string>>({});
  const [biseBoard, setBiseBoard] = useState('FBISE');
  const [riasec, setRiasec] = useState('');
  const [matricResult, setMatricResult] = useState<any>(null);
  const [matricLoading, setMatricLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchProfile().then((p) => {
      setRiasec(String(p?.topRiasecCluster || '').match(/[RIASEC]/i)?.[0] || '');
      if (p?.marks?.matricPct) setTotalPct(String(p.marks.matricPct));
      const g = groupFromStream(p?.education?.stream || p?.preferredStream || '');
      if (g) setSelectedGroup(g);
      const board = BOARD_BY_PROVINCE[String(p?.province || '')];
      if (board) setBiseBoard(board);
    }).catch(() => {});
  }, []);

  const handleEvaluateGrade8 = async () => {
    const problem = scoresProblem([[g8Math, 'Mathematics'], [g8Science, 'General Science'], [g8English, 'English'], [g8Computer, 'Computer / Arts']], 'grade8');
    if (problem) { setError(problem); return; }
    setG8Loading(true);
    try {
      setError('');
      const { data } = await apiClient.post('/api/analyze-grade8', {
        mathMarks: g8Math,
        scienceMarks: g8Science,
        englishMarks: g8English,
        computerMarks: g8Computer,
        riasec,
      });
      setG8Result(data);
    } catch {
      // No made-up results: the rules live on the server.
      setG8Result(null);
      setError('Could not analyse your marks right now. Check your connection and try again.');
    } finally {
      setG8Loading(false);
    }
  };

  const handleAnalyzeMatric = async () => {
    const problem = scoresProblem([[totalPct, 'Total Matric percentage']], 'matric')
      || scoresProblem(MATRIC_SUBJECTS.map(([key, label]) => [subjectMarks[key], label.replace(/ (Marks )?%$/, '')]), 'subject');
    if (problem) { setError(problem); return; }
    setMatricLoading(true);
    try {
      setError('');
      // Same request as the website: subject-wise marks, board and quiz result.
      const subjects = Object.fromEntries(MATRIC_SUBJECTS.map(([key]) => [key, Number(subjectMarks[key]) || 0]));
      const { data } = await apiClient.post('/api/analyze-matric', {
        totalPercentage: totalPct,
        mathMarks: subjects.mathematics,
        scienceMarks: subjects.biology,
        englishMarks: subjects.english,
        biseBoard,
        subjects,
        riasec,
      });
      setMatricResult(data);
    } catch {
      setMatricResult(null);
      setError('Could not analyse your marks right now. Check your connection and try again.');
    } finally {
      setMatricLoading(false);
    }
  };

  const input = [styles.input, { backgroundColor: c.surface2, color: c.text, borderColor: c.border }];
  const field = (label: string, value: string, set: (v: string) => void) => (
    <View key={label} style={{ width: '48%' }}>
      <Text style={[styles.label, { color: c.muted }]}>{label}</Text>
      <TextInput value={value} onChangeText={set} keyboardType="numeric" style={input} />
    </View>
  );

  return (
    <ScrollView style={[styles.container, { backgroundColor: c.bg }]} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={[styles.tabSelector, { backgroundColor: c.surface2, borderColor: c.border }]}>
        {([['grade8', 'Grade 8 Group Chooser'], ['matric', 'Matric BISE Marks Analyzer']] as const).map(([id, label]) => (
          <TouchableOpacity key={id} onPress={() => setActiveSubTab(id)} style={[styles.tabBtn, activeSubTab === id && { backgroundColor: GREEN }]}>
            <Text style={[styles.tabBtnText, { color: activeSubTab === id ? '#fff' : c.muted }]}>{label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {activeSubTab === 'grade8' ? (
        <View style={{ gap: Spacing.md }}>
          <Card dark={dark} elevated style={styles.card}>
            <Text style={[styles.title, { color: c.text }]}>Grade 8 Subject Marks Evaluator</Text>
            <Text style={[styles.subtitle, { color: c.muted }]}>
              Enter your current Grade 8 school report card marks to evaluate whether Science (Bio), Science (Computer), Commerce, or Arts group is best suited for your Matric enrollment.
              {riasec ? ' Your saved quiz cluster is included in the recommendation.' : ' Take the interest quiz first so the group also follows your Holland result.'}
            </Text>
            <View style={styles.chips}>
              {field('Mathematics %', g8Math, setG8Math)}
              {field('General Science %', g8Science, setG8Science)}
              {field('English %', g8English, setG8English)}
              {field('Computer / Arts %', g8Computer, setG8Computer)}
            </View>
            <Button label={g8Loading ? 'Evaluating Grade 8 Marks...' : 'Evaluate Grade 8 Stream Fit'} onPress={handleEvaluateGrade8} disabled={g8Loading} style={{ marginTop: Spacing.sm }} />
            {!!error && <Text style={{ color: Colors.danger, fontSize: FontSize.xs }}>{error}</Text>}
          </Card>

          {g8Result && (
            <Card dark={dark} elevated style={styles.card}>
              <View style={[styles.resHeader, { justifyContent: 'space-between' }]}>
                <Text style={[styles.resTitle, { color: c.text, flex: 1 }]}>Grade 8 Stream Fit Analysis</Text>
                <View style={styles.pill}><Text style={{ color: GREEN, fontWeight: FontWeight.bold, fontSize: FontSize.xs }}>Avg: {g8Result.averageScore}%</Text></View>
              </View>
              {(g8Result.subjects || []).map((sub: any) => (
                <View key={sub.subject} style={[styles.recItem, { backgroundColor: c.surface2, borderColor: c.border }]}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 6 }}>
                    <Text style={[styles.recGroup, { color: c.text, flex: 1 }]}>{sub.subject} · {sub.marks}%</Text>
                    <Text style={[styles.recFit, { color: GREEN }]}>{sub.strength}</Text>
                  </View>
                  <Text style={[styles.recReason, { color: c.muted }]}>{sub.meaning}</Text>
                  <Text style={[styles.recReason, { color: c.text }]}>Leads toward: {sub.careers}</Text>
                </View>
              ))}
              {(g8Result.recommendations || []).map((rec: any, idx: number) => (
                <View key={idx} style={[styles.recItem, { backgroundColor: c.surface2, borderColor: c.border }]}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 6 }}>
                    <Text style={[styles.recGroup, { color: c.text, flex: 1 }]}>{rec.group}</Text>
                    <Text style={[styles.recFit, { color: GREEN }]}>{rec.fitLevel}</Text>
                  </View>
                  <Text style={[styles.recReason, { color: c.muted }]}>{rec.reasons}</Text>
                </View>
              ))}
              {(g8Result.futureCareers || []).length > 0 && (
                <View style={{ gap: 4 }}>
                  <Text style={[styles.subHeading, { color: c.text }]}>Future career pathways from your marks</Text>
                  {g8Result.futureCareers.slice(0, 8).map((item: any, i: number) => (
                    <Text key={`${item.career}-${i}`} style={[styles.recReason, { color: c.text }]}><Text style={{ fontWeight: FontWeight.bold }}>{item.career}</Text><Text style={{ color: c.muted }}> · {item.group}</Text></Text>
                  ))}
                </View>
              )}
            </Card>
          )}

          {GROUPS.map((g) => {
            const on = selectedGroup === g.id;
            return (
              <TouchableOpacity key={g.id} onPress={() => setSelectedGroup(g.id)} activeOpacity={0.85}
                style={[styles.groupCard, { backgroundColor: on ? 'rgba(16,185,129,0.08)' : c.surface, borderColor: on ? GREEN : c.border }]}>
                <View style={[styles.groupTag, { backgroundColor: on ? GREEN : c.surface2 }]}><Text style={{ color: on ? '#fff' : c.text, fontWeight: FontWeight.extrabold, fontSize: FontSize.xs }}>{g.tag}</Text></View>
                <Text style={[styles.recGroup, { color: c.text, fontSize: FontSize.base }]}>{g.title}</Text>
                <Text style={[styles.recReason, { color: c.muted }]}>{g.desc}</Text>
                <Text style={[styles.recReason, { color: c.text }]}><Text style={{ fontWeight: FontWeight.bold }}>Key Subjects:</Text> {g.subjects}</Text>
                <Text style={[styles.recReason, { color: c.text }]}><Text style={{ fontWeight: FontWeight.bold }}>Post-Matric Target:</Text> {g.target}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      ) : (
        <View style={{ gap: Spacing.md }}>
          <Card dark={dark} elevated style={styles.card}>
            <Text style={[styles.title, { color: c.text }]}>Enter Subject-wise Marks in Matric (9th/10th)</Text>
            <Text style={[styles.subtitle, { color: c.muted }]}>Enter your BISE Matric (9th &amp; 10th) marks to calculate aggregate merit thresholds for FSc streams, DAE, or TEVTA vocational trade options.</Text>
            <SelectField label="Select BISE Board" value={biseBoard} onChange={setBiseBoard} options={BOARDS.map((b) => ({ value: b.id, label: b.label }))} />
            <View style={styles.chips}>
              {field('Total Matric Percentage %', totalPct, setTotalPct)}
              {MATRIC_SUBJECTS.map(([key, label]) => field(label, subjectMarks[key] || '', (v) => setSubjectMarks((m) => ({ ...m, [key]: v }))))}
            </View>
            <Button label={matricLoading ? 'Analyzing BISE Thresholds...' : 'Analyze BISE Thresholds & Suggest Streams'} onPress={handleAnalyzeMatric} disabled={matricLoading || !totalPct} style={{ marginTop: Spacing.sm }} />
            {!!error && <Text style={{ color: Colors.danger, fontSize: FontSize.xs }}>{error}</Text>}
          </Card>

          {matricResult && (
            <Card dark={dark} elevated style={styles.card}>
              <View style={[styles.resHeader, { justifyContent: 'space-between' }]}>
                <Text style={[styles.resTitle, { color: c.text, flex: 1 }]}>Recommended Post-Matric Paths ({matricResult.board || 'BISE'})</Text>
                <View style={styles.pill}><Text style={{ color: GREEN, fontWeight: FontWeight.bold, fontSize: FontSize.xs }}>Score: {matricResult.pct}%</Text></View>
              </View>
              {!!matricResult.thresholdNote && <Text style={[styles.recReason, { color: c.muted }]}>{matricResult.thresholdNote}</Text>}

              {(matricResult.warnings || []).length > 0 && (
                <View style={[styles.warningBox, { backgroundColor: Colors.danger + '15', borderColor: Colors.danger }]}>
                  <View style={styles.resHeader}><AlertTriangle color={Colors.danger} size={16} /><Text style={[styles.recGroup, { color: Colors.danger }]}>BISE Merit Alert</Text></View>
                  {matricResult.warnings.map((w: string, idx: number) => <Text key={idx} style={[styles.warningText, { color: Colors.danger }]}>{w}</Text>)}
                </View>
              )}

              <View style={styles.chips}>
                <View style={[styles.recItem, { width: '48%', backgroundColor: c.surface2, borderColor: c.border }]}>
                  <Text style={[styles.recFit, { color: GREEN }]}>Strong subjects ({matricResult.boardRules?.strongLine || 70}%+)</Text>
                  <Text style={[styles.recReason, { color: c.text }]}>{(matricResult.strongSubjects || []).map((x: any) => `${x.subject} ${x.marks}%`).join(', ') || 'None entered at this band.'}</Text>
                </View>
                <View style={[styles.recItem, { width: '48%', backgroundColor: c.surface2, borderColor: c.border }]}>
                  <Text style={[styles.recFit, { color: '#c9861f' }]}>Weak subjects (under 55%)</Text>
                  <Text style={[styles.recReason, { color: c.text }]}>{(matricResult.weakSubjects || []).map((x: any) => `${x.subject} ${x.marks}%`).join(', ') || 'None under the BISE comfort line.'}</Text>
                </View>
              </View>

              {Array.isArray(matricResult.allPaths) && (
                <View style={{ gap: 6 }}>
                  <Text style={[styles.subHeading, { color: c.text }]}>Every post-Matric path</Text>
                  {matricResult.allPaths.map((path: any) => (
                    <View key={path.stream} style={[styles.recItem, { backgroundColor: c.surface2, borderColor: path.unrealistic ? Colors.danger : c.border }]}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 6 }}>
                        <Text style={[styles.recGroup, { color: c.text, flex: 1 }]}>{path.stream}</Text>
                        <Text style={[styles.recFit, { color: path.unrealistic ? Colors.danger : GREEN }]}>{path.matchScore}</Text>
                      </View>
                      <Text style={[styles.recReason, { color: c.muted }]}>Leads to: {path.leadsTo}</Text>
                    </View>
                  ))}
                </View>
              )}

              {(matricResult.recommendedStreams || []).map((st: any, idx: number) => (
                <View key={idx} style={[styles.recItem, { backgroundColor: c.surface2, borderColor: c.border }]}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 6 }}>
                    <Text style={[styles.recGroup, { color: c.text, flex: 1 }]}>{st.stream}</Text>
                    <Text style={[styles.recFit, { color: GREEN }]}>{st.matchScore}</Text>
                  </View>
                  <Text style={[styles.recReason, { color: c.muted }]}>{st.details}</Text>
                  <TouchableOpacity onPress={() => onNavigate?.('fscMapper')} style={[styles.resHeader, { marginTop: 4 }]}>
                    <Text style={{ color: GREEN, fontWeight: FontWeight.bold, fontSize: FontSize.xs }}>Explore FSc Cutoffs</Text><ArrowRight size={13} color={GREEN} />
                  </TouchableOpacity>
                </View>
              ))}

              {(matricResult.tevtaAlternatives || []).length > 0 && (
                <View style={{ gap: 6 }}>
                  <View style={styles.resHeader}><Wrench size={16} color={c.text} /><Text style={[styles.subHeading, { color: c.text, flex: 1 }]}>Recommended TEVTA Vocational Trade Alternatives</Text></View>
                  {matricResult.tevtaAlternatives.map((alt: any, idx: number) => (
                    <View key={idx} style={[styles.recItem, { backgroundColor: c.surface2, borderColor: c.border }]}>
                      <Text style={[styles.tevtaTitle, { color: c.text }]}>{alt.title}</Text>
                      <Text style={[styles.tevtaSub, { color: c.muted }]}><Text style={{ fontWeight: FontWeight.bold }}>Duration:</Text> {alt.duration} | <Text style={{ fontWeight: FontWeight.bold }}>Stipend:</Text> {alt.stipend}</Text>
                      <Text style={[styles.tevtaSub, { color: c.muted }]}>{alt.institute}</Text>
                    </View>
                  ))}
                </View>
              )}
            </Card>
          )}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: Spacing.lg, gap: Spacing.md, paddingBottom: 40 },
  header: { gap: Spacing.xs },
  eyebrow: { color: Colors.primary, fontSize: FontSize.xs, letterSpacing: 1.2, fontWeight: FontWeight.extrabold },
  title: { fontFamily: Fonts.display, fontSize: FontSize['2xl'], fontWeight: FontWeight.extrabold },
  subtitle: { fontSize: FontSize.sm, lineHeight: 20 },
  tabSelector: { flexDirection: 'row', padding: 4, borderRadius: Radius.xl, borderWidth: 1, marginVertical: Spacing.xs },
  tabBtn: { flex: 1, paddingVertical: Spacing.sm, alignItems: 'center', borderRadius: Radius.lg },
  tabBtnText: { fontSize: FontSize.xs, fontWeight: FontWeight.bold },
  card: { padding: Spacing.lg, gap: Spacing.sm },
  cardTitle: { fontSize: FontSize.base, fontWeight: FontWeight.bold, marginBottom: 4 },
  grid2: { flexDirection: 'row', gap: Spacing.sm },
  label: { fontSize: FontSize.xs, fontWeight: FontWeight.bold, marginBottom: 4 },
  input: { height: 42, borderRadius: Radius.md, borderWidth: 1, paddingHorizontal: Spacing.md, fontSize: FontSize.sm },
  resHeader: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
  resTitle: { fontSize: FontSize.lg, fontWeight: FontWeight.bold },
  avgText: { fontSize: FontSize.sm, fontWeight: FontWeight.bold },
  recItem: { padding: Spacing.md, borderRadius: Radius.md, borderWidth: 1, gap: 2 },
  recGroup: { fontSize: FontSize.sm, fontWeight: FontWeight.bold },
  recFit: { fontSize: FontSize.xs, fontWeight: FontWeight.bold },
  recReason: { fontSize: FontSize.xs, lineHeight: 16 },
  warningBox: { alignItems: 'flex-start', gap: Spacing.xs, padding: Spacing.sm, borderRadius: Radius.md, borderWidth: 1 },
  warningText: { fontSize: FontSize.xs, flex: 1 },
  subHeading: { fontSize: FontSize.sm, fontWeight: FontWeight.bold },
  tevtaItem: { paddingVertical: Spacing.xs, borderBottomWidth: 1 },
  tevtaTitle: { fontSize: FontSize.xs, fontWeight: FontWeight.bold },
  tevtaSub: { fontSize: 11 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.xs },
  chip: { paddingHorizontal: Spacing.md, paddingVertical: 6, borderRadius: Radius.lg },
  pill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: 'rgba(16,185,129,0.12)' },
  groupCard: { padding: Spacing.lg, borderRadius: Radius['2xl'], borderWidth: 1, gap: 6 },
  groupTag: { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: Radius.md },
});
