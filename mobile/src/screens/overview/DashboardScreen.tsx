/**
 * Home dashboard. Same sections, order, wording and data as the website's
 * DashboardTab.jsx: readiness from /api/progress, careers from /api/career-ai/matches,
 * roadmap from /api/roadmap, interviews from /api/interviews.
 */
import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, ScrollView, StyleSheet, RefreshControl,
  TouchableOpacity, ActivityIndicator,
} from 'react-native';
import { CheckCircle2, Circle, ChevronRight } from 'lucide-react-native';
import { useAuth } from '../../context/AuthContext';
import { fetchProfile, fetchRoadmap } from '../../api/careers';
import { fetchInterviews } from '../../api/features';
import { Card } from '../../components/Card';
import { ProgressRing } from '../../components/ProgressRing';
import { Colors, Spacing, FontSize, FontWeight, Radius, Fonts } from '../../utils/theme';
import { labelOf, NAV_ITEMS } from '../../config/navigation';
import { quickActionsForLevel } from '../../config/classSuggestions';
import { isPageAllowedForLevel, normalizeStream } from '../../config/access';
import { JourneyPanel } from '../../components/JourneyPanel';
import { apiClient } from '../../api/client';
import { useLanguage } from '../../context/LanguageContext';
import { useTheme } from '../../context/ThemeContext';
import { useLiveRefresh } from '../../utils/liveData';
import { AnimatedBarFill } from '../../components/AnimatedBarFill';

interface Props { onNavigate: (route: string) => void }

type Match = {
  id?: string; title: string; category?: string; description?: string;
  avgSalaryPkr?: number | null; demandLevel?: string | null;
  score: number; factors: { key?: string; label: string; score: number; max: number }[];
  have: string[]; missing: string[];
};

const FACTOR_COLORS = [Colors.info, Colors.info, Colors.primary, Colors.warning];

export function DashboardScreen({ onNavigate }: Props) {
  const { user } = useAuth();
  const { dark, colors: c } = useTheme();
  const { language } = useLanguage();
  const ur = language === 'ur';

  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [matches, setMatches] = useState<Match[]>([]);
  const [roadmap, setRoadmap] = useState<{ pct: number; done: number; total: number; upcoming: string[] } | null>(null);
  const [interviews, setInterviews] = useState<any[]>([]);
  const [placement, setPlacement] = useState<{ completed: boolean } | null>(null);
  const [serverReadiness, setServerReadiness] = useState<number | null>(null);
  // DAE / TEVTA students: degrees that fit their trade (career-fit model, same as the website).
  const [degreeFit, setDegreeFit] = useState<{ trade: string; data: { id: string; name: string; fitPct: number; daeRoute: boolean; reason: string }[] } | null>(null);

  const loadData = useCallback(async () => {
    try {
      const [p, m, rm, iv, tests, progress, deg] = await Promise.all([
        fetchProfile(),
        apiClient.get('/api/career-ai/matches', { params: { sort: 'balanced' } }).then(({ data }) => data).catch(() => null),
        fetchRoadmap().catch(() => null),
        fetchInterviews().catch(() => []),
        apiClient.get('/api/mock-test/options').then(({ data }) => data).catch(() => null),
        apiClient.get('/api/progress').then(({ data }) => data).catch(() => null),
        apiClient.get('/api/career-ai/degrees').then(({ data }) => data).catch(() => null),
      ]);
      setDegreeFit(deg?.trade && Array.isArray(deg.data) && deg.data.length ? deg : null);
      setServerReadiness(typeof progress?.current?.readinessScore === 'number' ? progress.current.readinessScore : null);
      setProfile(p);
      setPlacement(tests?.placement ?? null);
      const rows: any[] = Array.isArray(m?.data) ? m.data : [];
      setMatches(rows.slice(0, 3).map((row) => ({
        ...(row.career || {}),
        title: row.career?.title || row.title || '',
        score: Math.round(Number(row.score) || 0),
        factors: Array.isArray(row.factors) ? row.factors : [],
        have: Array.isArray(row.have) ? row.have : [],
        missing: Array.isArray(row.missing) ? row.missing : [],
      })));
      const tasks: any[] = rm?.milestones?.flatMap((ms: any) => ms.tasks || []) || [];
      setRoadmap(tasks.length ? {
        total: tasks.length,
        done: tasks.filter((t) => t.done).length,
        pct: Math.round((tasks.filter((t) => t.done).length / tasks.length) * 100),
        upcoming: tasks.filter((t) => !t.done).slice(0, 3).map((t) => String(t.text || t.title || '')),
      } : null);
      setInterviews(Array.isArray(iv) ? iv.slice(0, 3) : []);
    } catch { /* keep what we have */ }
    finally { setLoading(false); setRefreshing(false); }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);
  useLiveRefresh(loadData);

  const level: string | null = profile?.education?.level || null;
  const can = (id: string) => isPageAllowedForLevel(id, level);

  const profileChecks = [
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
  const profileDone = profileChecks.filter((x) => x.done).length;
  const profilePct = Math.round((profileDone / profileChecks.length) * 100);

  const topCareer = matches[0] ?? null;
  const careerScore = topCareer?.score ?? 0;
  const skillTotal = (topCareer?.have.length ?? 0) + (topCareer?.missing.length ?? 0);
  const hasSkills = Array.isArray(profile?.skills) && profile.skills.length > 0;
  const skillMatchPct = skillTotal ? Math.round(((topCareer?.have.length ?? 0) / skillTotal) * 100) : 0;

  const readiness = serverReadiness ?? Math.round(careerScore * 0.4 + profilePct * 0.3 + (roadmap?.pct ?? 0) * 0.3);
  const readinessColor = readiness >= 70 ? Colors.primary : readiness >= 40 ? Colors.warning : Colors.danger;
  const readinessLabel = readiness >= 70 ? 'Career-Ready' : readiness >= 40 ? 'On Track' : 'Getting Started';
  const readinessNote = readiness >= 70
    ? 'Strong profile — focus on skill mastery and roadmap execution.'
    : readiness >= 40
      ? 'Good foundation — complete your profile and build your roadmap.'
      : 'Start by completing your profile to unlock personalized guidance.';

  const hour = new Date().getHours();
  const greeting = ur
    ? (hour < 12 ? 'صبح بخیر' : hour < 17 ? 'دوپہر بخیر' : 'شام بخیر')
    : (hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening');
  const firstName = profile?.name?.split(' ')[0] || user?.firstName || 'Student';
  const stream = profile?.preferredStream || profile?.education?.stream;

  const hasBoardMarks = !['class8', 'class9'].includes(level || '');
  const setupSteps = [
    { done: !!level, label: 'Grade / class saved', action: 'Set your class', tab: 'pathway' },
    ...(level ? [{ done: !!placement?.completed, label: 'Starting test taken', action: 'Take your starting test', tab: 'entryTestPrep' }] : []),
    { done: !!profile?.city, label: 'City saved', action: 'Add your city', tab: 'onboarding' },
    ...(hasBoardMarks ? [{ done: !!(profile?.marks?.matricPct || profile?.marks?.fscPct), label: 'Marks saved', action: 'Add your marks', tab: 'onboarding' }] : []),
    { done: Number(profile?.budgetAnnualPkr) > 0, label: 'Budget saved', action: 'Add your annual budget', tab: 'onboarding' },
    { done: Array.isArray(profile?.interests) && profile.interests.length > 0, label: 'Interests saved', action: 'Add your interests', tab: 'onboarding' },
    { done: !!profile?.topRiasecCluster, label: 'Interest quiz completed', action: 'Take the 30-question quiz', tab: 'quiz' },
  ];
  const upcomingActions = setupSteps.filter((x) => !x.done).map((x) => ({ title: x.action, tab: x.tab }));
  if (profile?.topRiasecCluster && level === 'class8') upcomingActions.push({ title: 'Choose your Matric group using your quiz result', tab: 'grade8Matric' });
  if (profile?.topRiasecCluster && (level === 'class9' || level === 'class10')) upcomingActions.push({ title: 'Check which FSc stream your marks and quiz allow', tab: 'grade8Matric' });
  if (level === 'class11' || level === 'class12') upcomingActions.push({ title: 'Map your FSc marks to careers and universities', tab: 'fscMapper' });

  const recommendedActions = [
    { title: 'Take the interest quiz', desc: profile?.topRiasecCluster ? 'Retake it any time to refresh your recommended fields' : 'Find the fields that suit you in about 8 minutes', tab: 'quiz', cta: 'Start Now', done: !!profile?.topRiasecCluster },
    { title: 'Build Your Professional Resume', desc: 'Create a polished CV with our AI resume builder', tab: 'resume', cta: 'Build Resume', done: false },
    { title: 'Browse Top Scholarships', desc: '50+ scholarships matching your profile — worth exploring', tab: 'scholarships', cta: 'Explore', done: false },
    { title: 'Practice 1 Mock Interview', desc: interviews.length > 0 ? 'Build on your last score and improve' : 'Get AI-powered feedback on your interview skills', tab: 'mockInterview', cta: 'Start Interview', done: false },
    { title: 'Explore Career Options', desc: topCareer ? `See 5+ careers similar to ${topCareer.title.split(' ').slice(0, 2).join(' ')}` : 'Discover top careers matching your profile', tab: 'career', cta: 'Browse Careers', done: false },
  ].filter((a) => can(a.tab));

  const kpis = [
    { label: 'Career Match', value: careerScore, sub: topCareer?.title?.split(' ').slice(0, 3).join(' ') ?? 'Analysis ready', color: Colors.primary, tab: 'career' },
    { label: 'Profile Completion', value: profilePct, sub: profilePct >= 80 ? 'Excellent setup' : `${profileDone} of ${profileChecks.length} fields`, color: profilePct >= 70 ? Colors.warning : Colors.danger, tab: 'onboarding' },
    { label: 'Roadmap Progress', value: roadmap?.pct ?? 0, sub: roadmap ? `${roadmap.done}/${roadmap.total} tasks` : 'Build your roadmap', color: Colors.info, tab: 'roadmap' },
    { label: 'Skill Match', value: topCareer ? skillMatchPct : 0, sub: `${topCareer?.missing.length ?? 0} skill${(topCareer?.missing.length ?? 0) === 1 ? '' : 's'} to develop`, color: Colors.info, tab: 'skillGap' },
  ].filter((k) => can(k.tab) && (hasSkills || k.label !== 'Skill Match'));

  const quickActions = quickActionsForLevel(level).filter((id) => can(id) && NAV_ITEMS[id]).map((id) => NAV_ITEMS[id]);

  const heroSecondary = can('roadmap')
    ? { label: profilePct < 80 ? `Complete profile · ${profilePct}%` : 'View roadmap', tab: 'roadmap' }
    : { label: 'My pathway', tab: 'pathway' };

  if (loading) {
    return <View style={[styles.center, { backgroundColor: c.bg }]}><ActivityIndicator color={Colors.primary} size="large" /></View>;
  }

  const sectionTitle = (text: string) => <Text style={[styles.cardTitle, { color: c.text }]}>{text}</Text>;
  const check = (done: boolean) => done
    ? <CheckCircle2 size={16} color={Colors.primary} />
    : <Circle size={16} color={c.border} />;

  return (
    <ScrollView
      style={{ backgroundColor: c.bg }}
      contentContainerStyle={styles.scroll}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadData(); }} tintColor={Colors.primary} />}
    >
      {/* Starting test: the first thing a student does for each class */}
      {level && placement && !placement.completed && (
        <TouchableOpacity onPress={() => onNavigate('entryTestPrep')} activeOpacity={0.8}>
          <Card dark={dark} elevated style={[styles.block, { borderWidth: 2, borderColor: Colors.primary }]}>
            <Text style={{ color: Colors.primary, fontSize: FontSize.xs, fontWeight: FontWeight.extrabold }}>{ur ? 'پہلا قدم' : 'START HERE'}</Text>
            <Text style={{ color: c.text, fontWeight: FontWeight.extrabold, fontSize: FontSize.lg }}>{ur ? 'اپنی جماعت کا آغاز کا ٹیسٹ دیں' : 'Take your starting test'}</Text>
            <Text style={{ color: c.muted, fontSize: FontSize.sm }}>{ur ? 'چند منٹ کا ٹیسٹ جو بتائے گا کہ کس مضمون پر توجہ دیں۔' : 'A few minutes, about 12 questions, to see which subjects to focus on in your class.'}</Text>
            <Text style={{ color: Colors.primary, fontWeight: FontWeight.bold, marginTop: 6 }}>{ur ? 'ٹیسٹ شروع کریں ←' : 'Start test →'}</Text>
          </Card>
        </TouchableOpacity>
      )}

      {/* Hero */}
      <Card dark={dark} elevated style={styles.block}>
        <Text style={{ color: c.muted, fontSize: FontSize.sm }}>{greeting}, <Text style={{ color: c.text, fontWeight: FontWeight.bold }}>{firstName}</Text></Text>
        <Text style={[styles.h1, { color: c.text }]}>{ur ? 'آپ کا کیریئر ڈیش بورڈ' : 'Your career dashboard'}</Text>
        <Text style={{ color: c.muted, fontSize: FontSize.sm, lineHeight: 20 }}>
          {stream
            ? `${normalizeStream(stream)} · ${profile?.city || 'Pakistan'} · ${readinessLabel.toLowerCase()}`
            : 'Complete your profile to unlock personalised career guidance and recommendations.'}
        </Text>
        <View style={styles.heroButtons}>
          <TouchableOpacity style={[styles.btnSolid]} onPress={() => onNavigate('chatbot')} accessibilityRole="button">
            <Text style={styles.btnSolidText}>Ask AI Counselor</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.btnOutline, { borderColor: c.border }]} onPress={() => onNavigate(heroSecondary.tab)} accessibilityRole="button">
            <Text style={{ color: c.text, fontWeight: FontWeight.semibold, fontSize: FontSize.sm }}>{heroSecondary.label}</Text>
          </TouchableOpacity>
        </View>
        <View style={[styles.ringBox, { backgroundColor: c.surface2, borderColor: c.border }]}>
          <ProgressRing value={readiness} color={readinessColor} trackColor={c.border}>
            <Text style={[styles.ringPct, { color: c.text }]}>{readiness}</Text>
            <Text style={{ color: c.muted, fontSize: FontSize.xs }}>of 100</Text>
          </ProgressRing>
          <View style={{ flex: 1 }}>
            <Text style={{ color: c.muted, fontSize: FontSize.xs }}>Career readiness</Text>
            <Text style={{ color: c.text, fontWeight: FontWeight.bold }}>{readinessLabel}</Text>
            <Text style={{ color: c.muted, fontSize: FontSize.xs, lineHeight: 17, marginTop: 2 }}>{readinessNote}</Text>
          </View>
        </View>
      </Card>

      {/* From your class to university */}
      <JourneyPanel profile={profile} onNavigate={onNavigate} />

      {/* Top three career paths */}
      {matches.length > 0 && (
        <Card dark={dark} style={styles.block}>
          <View style={styles.rowBetween}>
            {sectionTitle(ur ? 'آپ کے تین بہترین کیریئر' : 'Your top 3 career paths')}
            {can('career') && (
              <TouchableOpacity onPress={() => onNavigate('career')}><Text style={styles.link}>{ur ? 'سب دیکھیں' : 'See all matches'}</Text></TouchableOpacity>
            )}
          </View>
          {matches.map((m, i) => (
            <View key={m.id || m.title} style={[styles.careerItem, { backgroundColor: c.surface2 }]}>
              <Text style={{ color: c.muted, fontSize: FontSize.xs }}>#{i + 1}</Text>
              <Text style={{ color: c.text, fontWeight: FontWeight.semibold }}>{m.title}</Text>
              <Text style={{ color: Colors.primary, fontSize: FontSize.xs }}>{m.score}% match</Text>
            </View>
          ))}
        </Card>
      )}

      {/* Degrees that fit a DAE trade */}
      {degreeFit && (
        <Card dark={dark} style={styles.block}>
          <View style={styles.rowBetween}>
            {sectionTitle(ur ? `آپ کے DAE ${degreeFit.trade} کے لیے موزوں ڈگریاں` : `Degrees that fit your DAE ${degreeFit.trade}`)}
          </View>
          {degreeFit.data.slice(0, 3).map((d, i) => (
            <View key={d.id} style={[styles.careerItem, { backgroundColor: c.surface2 }]}>
              <Text style={{ color: c.muted, fontSize: FontSize.xs }}>#{i + 1}{d.daeRoute ? '  ·  DAE route' : ''}</Text>
              <Text style={{ color: c.text, fontWeight: FontWeight.semibold }}>{d.name}</Text>
              <Text style={{ color: Colors.primary, fontSize: FontSize.xs }}>{d.fitPct}% fit</Text>
              <Text style={{ color: c.muted, fontSize: FontSize.xs }}>{d.reason}</Text>
            </View>
          ))}
          <Text style={{ color: c.muted, fontSize: 11 }}>Fit from NexStep's career-fit model (O*NET 31.0 knowledge ratings). Check each university's DAE quota and merit before applying.</Text>
        </Card>
      )}

      {/* KPI cards */}
      <View style={styles.kpiGrid}>
        {kpis.map((k) => (
          <TouchableOpacity key={k.label} style={[styles.kpi, { backgroundColor: c.surface, borderColor: c.border }]} onPress={() => onNavigate(k.tab)} accessibilityRole="button">
            <Text style={[styles.overline, { color: c.muted, marginTop: 0 }]}>{k.label.toUpperCase()}</Text>
            <Text style={{ color: k.color, fontFamily: Fonts.display, fontSize: FontSize['2xl'], fontWeight: FontWeight.extrabold }}>{k.value}%</Text>
            <Text numberOfLines={1} style={{ color: c.muted, fontSize: FontSize.xs }}>{k.sub}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Top career match */}
      {topCareer && (
        <Card dark={dark} style={styles.block}>
          {sectionTitle('Top Career Match')}
          <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <Text style={{ color: c.text, fontSize: FontSize.xl, fontWeight: FontWeight.extrabold }}>{topCareer.title}</Text>
            <View style={styles.pill}><Text style={styles.pillText}>{careerScore}% Match</Text></View>
          </View>
          <Text style={{ color: c.muted, fontSize: FontSize.xs, marginTop: 4 }}>
            {[topCareer.category, Number(topCareer.avgSalaryPkr) > 0 ? `PKR ${Number(topCareer.avgSalaryPkr).toLocaleString()}/mo` : null, topCareer.demandLevel ? `${topCareer.demandLevel} demand` : null].filter(Boolean).join(' · ')}
          </Text>
          {!!topCareer.description && <Text style={{ color: c.muted, fontSize: FontSize.xs, lineHeight: 17, marginTop: 4 }}>{topCareer.description}</Text>}
          <View style={[styles.inner, { backgroundColor: c.surface2, borderColor: c.border }]}>
            <Text style={[styles.overline, { color: c.muted, marginTop: 0 }]}>WHY THIS MATCHES</Text>
            {topCareer.factors.map((f, i) => (
              <View key={f.key || f.label} style={{ marginTop: 6 }}>
                <View style={styles.rowBetween}>
                  <Text style={{ color: c.muted, fontSize: FontSize.xs, fontWeight: FontWeight.semibold }}>{f.label}</Text>
                  <Text style={{ color: c.text, fontSize: FontSize.xs, fontWeight: FontWeight.bold }}>{Number(f.score) || 0}/{Number(f.max) || 0}</Text>
                </View>
                <View style={[styles.bar, { backgroundColor: c.border }]}>
                  <AnimatedBarFill pct={Math.round(((Number(f.score) || 0) / (Number(f.max) || 1)) * 100)} style={[styles.barFill, { backgroundColor: FACTOR_COLORS[i % 4] }]} />
                </View>
              </View>
            ))}
          </View>
          {hasSkills ? (
            <>
            <Text style={[styles.overline, { color: Colors.primary }]}>MATCHING SKILLS</Text>
            <Text style={{ color: c.muted, fontSize: FontSize.xs }}>
              {topCareer.have.length ? topCareer.have.slice(0, 6).join(' · ') + (topCareer.have.length > 6 ? ` +${topCareer.have.length - 6} more` : '') : 'Build your skills list to see matches.'}
            </Text>
            <Text style={[styles.overline, { color: Colors.warning }]}>SKILLS TO DEVELOP</Text>
            <Text style={{ color: c.muted, fontSize: FontSize.xs }}>
              {topCareer.missing.length ? topCareer.missing.slice(0, 6).join(' · ') + (topCareer.missing.length > 6 ? ` +${topCareer.missing.length - 6} more` : '') : 'No critical skill gaps detected.'}
            </Text>
            </>
          ) : (
            <View style={{ marginTop: Spacing.md, padding: Spacing.md, borderRadius: 12, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface2, gap: 8 }}>
              <Text style={{ color: c.muted, fontSize: FontSize.xs, lineHeight: 18 }}>
                You haven't added any skills yet. Add them to your profile to see which skills you already have for {topCareer.title || 'this career'} and which ones to build.
              </Text>
              {can('onboarding') && (
                <TouchableOpacity style={[styles.btnSolid, { alignSelf: 'flex-start' }]} onPress={() => onNavigate('onboarding')}>
                  <Text style={styles.btnSolidText}>Add skills</Text>
                </TouchableOpacity>
              )}
            </View>
          )}
          <View style={[styles.heroButtons, { marginTop: Spacing.md }]}>
            {([['career', 'Full Analysis'], ['roadmap', 'Build Roadmap'], ['skillGap', 'Skill Gap Analysis']] as const).filter(([tab]) => can(tab)).map(([tab, lbl], i) => (
              <TouchableOpacity key={tab} style={i === 0 ? styles.btnSolid : [styles.btnOutline, { borderColor: c.border }]} onPress={() => onNavigate(tab)}>
                <Text style={i === 0 ? styles.btnSolidText : { color: c.text, fontWeight: FontWeight.semibold, fontSize: FontSize.sm }}>{lbl}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </Card>
      )}

      {/* Career roadmap progress */}
      {can('roadmap') && (
        <Card dark={dark} style={styles.block}>
          <View style={styles.rowBetween}>
            {sectionTitle('Career Roadmap Progress')}
            <TouchableOpacity onPress={() => onNavigate('roadmap')}><Text style={styles.link}>View full</Text></TouchableOpacity>
          </View>
          {roadmap ? (
            <>
              <View style={styles.rowBetween}>
                <Text style={{ color: c.muted, fontSize: FontSize.xs, fontWeight: FontWeight.bold }}>{roadmap.done} of {roadmap.total} tasks complete</Text>
                <Text style={{ color: c.text, fontSize: FontSize.xs, fontWeight: FontWeight.bold }}>{roadmap.pct}%</Text>
              </View>
              <View style={[styles.bar, { height: 10, backgroundColor: c.border }]}>
                <AnimatedBarFill pct={roadmap.pct} style={[styles.barFill, { height: 10, backgroundColor: Colors.info }]} />
              </View>
              <Text style={[styles.overline, { color: c.muted }]}>UPCOMING TASKS</Text>
              {roadmap.upcoming.length ? roadmap.upcoming.map((t) => (
                <View key={t} style={[styles.checkRow, styles.taskRow, { backgroundColor: c.surface2 }]}>
                  <Circle size={14} color={Colors.info} />
                  <Text style={{ color: c.text, fontSize: FontSize.xs, flex: 1 }}>{t}</Text>
                </View>
              )) : <Text style={{ color: c.muted, fontSize: FontSize.xs }}>All tasks complete — great progress!</Text>}
            </>
          ) : (
            <View style={{ alignItems: 'center', gap: 6, paddingVertical: Spacing.md }}>
              <Text style={{ color: c.text, fontWeight: FontWeight.bold }}>No roadmap started yet</Text>
              <Text style={{ color: c.muted, fontSize: FontSize.xs, textAlign: 'center' }}>Build a step-by-step personalized roadmap to your dream career.</Text>
              <TouchableOpacity style={styles.btnSolid} onPress={() => onNavigate('roadmap')}><Text style={styles.btnSolidText}>Start your career roadmap</Text></TouchableOpacity>
            </View>
          )}
        </Card>
      )}

      {/* Recommended next actions */}
      <Card dark={dark} style={styles.block}>
        {sectionTitle('Recommended Next Actions')}
        <Text style={{ color: c.muted, fontSize: FontSize.xs, marginBottom: Spacing.sm }}>Personalized steps to advance your career journey</Text>
        {recommendedActions.map((a) => (
          <TouchableOpacity key={a.title} style={[styles.action, { backgroundColor: c.surface2, borderColor: c.border }]} onPress={() => onNavigate(a.tab)} accessibilityRole="button">
            <View style={{ flex: 1, gap: 2 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <Text style={{ color: c.text, fontWeight: FontWeight.bold, fontSize: FontSize.sm }}>{a.title}</Text>
                {a.done && <View style={styles.pill}><Text style={styles.pillText}>Completed</Text></View>}
              </View>
              <Text style={{ color: c.muted, fontSize: FontSize.xs }}>{a.desc}</Text>
            </View>
            <Text style={styles.link}>{a.cta} →</Text>
          </TouchableOpacity>
        ))}
      </Card>

      {/* Profile completion */}
      <Card dark={dark} style={styles.block}>
        <View style={styles.rowBetween}>
          <View>
            {sectionTitle('Profile Completion')}
            <Text style={{ color: c.muted, fontSize: FontSize.xs }}>{profileDone} of {profileChecks.length} complete</Text>
          </View>
          <Text style={{ color: profilePct >= 70 ? Colors.warning : Colors.danger, fontSize: FontSize.lg, fontWeight: FontWeight.extrabold }}>{profilePct}%</Text>
        </View>
        <View style={[styles.bar, { backgroundColor: c.border, marginVertical: Spacing.sm }]}>
          <AnimatedBarFill pct={profilePct} style={[styles.barFill, { backgroundColor: profilePct >= 70 ? Colors.warning : Colors.danger }]} />
        </View>
        {profileChecks.map((x) => (
          <View key={x.label} style={styles.checkRow}>
            {check(x.done)}
            <Text style={{ color: x.done ? c.text : c.muted, fontSize: FontSize.xs }}>{x.label}</Text>
          </View>
        ))}
        <TouchableOpacity style={[styles.btnOutline, { borderColor: c.border, marginTop: Spacing.sm, alignSelf: 'stretch', alignItems: 'center' }]} onPress={() => onNavigate('onboarding')}>
          <Text style={{ color: c.text, fontWeight: FontWeight.bold, fontSize: FontSize.sm }}>Continue onboarding</Text>
        </TouchableOpacity>
      </Card>

      {/* Quick actions */}
      <Card dark={dark} style={styles.block}>
        {sectionTitle('Quick Actions')}
        {quickActions.map((a) => (
          <TouchableOpacity key={a.id} style={[styles.quick, { backgroundColor: c.surface2 }]} onPress={() => onNavigate(a.id)} accessibilityRole="button" accessibilityLabel={labelOf(a, language)}>
            <a.icon size={16} color={Colors.primary} />
            <Text style={{ color: c.text, fontWeight: FontWeight.bold, fontSize: FontSize.sm, flex: 1 }}>{labelOf(a, language)}</Text>
            <ChevronRight size={16} color={c.muted} />
          </TouchableOpacity>
        ))}
      </Card>

      {/* Recent interviews */}
      {can('mockInterview') && (
        <Card dark={dark} style={styles.block}>
          <View style={styles.rowBetween}>
            {sectionTitle('Recent Interviews')}
            {can('analytics') && <TouchableOpacity onPress={() => onNavigate('analytics')}><Text style={styles.link}>All</Text></TouchableOpacity>}
          </View>
          {interviews.length > 0 ? (
            <>
              {interviews.map((iv, i) => {
                const score = Number(iv.overallScore ?? iv.score) || 0;
                const col = score >= 70 ? Colors.primary : score >= 40 ? Colors.warning : Colors.danger;
                return (
                  <View key={iv.id || i} style={{ marginTop: 6 }}>
                    <View style={styles.rowBetween}>
                      <Text style={{ color: c.text, fontSize: FontSize.xs, fontWeight: FontWeight.bold }}>{iv.category || 'General'}</Text>
                      <Text style={{ color: col, fontWeight: FontWeight.extrabold }}>{score}%</Text>
                    </View>
                    <View style={[styles.bar, { backgroundColor: c.border }]}>
                      <AnimatedBarFill pct={Math.min(100, Math.max(0, score))} style={[styles.barFill, { backgroundColor: col }]} />
                    </View>
                  </View>
                );
              })}
              <TouchableOpacity style={[styles.btnOutline, { borderColor: c.border, marginTop: Spacing.md, alignItems: 'center' }]} onPress={() => onNavigate('mockInterview')}>
                <Text style={{ color: Colors.info, fontWeight: FontWeight.bold }}>Practice again</Text>
              </TouchableOpacity>
            </>
          ) : (
            <View style={{ alignItems: 'center', gap: 4, paddingVertical: Spacing.sm }}>
              <Text style={{ color: c.text, fontWeight: FontWeight.bold, fontSize: FontSize.sm }}>No interviews yet</Text>
              <Text style={{ color: c.muted, fontSize: FontSize.xs, textAlign: 'center' }}>Record practice interviews and get feedback from your mentor.</Text>
              <TouchableOpacity style={[styles.btnSolid, { backgroundColor: Colors.info, marginTop: 6 }]} onPress={() => onNavigate('mockInterview')}>
                <Text style={styles.btnSolidText}>Start Mock Interview</Text>
              </TouchableOpacity>
            </View>
          )}
        </Card>
      )}

      {/* Your steps */}
      <Card dark={dark} style={styles.block}>
        {sectionTitle('Your steps')}
        {setupSteps.map((x) => (
          <View key={x.label} style={styles.checkRow}>
            {check(x.done)}
            <Text style={{ color: x.done ? c.text : c.muted, fontSize: FontSize.sm }}>{x.label}</Text>
          </View>
        ))}
        <Text style={[styles.overline, { color: c.muted }]}>UPCOMING ACTIONS</Text>
        {upcomingActions.length === 0 && (
          <Text style={{ color: c.muted, fontSize: FontSize.xs }}>Profile and quiz are complete. Open Career AI for matches that use both.</Text>
        )}
        {upcomingActions.map((a) => (
          <TouchableOpacity key={a.title} style={[styles.quick, { backgroundColor: c.surface2 }]} onPress={() => onNavigate(a.tab)}>
            <Text style={{ color: c.text, fontWeight: FontWeight.bold, fontSize: FontSize.xs, flex: 1 }}>{a.title}</Text>
            <ChevronRight size={16} color={c.muted} />
          </TouchableOpacity>
        ))}
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center:      { flex: 1, alignItems: 'center', justifyContent: 'center' },
  scroll:      { padding: Spacing.lg, paddingBottom: 100 },
  block:       { marginBottom: Spacing.lg },
  h1:          { fontFamily: Fonts.display, fontSize: FontSize['2xl'], fontWeight: FontWeight.extrabold, marginTop: 2, marginBottom: 4 },
  heroButtons: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, marginTop: Spacing.md },
  btnSolid:    { backgroundColor: Colors.primary, paddingHorizontal: Spacing.lg, paddingVertical: 10, borderRadius: Radius.lg },
  btnSolidText:{ color: '#fff', fontWeight: FontWeight.bold, fontSize: FontSize.sm },
  btnOutline:  { borderWidth: 1, paddingHorizontal: Spacing.lg, paddingVertical: 10, borderRadius: Radius.lg },
  ringBox:     { flexDirection: 'row', alignItems: 'center', gap: Spacing.lg, borderWidth: 1, borderRadius: Radius.xl, padding: Spacing.md, marginTop: Spacing.lg },
  ringPct:     { fontFamily: Fonts.display, fontSize: FontSize['2xl'], fontWeight: FontWeight.extrabold },
  cardTitle:   { fontSize: FontSize.base, fontWeight: FontWeight.bold },
  overline:    { fontSize: 11, fontWeight: FontWeight.bold, letterSpacing: 0.6, marginTop: Spacing.md, marginBottom: 4 },
  checkRow:    { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 3 },
  taskRow:     { padding: Spacing.sm, borderRadius: Radius.md, marginBottom: 4 },
  rowBetween:  { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  link:        { color: Colors.primary, fontSize: FontSize.xs, fontWeight: FontWeight.bold },
  careerItem:  { borderRadius: Radius.lg, padding: Spacing.md, marginTop: Spacing.sm },
  kpiGrid:     { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, marginBottom: Spacing.lg },
  kpi:         { width: '48.5%', borderWidth: 1, borderRadius: Radius.xl, padding: Spacing.md, gap: 2 },
  pill:        { backgroundColor: Colors.primaryLight, paddingHorizontal: 8, paddingVertical: 2, borderRadius: Radius.full },
  pillText:    { color: Colors.primaryHover, fontSize: 11, fontWeight: FontWeight.extrabold },
  inner:       { borderWidth: 1, borderRadius: Radius.lg, padding: Spacing.md, marginTop: Spacing.md },
  bar:         { height: 8, borderRadius: Radius.full, overflow: 'hidden', marginTop: 4 },
  barFill:     { height: 8, borderRadius: Radius.full },
  action:      { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, padding: Spacing.md, borderRadius: Radius.lg, borderWidth: 1, marginBottom: Spacing.sm },
  quick:       { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, padding: Spacing.md, borderRadius: Radius.md, marginTop: Spacing.sm },
});
