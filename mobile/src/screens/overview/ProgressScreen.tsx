/**
 * Progress — same content as the website's Progress page: the class-to-
 * university journey, deadlines, readiness milestones and counters.
 */
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useTheme } from '../../context/ThemeContext';
import { useLanguage } from '../../context/LanguageContext';
import { Colors, FontSize, FontWeight, Radius, Spacing } from '../../utils/theme';
import { Card } from '../../components/Card';
import { apiClient } from '../../api/client';
import { fetchProfile } from '../../api/careers';
import { isPageAllowedForLevel } from '../../config/access';
import { academicJourney, deadlineReminders, journeyMilestones } from '../../utils/academicJourney';
import { useLiveRefresh } from '../../utils/liveData';
import { AnimatedBarFill } from '../../components/AnimatedBarFill';

/** Readiness milestones that apply to this class (same list as the website). */
function readinessSteps(c: any, level: string | null) {
  return [
    { done: (c.mockTestSessions || 0) >= 1, label: `Mock test taken (${c.mockTestSessions || 0} sessions)` },
    { done: !!c.riasecCompleted, label: 'RIASEC Assessment completed' },
    { done: (c.skillsCount || 0) >= 3, label: `Skills added (${c.skillsCount || 0}/3 minimum)` },
    ...(isPageAllowedForLevel('roadmap', level) ? [{ done: (c.roadmapPct || 0) >= 25, label: `Career roadmap started (${Math.round(c.roadmapPct || 0)}%)` }] : []),
    ...(isPageAllowedForLevel('mockInterview', level) ? [{ done: (c.interviewSessions || 0) >= 1, label: `Mock interview practised (${c.interviewSessions || 0} sessions)` }] : []),
  ];
}

export function ProgressScreen({ onNavigate }: { onNavigate?: (route: string) => void }) {
  const { dark, colors: c } = useTheme();
  const { language } = useLanguage();
  const ur = language === 'ur';
  const [profile, setProfile] = useState<any>(null);
  const [progress, setProgress] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const [p, prog] = await Promise.all([
      fetchProfile().catch(() => null),
      apiClient.get('/api/progress').then(({ data }) => data).catch(() => null),
    ]);
    setProfile(p);
    setProgress(prog);
    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => { load(); }, [load]);
  useLiveRefresh(load);

  if (loading) return <View style={[styles.center, { backgroundColor: c.bg }]}><ActivityIndicator color={Colors.primary} /></View>;

  const level = profile?.education?.level || null;
  const cur = progress?.current || {};
  const readiness = Math.min(100, Math.round(Number(cur.readinessScore) || 0));
  const readinessLabel = readiness >= 80 ? 'Excellent — You are ready!' : readiness >= 60 ? 'Good progress' : readiness >= 40 ? 'Keep building' : 'Just starting';
  const stages = academicJourney(level);
  const milestones = journeyMilestones(profile);
  const deadlines = deadlineReminders(profile);
  const history = (progress?.history || []).slice(-6);
  const stats = [
    { label: 'Skills', value: cur.skillsCount ?? 0, sub: 'added to profile' },
    { label: 'Roadmap', value: `${Math.round(cur.roadmapPct || 0)}%`, sub: 'milestones done' },
    { label: 'Applications', value: cur.applicationsCount ?? 0, sub: 'submitted' },
    ...(isPageAllowedForLevel('mockInterview', level) ? [{ label: 'Interviews', value: cur.interviewSessions ?? 0, sub: cur.avgInterviewScore ? `avg ${cur.avgInterviewScore}%` : 'none yet' }] : []),
    { label: 'Mock Tests', value: cur.mockTestSessions ?? 0, sub: cur.avgMockTestScore ? `avg ${cur.avgMockTestScore}%` : 'none yet' },
  ];

  const check = (done: boolean, label: string, key: string, tab?: string) => (
    <TouchableOpacity key={key} disabled={!tab || done} onPress={() => tab && onNavigate?.(tab)} style={styles.checkRow}>
      <Text style={{ color: done ? Colors.primary : c.muted, fontWeight: FontWeight.bold }}>{done ? '✓' : '○'}</Text>
      <Text style={{ color: done ? c.text : c.muted, fontSize: FontSize.sm, flex: 1 }}>{label}</Text>
    </TouchableOpacity>
  );

  return (
    <ScrollView style={{ backgroundColor: c.bg }} contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={Colors.primary} />}>
      <Text style={styles.eyebrow}>{ur ? 'پیش رفت' : 'PROGRESS'}</Text>
      <Text style={[styles.title, { color: c.text }]}>{ur ? 'آپ کی پیش رفت' : 'Your Progress'}</Text>
      <Text style={{ color: c.muted, fontSize: FontSize.sm }}>A unified view of your career readiness journey</Text>

      <Card dark={dark} elevated style={styles.card}>
        <Text style={[styles.cardTitle, { color: c.text }]}>From your class to university</Text>
        <Text style={{ color: c.muted, fontSize: FontSize.xs }}>{milestones.filter((m) => m.done).length} of {milestones.length} milestones done</Text>
        <View style={styles.stages}>
          {stages.map((s) => (
            <View key={s.id} style={[styles.stage, {
              backgroundColor: s.state === 'done' ? Colors.primary : c.surface2,
              borderColor: s.state === 'current' ? Colors.primary : 'transparent',
            }]}>
              <Text style={{ color: s.state === 'done' ? '#06110d' : c.text, fontSize: FontSize.xs, fontWeight: FontWeight.bold }}>{s.label}</Text>
            </View>
          ))}
        </View>
        {milestones.map((m, i) => check(m.done, m.label, `m${i}`, m.tab))}
        {deadlines.length > 0 && <Text style={[styles.section, { color: c.text }]}>Upcoming deadlines</Text>}
        {deadlines.map((d) => (
          <View key={d.title} style={styles.checkRow}>
            <Text style={{ color: c.text, fontSize: FontSize.sm, flex: 1 }}>{d.title}</Text>
            <Text style={{ color: d.days <= 30 ? Colors.danger : c.muted, fontSize: FontSize.xs }}>{d.date} · {d.days}d</Text>
          </View>
        ))}
      </Card>

      <Card dark={dark} elevated style={styles.card}>
        <Text style={[styles.big, { color: readiness >= 70 ? Colors.primary : readiness >= 40 ? '#f59e0b' : Colors.danger }]}>{readiness}%</Text>
        <Text style={[styles.cardTitle, { color: c.text }]}>{readinessLabel}</Text>
        <Text style={{ color: c.muted, fontSize: FontSize.xs }}>Complete the milestones below to improve your score.</Text>
        {readinessSteps(cur, level).map((s, i) => check(s.done, s.label, `r${i}`))}
      </Card>

      <View style={styles.grid}>
        {stats.map((s) => (
          <Card key={s.label} dark={dark} elevated style={styles.stat}>
            <Text style={[styles.statValue, { color: c.text }]}>{s.value}</Text>
            <Text style={{ color: c.text, fontWeight: FontWeight.bold, fontSize: FontSize.sm }}>{s.label}</Text>
            <Text style={{ color: c.muted, fontSize: FontSize.xs }}>{s.sub}</Text>
          </Card>
        ))}
      </View>

      <Card dark={dark} elevated style={styles.card}>
        <Text style={[styles.cardTitle, { color: c.text }]}>Readiness over time</Text>
        {history.length < 2 ? (
          <Text style={{ color: c.muted, fontSize: FontSize.sm }}>Progress chart will appear after you use the platform for a few days.</Text>
        ) : history.map((h: any) => {
          const pct = Math.round(Number(h.readiness_score) || 0);
          return (
            <View key={h.snapshot_date} style={{ gap: 2 }}>
              <Text style={{ color: c.muted, fontSize: FontSize.xs }}>{new Date(h.snapshot_date).toLocaleDateString('en-PK', { month: 'short', day: 'numeric' })} · {pct}%</Text>
              <View style={[styles.bar, { backgroundColor: c.surface2 }]}><AnimatedBarFill pct={pct} style={styles.barFill} /></View>
            </View>
          );
        })}
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { padding: Spacing['2xl'], paddingBottom: 80, gap: Spacing.sm },
  eyebrow: { color: Colors.primary, fontSize: FontSize.xs, letterSpacing: 1.2, fontWeight: FontWeight.extrabold },
  title: { fontSize: FontSize['3xl'], fontWeight: FontWeight.extrabold },
  card: { padding: Spacing.lg, marginTop: Spacing.sm, gap: Spacing.xs },
  cardTitle: { fontSize: FontSize.base, fontWeight: FontWeight.bold },
  section: { marginTop: Spacing.sm, fontWeight: FontWeight.bold },
  big: { fontSize: FontSize['3xl'], fontWeight: FontWeight.extrabold },
  stages: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.xs, marginVertical: Spacing.xs },
  stage: { paddingHorizontal: Spacing.sm, paddingVertical: 6, borderRadius: Radius.lg, borderWidth: 2 },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, paddingVertical: 3 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  stat: { padding: Spacing.md, width: '47%', gap: 2 },
  statValue: { fontSize: FontSize['2xl'], fontWeight: FontWeight.extrabold },
  bar: { height: 8, borderRadius: 4, overflow: 'hidden' },
  barFill: { height: 8, backgroundColor: Colors.primary },
});
