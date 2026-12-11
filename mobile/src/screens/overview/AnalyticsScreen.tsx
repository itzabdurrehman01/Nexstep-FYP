/**
 * Progress Analytics. Same sections, wording and data as the website's AnalyticsTab.jsx
 * (services/analyticsService.js): profile, Career AI matches, roadmap, interviews,
 * applications and marks, all from the server.
 */
import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, RefreshControl, TouchableOpacity, Share } from 'react-native';
import * as Sharing from 'expo-sharing';
import { File, Paths } from 'expo-file-system';
import { Award, Target, User, Zap } from 'lucide-react-native';
import { useTheme } from '../../context/ThemeContext';
import { Colors, FontSize, FontWeight, Radius, Spacing, Fonts } from '../../utils/theme';
import { Card } from '../../components/Card';
import { ProgressRing } from '../../components/ProgressRing';
import { AnimatedBarFill } from '../../components/AnimatedBarFill';
import { apiClient } from '../../api/client';
import { fetchProfile, fetchRoadmap } from '../../api/careers';
import { fetchInterviews } from '../../api/features';
import { useLiveRefresh } from '../../utils/liveData';

type Match = { title: string; shortTitle: string; score: number; demandLevel: string | null; have: string[]; missing: string[] };

const listOf = (v: any) => (Array.isArray(v) ? v : []);
const shortSkill = (s: string) => (s.length > 22 ? `${s.slice(0, 22)}…` : s);

function profileCompletion(profile: any) {
  const checks = [
    { label: 'Full Name', done: !!profile?.name },
    { label: 'City', done: !!profile?.city },
    { label: 'Academic Stream', done: !!profile?.preferredStream },
    { label: 'RIASEC Cluster', done: !!profile?.topRiasecCluster },
    { label: 'Matric Marks', done: !!profile?.marks?.matricPct },
    { label: 'FSc / Inter Marks', done: !!profile?.marks?.fscPct },
    { label: 'Skills List', done: Array.isArray(profile?.skills) && profile.skills.length > 0 },
    { label: 'Target Career', done: !!profile?.targetCareer },
    { label: 'Goals & Vision', done: !!profile?.goals },
  ];
  const done = checks.filter((ch) => ch.done).length;
  return { done, total: checks.length, pct: Math.round((done / checks.length) * 100), checks };
}

export function AnalyticsScreen({ onNavigate }: { onNavigate?: (route: string) => void }) {
  const { dark, colors: c } = useTheme();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [profile, setProfile] = useState<any>(null);
  const [matches, setMatches] = useState<Match[]>([]);
  const [roadmap, setRoadmap] = useState<any>(null);
  const [interviews, setInterviews] = useState<any[]>([]);
  const [applications, setApplications] = useState<any[] | null>(null);

  const load = useCallback(async () => {
    setError('');
    try {
      const [p, m, rm, iv, apps] = await Promise.all([
        fetchProfile(),
        apiClient.get('/api/career-ai/matches', { params: { sort: 'balanced' } }).then(({ data }) => data).catch(() => null),
        fetchRoadmap().catch(() => null),
        fetchInterviews().catch(() => []),
        apiClient.get('/api/applications').then(({ data }) => listOf(data?.data)).catch(() => null),
      ]);
      setProfile(p);
      setMatches(listOf(m?.data).map((row: any) => ({
        title: row.career?.title || '',
        shortTitle: String(row.career?.title || '').split(' ').slice(0, 3).join(' '),
        score: Math.round(Number(row.score) || 0),
        demandLevel: row.career?.demandLevel || null,
        have: listOf(row.have),
        missing: listOf(row.missing),
      })));
      setRoadmap(rm);
      setInterviews(listOf(iv));
      setApplications(apps);
    } catch {
      setError('Failed to load analytics data. Please refresh.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);
  useLiveRefresh(load);

  if (loading) return <View style={[styles.center, { backgroundColor: c.bg }]}><ActivityIndicator size="large" color={Colors.primary} /></View>;

  if (error) {
    return (
      <View style={[styles.center, { backgroundColor: c.bg, padding: Spacing['2xl'] }]}>
        <Text style={{ color: c.text, fontWeight: FontWeight.extrabold, fontSize: FontSize.lg }}>Couldn't load analytics</Text>
        <Text style={{ color: c.muted, marginVertical: Spacing.md, textAlign: 'center' }}>{error}</Text>
        <TouchableOpacity style={styles.btn} onPress={() => { setLoading(true); void load(); }}><Text style={styles.btnText}>Retry</Text></TouchableOpacity>
      </View>
    );
  }

  // ── Same derived numbers as analyticsService.js ──
  const completion = profileCompletion(profile);
  const top = matches[0];
  const totalRequired = top ? top.have.length + top.missing.length : 0;
  const skillsHave = top?.have.length ?? 0;
  const skillsPct = totalRequired ? Math.round((skillsHave / totalRequired) * 100) : 0;
  // skill numbers only mean something once the student has added skills
  const hasSkills = Array.isArray(profile?.skills) && profile.skills.length > 0;
  const skillRows = top && hasSkills ? [
    ...top.have.map((s) => ({ skill: shortSkill(s), have: true })),
    ...top.missing.map((s) => ({ skill: shortSkill(s), have: false })),
  ].slice(0, 10) : [];

  const milestones = listOf(roadmap?.milestones).map((ms: any) => {
    const tasks = listOf(ms.tasks);
    const done = tasks.filter((t: any) => t.done).length;
    return { name: String(ms.title || '').split(' ').slice(0, 3).join(' '), fullTitle: ms.title, completed: done, total: tasks.length, pct: tasks.length ? Math.round((done / tasks.length) * 100) : 0 };
  });
  const allTasks = listOf(roadmap?.milestones).flatMap((ms: any) => listOf(ms.tasks));
  const doneTasks = allTasks.filter((t: any) => t.done).length;
  const roadmapPct = allTasks.length ? Math.round((doneTasks / allTasks.length) * 100) : 0;

  const scores = interviews.map((s) => Number(s.overallScore)).filter((n) => Number.isFinite(n));
  const avgInterview = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0;
  const trend = scores.length >= 2 ? scores[0] - scores[1] : 0;
  const trendData = interviews.slice(0, 8).reverse().map((s, i) => ({
    session: `S${i + 1}`, score: Number(s.overallScore) || 0, category: s.category || 'General', date: s.date || s.createdAt || s.created_at || '',
  }));

  const byType: Record<string, number> = {};
  (applications || []).forEach((a: any) => { const t = a.type ?? 'Other'; byType[t] = (byType[t] ?? 0) + 1; });
  const categories = [
    ...Object.entries(byType).map(([name, value]) => ({ name, value })),
    ...(doneTasks > 0 ? [{ name: 'Roadmap Tasks', value: doneTasks }] : []),
    ...(interviews.length > 0 ? [{ name: 'Interviews', value: interviews.length }] : []),
    ...(skillsHave > 0 ? [{ name: 'Skills', value: skillsHave }] : []),
  ];
  const categoryTotal = categories.reduce((a, b) => a + b.value, 0);

  const marks = [
    ...(profile?.marks?.matricPct ? [{ subject: 'Matric', score: Number(profile.marks.matricPct), color: '#179068' }] : []),
    ...(profile?.marks?.fscPct ? [{ subject: 'FSc / Inter', score: Number(profile.marks.fscPct), color: '#3f6f65' }] : []),
    ...(profile?.marks?.entryTestScore ? [{ subject: 'Entry Test', score: Number(profile.marks.entryTestScore), color: '#85506a' }] : []),
  ];

  const events = [
    ...(applications || []).slice(0, 5).map((a: any) => ({ date: a.appliedDate || a.createdAt || a.date || '—', type: 'Application', detail: `${a.type || 'Job'} — ${a.title || a.company || 'Submitted'}`, metric: a.status || 'Submitted', color: Colors.info })),
    ...trendData.slice().reverse().map((s) => ({ date: s.date || '—', type: 'Interview', detail: `${s.category || 'Mock'} — Session ${s.session}`, metric: `${s.score}%`, color: s.score >= 75 ? Colors.primary : s.score >= 50 ? Colors.warning : Colors.danger })),
    ...milestones.filter((ms) => ms.completed > 0).map((ms) => ({ date: roadmap?.lastUpdated || '—', type: 'Roadmap', detail: `${ms.fullTitle || ms.name}`, metric: `${ms.completed}/${ms.total} done`, color: Colors.primary })),
  ].slice(0, 8);

  const kpis = [
    { label: 'Profile Completion', pct: completion.pct, sub: `${completion.done}/${completion.total} fields complete`, note: completion.pct >= 70 ? 'Strong' : completion.pct >= 40 ? 'On track' : 'Build up', color: '#85506a', Icon: User },
    { label: 'Skill Match %', pct: skillsPct, sub: `${skillsHave} skills matched`, note: skillsPct >= 70 ? 'High' : skillsPct >= 40 ? 'Moderate' : 'Developing', color: '#e3a03a', Icon: Zap },
    { label: 'Roadmap Progress', pct: roadmapPct, sub: `${doneTasks}/${allTasks.length || 0} tasks done`, note: allTasks.length > 0 ? `${roadmapPct}% overall` : 'Start roadmap', color: Colors.primary, Icon: Target },
    { label: 'Interview Avg', pct: avgInterview, sub: `${interviews.length} sessions practiced`, note: trend >= 0 ? `+${trend} trend` : `${trend} trend`, color: '#3f6f65', Icon: Award },
  ];

  const empty = (title: string, body: string, action?: { label: string; tab: string }) => (
    <View style={{ alignItems: 'center', paddingVertical: Spacing.md, gap: 4 }}>
      <Text style={{ color: c.text, fontWeight: FontWeight.bold }}>{title}</Text>
      <Text style={{ color: c.muted, fontSize: FontSize.xs, textAlign: 'center' }}>{body}</Text>
      {action && onNavigate && (
        <TouchableOpacity style={[styles.btn, { marginTop: 6 }]} onPress={() => onNavigate(action.tab)}><Text style={styles.btnText}>{action.label} ›</Text></TouchableOpacity>
      )}
    </View>
  );
  const chart = (title: string, subtitle: string, body: React.ReactNode) => (
    <Card dark={dark} style={styles.card}>
      <Text style={[styles.cardTitle, { color: c.text }]}>{title}</Text>
      <Text style={{ color: c.muted, fontSize: FontSize.xs, marginBottom: Spacing.sm }}>{subtitle}</Text>
      {body}
    </Card>
  );
  const bar = (label: string, pct: number, color: string, right?: string) => (
    <View key={label} style={{ marginTop: 6 }}>
      <View style={styles.rowBetween}>
        <Text numberOfLines={1} style={{ color: c.text, fontSize: FontSize.xs, flex: 1 }}>{label}</Text>
        <Text style={{ color: c.muted, fontSize: FontSize.xs, fontWeight: FontWeight.bold }}>{right ?? `${pct}%`}</Text>
      </View>
      <View style={[styles.bar, { backgroundColor: c.border }]}>
        <AnimatedBarFill pct={Math.max(0, Math.min(100, pct))} style={[styles.barFill, { backgroundColor: color }]} />
      </View>
    </View>
  );

  /** Same as the website: every analytics section as one CSV file, shared or saved from the share sheet. */
  const exportReport = async () => {
    const cell = (v: any) => { const t = v == null ? '' : String(v); return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
    const day = (d: any) => { if (!d) return ''; const t = new Date(d); return Number.isNaN(t.getTime()) ? String(d) : t.toLocaleDateString('en-PK', { day: 'numeric', month: 'short', year: 'numeric' }); };
    const rows: any[][] = [];
    const section = (title: string, header: string[], list: any[][]) => {
      rows.push([title], header, ...(list.length ? list : [['No data yet']]), []);
    };
    const best = interviews.length ? Math.max(...scores) : 0;
    rows.push(['NexStep — Progress Analytics export'], ['Student', profile?.name || ''], ['Exported on', new Date().toLocaleString('en-PK')], []);
    section('Summary', ['Measure', 'Value', 'Detail'], [
      ...kpis.map((k) => [k.label, `${k.pct}%`, k.sub]),
      ['Interview best', `${best}%`, `trend ${trend}`],
      ['Best career match', `${top?.score ?? 0}%`, top?.title || ''],
      ['Applications', applications?.length ?? 0, ''],
    ]);
    section('Profile completion', ['Field', 'Complete'], completion.checks.map((ch) => [ch.label, ch.done ? 'Yes' : 'No']));
    section('Academic marks', ['Subject', 'Score'], marks.map((m) => [m.subject, m.score]));
    section('Career matches', ['Career', 'Match %', 'Demand', 'Skills you have', 'Skills missing'],
      matches.map((m) => [m.title, m.score, m.demandLevel || '', m.have.join('; '), m.missing.join('; ')]));
    section('Skill readiness (top career)', ['Skill', 'Status'], top ? [...top.have.map((sk) => [sk, 'Have']), ...top.missing.map((sk) => [sk, 'Missing'])] : []);
    section('Roadmap milestones', ['Milestone', 'Tasks done', 'Total tasks', 'Progress %'], milestones.map((m) => [m.fullTitle || m.name, m.completed, m.total, m.pct]));
    section('Interview sessions', ['Date', 'Category', 'Score %', 'Grade', 'Scored by'],
      interviews.map((iv: any) => [day(iv.date || iv.createdAt), iv.category || 'General', iv.overallScore ?? '', iv.grade || '', iv.source === 'mentor' ? 'Mentor' : 'Practice']));
    section('Applications', ['Date', 'Type', 'Title', 'Status'],
      (applications || []).map((a: any) => [day(a.appliedDate || a.createdAt || a.date), a.type || '', a.title || a.company || '', a.status || '']));
    const csv = rows.map((r) => r.map(cell).join(',')).join('\r\n');
    try {
      const file = new File(Paths.cache, `nexstep-analytics-${new Date().toISOString().slice(0, 10)}.csv`);
      if (file.exists) file.delete();
      file.create();
      file.write('\ufeff' + csv);
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(file.uri, { mimeType: 'text/csv', dialogTitle: 'Save or share your analytics', UTI: 'public.comma-separated-values-text' });
        return;
      }
    } catch { /* fall back to plain-text share below */ }
    await Share.share({ message: csv });
  };

  return (
    <ScrollView style={{ backgroundColor: c.bg }} contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void load(); }} tintColor={Colors.primary} />}>
      <View style={styles.hero}>
        <Text style={styles.heroTitle}>Progress Analytics</Text>
        <Text style={styles.heroSub}>Track your roadmap milestones, interview performance, skill mastery, and career match scores — all in real time.</Text>
        <TouchableOpacity style={[styles.btn, { alignSelf: 'flex-start', marginTop: Spacing.md }]} onPress={() => { void exportReport(); }} accessibilityLabel="Export all analytics data as CSV">
          <Text style={styles.btnText}>Export data</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.kpiGrid}>
        {kpis.filter((k) => hasSkills || k.label !== 'Skill Match %').map(({ label, pct, sub, note, color, Icon }) => (
          <View key={label} style={[styles.kpi, { backgroundColor: c.surface, borderColor: c.border }]}>
            <View style={styles.rowBetween}>
              <Icon size={18} color={color} />
              <ProgressRing value={pct} color={color} trackColor={c.border} size={42} stroke={4}>
                <Text style={{ fontSize: 9, color: c.muted }}>{pct}</Text>
              </ProgressRing>
            </View>
            <Text style={{ color: Colors.primary, fontSize: 11, fontWeight: FontWeight.extrabold, textAlign: 'right' }}>{note}</Text>
            <Text style={[styles.overline, { color: c.muted }]}>{label.toUpperCase()}</Text>
            <Text style={{ color: c.text, fontFamily: Fonts.display, fontSize: FontSize['2xl'], fontWeight: FontWeight.extrabold }}>{pct}<Text style={{ color: c.muted, fontSize: FontSize.base }}>%</Text></Text>
            <Text style={{ color: c.muted, fontSize: 11 }}>{sub}</Text>
          </View>
        ))}
      </View>

      {chart('Roadmap Progress Timeline', 'Milestone completion % across your career journey with task counts',
        milestones.length === 0
          ? empty('Not enough data yet', 'Open the Career Roadmap and complete 3+ tasks to see your progress timeline.', { label: 'Open Roadmap', tab: 'roadmap' })
          : milestones.map((ms) => bar(ms.name, ms.pct, Colors.primary, `${ms.pct}% · ${ms.completed}/${ms.total}`)))}

      {chart('Interview Score Trend', 'Performance across your recent mock interview sessions',
        trendData.length < 2
          ? empty('Not enough data yet', 'Complete 2+ mock interviews to see your score trend over time.', { label: 'Start Interview', tab: 'mockInterview' })
          : trendData.map((s) => bar(`${s.session} · ${s.category}`, s.score, '#3f6f65')))}

      {chart('Skill Match Breakdown', 'Matching vs. missing skills for your target career path',
        skillRows.length === 0
          ? empty('Not enough data yet', 'Add skills to your profile to see your match vs. missing skill breakdown.', { label: 'Edit Profile', tab: 'onboarding' })
          : (
            <>
              {skillRows.map((s) => (
                <View key={s.skill} style={styles.skillRow}>
                  <Text numberOfLines={1} style={{ color: c.text, fontSize: FontSize.xs, flex: 1 }}>{s.skill}</Text>
                  <View style={[styles.tag, { backgroundColor: s.have ? '#d1fae5' : '#f5ddd4' }]}>
                    <Text style={{ fontSize: 11, fontWeight: FontWeight.bold, color: s.have ? '#0d6349' : '#7f3829' }}>{s.have ? 'You have' : 'Missing'}</Text>
                  </View>
                </View>
              ))}
            </>
          ))}

      {chart('Top 5 Career Match Scores', 'How strongly your profile aligns with each career path by demand',
        matches.length === 0
          ? empty('No career matches yet', 'Complete the RIASEC quiz and fill in your skills to generate match scores.', { label: 'Take RIASEC Quiz', tab: 'quiz' })
          : matches.slice(0, 5).map((m) => bar(m.shortTitle, m.score, Colors.primary)))}

      {chart('Activity Category Distribution', 'Breakdown of tasks, interviews, applications & skills completed',
        categories.length === 0
          ? empty('No activity recorded yet', 'Start using roadmap, interviews, or job applications to see your activity breakdown.')
          : categories.map((cat) => bar(cat.name, categoryTotal ? Math.round((cat.value / categoryTotal) * 100) : 0, Colors.info, String(cat.value))))}

      {chart('Academic Performance', 'Matric, FSc / Inter, and entry test scores as percentages',
        marks.length === 0
          ? empty('No marks recorded yet', 'Enter your Matric, FSc, and entry test scores in your profile to see your academic performance.', { label: 'Add Marks', tab: 'onboarding' })
          : marks.map((m) => bar(m.subject, m.score, m.color)))}

      <Card dark={dark} style={styles.card}>
        <View style={styles.rowBetween}>
          <Text style={[styles.cardTitle, { color: c.text }]}>Recent Activity</Text>
          <Text style={{ color: c.muted, fontSize: 11, fontWeight: FontWeight.bold }}>{events.length} EVENTS</Text>
        </View>
        <Text style={{ color: c.muted, fontSize: FontSize.xs, marginBottom: Spacing.sm }}>Latest events across roadmaps, interviews, and job applications</Text>
        {events.length === 0
          ? empty('No recent activity', 'Your recent events (interviews, applications, task completions) will appear here.')
          : events.map((ev, i) => (
            <View key={`${ev.type}-${i}`} style={[styles.event, { borderColor: c.border }]}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ color: c.muted, fontSize: 11 }}>{ev.date === '—' ? ev.date : String(ev.date).slice(0, 10)} · {ev.type}</Text>
                <Text style={{ color: c.text, fontSize: FontSize.xs }}>{ev.detail}</Text>
              </View>
              <Text style={{ color: ev.color, fontWeight: FontWeight.extrabold, fontSize: FontSize.xs }}>{ev.metric}</Text>
            </View>
          ))}
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center:     { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content:    { padding: Spacing.lg, paddingBottom: 100, gap: Spacing.md },
  hero:       { backgroundColor: '#12201a', borderRadius: Radius['2xl'], padding: Spacing.xl },
  heroTitle:  { color: '#fff', fontSize: FontSize.xl, fontWeight: FontWeight.extrabold },
  heroSub:    { color: '#cbd5e1', fontSize: FontSize.xs, lineHeight: 18, marginTop: 4 },
  btn:        { backgroundColor: Colors.primary, paddingHorizontal: Spacing.lg, paddingVertical: 9, borderRadius: Radius.lg },
  btnText:    { color: '#fff', fontWeight: FontWeight.bold, fontSize: FontSize.xs },
  kpiGrid:    { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  kpi:        { width: '48.5%', borderWidth: 1, borderRadius: Radius.xl, padding: Spacing.md, gap: 2 },
  overline:   { fontSize: 10, fontWeight: FontWeight.bold, letterSpacing: 0.5, marginTop: 4 },
  card:       { gap: 2 },
  cardTitle:  { fontSize: FontSize.base, fontWeight: FontWeight.extrabold },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  bar:        { height: 8, borderRadius: Radius.full, overflow: 'hidden', marginTop: 3 },
  barFill:    { height: 8, borderRadius: Radius.full },
  skillRow:   { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 5 },
  tag:        { paddingHorizontal: 8, paddingVertical: 2, borderRadius: Radius.full },
  event:      { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8, borderTopWidth: 1 },
});
