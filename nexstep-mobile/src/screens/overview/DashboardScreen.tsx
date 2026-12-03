/**
 * mobile/src/screens/DashboardScreen.tsx
 * Home dashboard — shows readiness score, quick stats, and shortcuts.
 * Pure React Native — no WebView.
 */
import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, ScrollView, StyleSheet, RefreshControl,
  TouchableOpacity, ActivityIndicator,
} from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { fetchCareerMatches, fetchProfile, fetchRoadmap } from '../../api/careers';
import { fetchInterviews } from '../../api/features';
import { Card } from '../../components/Card';
import { ProgressRing } from '../../components/ProgressRing';
import { Colors, Spacing, FontSize, FontWeight, Radius } from '../../utils/theme';
import { labelOf, toolsForLevel } from '../../config/navigation';
import { quickActionsForLevel } from '../../config/classSuggestions';
import { apiClient } from '../../api/client';
import { useLanguage } from '../../context/LanguageContext';
import { useTheme } from '../../context/ThemeContext';
import { useLiveRefresh } from '../../utils/liveData';
import { AnimatedBarFill } from '../../components/AnimatedBarFill';

interface Props { onNavigate: (route: string) => void }

export function DashboardScreen({ onNavigate }: Props) {
  const { user } = useAuth();
  const { dark, colors: c } = useTheme();
  const { language } = useLanguage();

  const [profile,     setProfile]     = useState<any>(null);
  const [loading,     setLoading]     = useState(true);
  const [refreshing,  setRefreshing]  = useState(false);
  const [topMatches, setTopMatches] = useState<any[]>([]);
  const [roadmapPct, setRoadmapPct] = useState(0);
  const [interviews, setInterviews] = useState<any[]>([]);
  const [placement, setPlacement] = useState<{ completed: boolean } | null>(null);
  const [serverReadiness, setServerReadiness] = useState<number | null>(null);

  const loadData = useCallback(async () => {
    try {
      const [p, matches, roadmap, iv, tests, progress] = await Promise.all([
        fetchProfile(),
        fetchCareerMatches('balanced').catch(() => null),
        fetchRoadmap().catch(() => null),
        fetchInterviews().catch(() => []),
        apiClient.get('/api/mock-test/options').then(({ data }) => data).catch(() => null),
        apiClient.get('/api/progress').then(({ data }) => data).catch(() => null),
      ]);
      setServerReadiness(typeof progress?.current?.readinessScore === 'number' ? progress.current.readinessScore : null);
      setProfile(p);
      setPlacement(tests?.placement ?? null);
      setTopMatches((matches?.matches || []).slice(0, 3));
      const tasks = roadmap?.milestones?.flatMap((m: any) => m.tasks || []) || [];
      setRoadmapPct(tasks.length ? Math.round((tasks.filter((t: any) => t.done).length / tasks.length) * 100) : 0);
      setInterviews(iv);
    } catch { /* use null profile */ }
    finally { setLoading(false); setRefreshing(false); }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);
  useLiveRefresh(loadData);

  // The server score is the one the website and Progress page show; the local
  // estimate is only a fallback while offline.
  const readiness = serverReadiness ?? (() => {
    if (!profile) return 0;
    let score = 0;
    if (profile.preferredStream)    score += 20;
    if (profile.topRiasecCluster)   score += 20;
    if (profile.marks?.matricPct)   score += 15;
    if (profile.marks?.fscPct)      score += 15;
    if (profile.skills?.length > 0) score += 20;
    if (profile.targetCareer)       score += 10;
    const careerScore = topMatches[0]?.matchScore || 0;
    return Math.min(100, Math.round(careerScore * 0.4 + Math.min(100, score) * 0.3 + roadmapPct * 0.3));
  })();
  const readinessColor = readiness >= 70 ? Colors.primary : readiness >= 40 ? Colors.warning : Colors.danger;

  const firstName = user?.firstName ?? 'Student';
  const level = profile?.education?.level || null;
  // Same shortcuts as the website's dashboard, limited to pages this class can open.
  const tools = toolsForLevel(level);
  const quickActions = quickActionsForLevel(level)
    .map((id) => tools.find((t) => t.id === id))
    .filter((t): t is NonNullable<typeof t> => Boolean(t));

  const greeting = new Date().getHours() < 12 ? 'Good morning' : new Date().getHours() < 17 ? 'Good afternoon' : 'Good evening';

  if (loading) {
    return <View style={[styles.center, { backgroundColor: c.bg }]}><ActivityIndicator color={Colors.primary} size="large" /></View>;
  }

  return (
    <ScrollView
      style={{ backgroundColor: c.bg }}
      contentContainerStyle={styles.scroll}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadData(); }} tintColor={Colors.primary} />}
    >
      {/* Header greeting */}
      <View style={styles.headerRow}>
        <View>
          <Text style={[styles.greeting, { color: c.muted }]}>{language === 'ur' ? 'خوش آمدید' : greeting},</Text>
          <Text style={[styles.name, { color: c.text }]}>{firstName} 👋</Text>
        </View>
        <View style={[styles.roleBadge, { backgroundColor: c.surface2, borderColor: c.border }]}>
          <Text style={[styles.roleText, { color: Colors.primary }]}>{user?.role ?? 'STUDENT'}</Text>
        </View>
      </View>

      {/* Starting test: the first thing a student does for each class (same as the website) */}
      {level && placement && !placement.completed && (
        <TouchableOpacity onPress={() => onNavigate('entryTestPrep')} activeOpacity={0.8}>
          <Card dark={dark} elevated style={{ marginBottom: Spacing.lg, borderWidth: 2, borderColor: Colors.primary }}>
            <Text style={{ color: Colors.primary, fontSize: FontSize.xs, fontWeight: FontWeight.extrabold }}>{language === 'ur' ? 'پہلا قدم' : 'START HERE'}</Text>
            <Text style={{ color: c.text, fontWeight: FontWeight.extrabold, fontSize: FontSize.lg }}>{language === 'ur' ? 'اپنی جماعت کا آغاز کا ٹیسٹ دیں' : 'Take your starting test'}</Text>
            <Text style={{ color: c.muted, fontSize: FontSize.sm }}>{language === 'ur' ? 'چند منٹ کا ٹیسٹ جو بتائے گا کہ کس مضمون پر توجہ دیں۔' : 'A few minutes, about 12 questions, to see which subjects to focus on in your class.'}</Text>
            <Text style={{ color: Colors.primary, fontWeight: FontWeight.bold, marginTop: 6 }}>{language === 'ur' ? 'ٹیسٹ شروع کریں ←' : 'Start test →'}</Text>
          </Card>
        </TouchableOpacity>
      )}

      {/* Career Readiness Ring Card */}
      <Card style={styles.ringCard} dark={dark} elevated>
        <View style={styles.ringRow}>
          <ProgressRing
            value={readiness}
            color={readinessColor}
            trackColor={c.border}
          >
            <Text style={[styles.ringPct, { color: c.text }]}>{readiness}%</Text>
            <Text style={[styles.ringLabel, { color: c.muted }]}>Ready</Text>
          </ProgressRing>
          <View style={styles.ringInfo}>
            <Text style={[styles.ringTitle, { color: c.text }]}>Career Readiness</Text>
            <Text style={[styles.ringSubtitle, { color: c.muted }]}>
              {readiness >= 80 ? 'Excellent profile — ready to apply!'
                : readiness >= 50 ? 'Good progress — keep building skills'
                : 'Complete your profile to improve score'}
            </Text>
            <View style={[styles.progressBar, { backgroundColor: c.border }]}>
              <AnimatedBarFill pct={readiness} style={[styles.progressFill, { backgroundColor: readinessColor }]} />
            </View>
          </View>
        </View>
      </Card>

      {/* Top three recommended career paths, as on the website (scope Screen 2). */}
      {topMatches.length > 0 && (
        <Card dark={dark} style={{ marginBottom: Spacing.lg, gap: 4 }}>
          <Text style={{ color: c.text, fontWeight: FontWeight.bold }}>{language === 'ur' ? 'آپ کے تین بہترین کیریئر' : 'Your top 3 career paths'}</Text>
          {topMatches.map((m, i) => (
            <View key={m.id || m.title} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={{ color: c.text, flex: 1 }} numberOfLines={1}>{i + 1}. {m.title}</Text>
              <Text style={{ color: Colors.primary, fontSize: FontSize.xs }}>{m.matchScore}% match</Text>
            </View>
          ))}
          <Text style={{ color: c.muted, fontSize: FontSize.xs }}>Roadmap {roadmapPct}% complete</Text>
          <TouchableOpacity onPress={() => onNavigate('career')}><Text style={{ color: Colors.primary, marginTop: 6 }}>See all matches</Text></TouchableOpacity>
        </Card>
      )}
      {interviews.length > 0 && (
        <Card dark={dark} style={{ marginBottom: Spacing.lg }}>
          <Text style={{ color: c.text, fontWeight: FontWeight.bold }}>Recent interviews</Text>
          {interviews.slice(0, 3).map((iv) => (
            <Text key={iv.id} style={{ color: c.muted }}>{iv.category || 'Interview'} · {iv.score ?? iv.overallScore ?? ''}{iv.created_at ? ` · ${new Date(iv.created_at).toLocaleDateString()}` : ''}</Text>
          ))}
        </Card>
      )}

      {/* Stats row */}
      <View style={styles.statsRow}>
        {[
          { label: 'Stream',   value: profile?.preferredStream ? profile.preferredStream.split(' ').slice(0,2).join(' ') : '—' },
          { label: 'RIASEC',   value: profile?.topRiasecCluster ? profile.topRiasecCluster.split(' ')[0] : '—' },
          { label: 'Skills',   value: String(profile?.skills?.length ?? 0) },
          // Class 8–9 have no Matric result yet, so show their class instead.
          ['class8', 'class9'].includes(level)
            ? { label: 'Class', value: level === 'class8' ? '8' : '9' }
            : { label: 'Matric', value: profile?.marks?.matricPct ? `${profile.marks.matricPct}%` : '—' },
        ].map(s => (
          <Card key={s.label} style={styles.statCard} dark={dark}>
            <Text style={[styles.statValue, { color: Colors.primary }]}>{s.value}</Text>
            <Text style={[styles.statLabel, { color: c.muted }]}>{s.label}</Text>
          </Card>
        ))}
      </View>

      {/* Quick Actions */}
      <Text style={[styles.sectionTitle, { color: c.text }]}>Quick Actions</Text>
      <View style={styles.actionsGrid}>
        {quickActions.map(a => (
          <TouchableOpacity
            key={a.id}
            style={[styles.actionCard, { backgroundColor: c.surface, borderColor: c.border }]}
            onPress={() => onNavigate(a.id)}
            activeOpacity={0.75}
            accessibilityRole="button"
            accessibilityLabel={labelOf(a, language)}
          >
            <Text style={[styles.actionLabel, { color: c.text }]}>{labelOf(a, language)}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Tip card */}
      <Card style={[styles.tipCard, { borderLeftColor: Colors.primary }]} dark={dark}>
        <Text style={[styles.tipTitle, { color: Colors.primary }]}>💡 Daily Tip</Text>
        <Text style={[styles.tipText, { color: c.muted }]}>
          {readiness < 40
            ? 'Complete the RIASEC quiz to unlock personalised career recommendations.'
            : readiness < 70
            ? 'Add your skills in Profile to improve your career match accuracy.'
            : 'Practice a mock interview today to boost your confidence.'}
        </Text>
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center:        { flex: 1, alignItems: 'center', justifyContent: 'center' },
  scroll:        { padding: Spacing['2xl'], paddingBottom: 100 },
  headerRow:     { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: Spacing['2xl'] },
  greeting:      { fontSize: FontSize.sm },
  name:          { fontSize: FontSize['2xl'], fontWeight: FontWeight.extrabold },
  roleBadge:     { paddingHorizontal: Spacing.lg, paddingVertical: Spacing.xs, borderRadius: Radius.full, borderWidth: 1 },
  roleText:      { fontSize: FontSize.xs, fontWeight: FontWeight.bold },
  ringCard:      { marginBottom: Spacing['2xl'] },
  ringRow:       { flexDirection: 'row', alignItems: 'center', gap: Spacing['2xl'] },
  ringPct:       { fontSize: FontSize.xl, fontWeight: FontWeight.extrabold },
  ringLabel:     { fontSize: FontSize.xs },
  ringInfo:      { flex: 1 },
  ringTitle:     { fontSize: FontSize.lg, fontWeight: FontWeight.bold, marginBottom: Spacing.xs },
  ringSubtitle:  { fontSize: FontSize.sm, marginBottom: Spacing.md, lineHeight: 18 },
  progressBar:   { height: 6, borderRadius: Radius.full, overflow: 'hidden' },
  progressFill:  { height: 6, borderRadius: Radius.full },
  statsRow:      { flexDirection: 'row', gap: Spacing.sm, marginBottom: Spacing['2xl'] },
  statCard:      { flex: 1, alignItems: 'center', padding: Spacing.md },
  statValue:     { fontSize: FontSize.base, fontWeight: FontWeight.bold },
  statLabel:     { fontSize: FontSize.xs, marginTop: 2 },
  sectionTitle:  { fontSize: FontSize.lg, fontWeight: FontWeight.bold, marginBottom: Spacing.lg },
  actionsGrid:   { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, marginBottom: Spacing['2xl'] },
  actionCard:    { width: '30.5%', alignItems: 'center', padding: Spacing.lg, borderRadius: Radius.md, borderWidth: 1 },
  actionIcon:    { fontSize: 26, marginBottom: Spacing.xs },
  actionLabel:   { fontSize: FontSize.xs, fontWeight: FontWeight.semibold, textAlign: 'center' },
  tipCard:       { borderLeftWidth: 3, paddingLeft: Spacing.lg },
  tipTitle:      { fontSize: FontSize.sm, fontWeight: FontWeight.bold, marginBottom: Spacing.xs },
  tipText:       { fontSize: FontSize.sm, lineHeight: 20 },
});
