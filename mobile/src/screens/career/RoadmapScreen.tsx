/**
 * Career Roadmap — same layout, wording and templates as the website's CareerRoadmapTab.jsx:
 * header with phase progress and readiness ring, track picker, reset confirmation,
 * Timeline / Checklist / Overview views, focus-now task and next-milestone estimate.
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import {
  AlertTriangle, ArrowRight, Award, BookOpen, Briefcase, Calendar, CheckCircle2, CheckSquare, ChevronDown, ChevronRight, Clock, Compass,
  Flag, GraduationCap, ListChecks, Map as MapIcon, PartyPopper, Rocket, RotateCcw, School, Sparkles, Square, Target, TrendingUp, Zap,
} from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import { fetchProfile, fetchRoadmap } from '../../api/careers';
import { resetRoadmap, saveRoadmap } from '../../api/features';
import { ProgressRing } from '../../components/ProgressRing';
import { computeRoadmapProgress, getDefaultMilestonesForCareer, getRoadmapCareerOptions, type RoadmapMilestone } from '../../config/roadmapTemplates';
import { useTheme } from '../../context/ThemeContext';
import { Colors, FontSize, FontWeight, Radius, Spacing, Fonts } from '../../utils/theme';

type Cat = { label: string; color: string; bg: string; border: string; icon: LucideIcon };
const CATEGORY_CONFIG: Record<string, Cat> = {
  foundation:   { label: 'Foundation',        color: '#3f6f65', bg: '#eef3f2', border: '#bfdbfe', icon: School },
  intermediate: { label: 'Intermediate',      color: '#179068', bg: '#ecfdf5', border: '#a7f3d0', icon: BookOpen },
  prep:         { label: 'University Prep',   color: '#85506a', bg: '#eef3f2', border: '#bfdbfe', icon: Target },
  university:   { label: 'University Degree', color: '#e3a03a', bg: '#fcf6ea', border: '#fde68a', icon: GraduationCap },
  professional: { label: 'Career Launch',     color: '#14b8a6', bg: '#ecfdf5', border: '#a7f3d0', icon: Rocket },
};
const CATEGORY_ORDER = ['foundation', 'intermediate', 'prep', 'university', 'professional'];
const VIEW_TABS = [
  { id: 'timeline', label: 'Timeline view' },
  { id: 'checklist', label: 'Checklist view' },
  { id: 'overview', label: 'Overview stats' },
] as const;
type View_ = typeof VIEW_TABS[number]['id'];

function categorizeMilestone(m: RoadmapMilestone) {
  const t = (m.title || '').toLowerCase();
  if (t.includes('matric') || t.includes('o-level') || t.includes('foundation') || t.includes('grade 9') || t.includes('grade 10')) return 'foundation';
  if (t.includes('fsc') || t.includes('ics') || t.includes('intermediate') || t.includes('grade 11') || t.includes('grade 12')) return 'intermediate';
  if (t.includes('entry test') || t.includes('mdcat') || t.includes('admission') || t.includes('prep')) return 'prep';
  if (t.includes('university') || t.includes('mbbs') || t.includes('bs ') || t.includes('degree') || t.includes('enrollment') || t.includes('clinical')) return 'university';
  return 'professional';
}

function getTemplateSuggestion(profile: any): { id: string; label: string; desc: string; icon: LucideIcon } {
  const target = (profile?.targetCareer || '').toLowerCase();
  const stream = (profile?.preferredStream || '').toLowerCase();
  if (target.includes('med') || target.includes('doctor') || target.includes('mbbs') || target.includes('surg') || stream.includes('pre-med')) {
    return { id: 'car-2', label: 'Pre-Medical Roadmap', desc: 'MBBS journey: FSc Pre-Medical → MDCAT → Medical College → House Job → FCPS/MS', icon: GraduationCap };
  }
  if (target.includes('engin') || target.includes('civil') || target.includes('mech') || target.includes('electr') || stream.includes('pre-eng')) {
    return { id: 'car-1', label: 'Engineering Roadmap', desc: 'Engineering path: FSc Pre-Engineering → Entry Test → University → Internship → P.Eng', icon: Briefcase };
  }
  if (target.includes('soft') || target.includes('comput') || target.includes('ai') || target.includes('data') || target.includes('cyber') || target.includes('cs') || stream.includes('ics')) {
    return { id: 'car-1', label: 'CS / Software Engineering Roadmap', desc: 'Tech career: ICS → NET/NTS → BS CS/SE → Projects → Software / AI / Data Engineer role', icon: Rocket };
  }
  return { id: 'default', label: 'General Career Pathway', desc: 'Flexible roadmap: Foundation → Skill Building → Education → Career Entry', icon: Compass };
}

function Bar({ pct, color, h = 8 }: { pct: number; color: string; h?: number }) {
  const { colors: c } = useTheme();
  return (
    <View style={{ height: h, borderRadius: h, backgroundColor: c.surface2, overflow: 'hidden' }}>
      <View style={{ height: '100%', width: `${Math.max(0, Math.min(100, pct))}%`, backgroundColor: color }} />
    </View>
  );
}

export function RoadmapScreen({ onNavigate }: { onNavigate?: (route: string) => void }) {
  const { dark, colors: c } = useTheme();
  const [profile, setProfile] = useState<any>(null);
  const [milestones, setMilestones] = useState<RoadmapMilestone[]>([]);
  const [selectedCareerId, setSelectedCareerId] = useState('car-1');
  const [activeView, setActiveView] = useState<View_>('timeline');
  const [confirmReset, setConfirmReset] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');
  const careerOptions = useMemo(() => getRoadmapCareerOptions(), []);

  useEffect(() => {
    (async () => {
      const [saved, p] = await Promise.all([fetchRoadmap().catch(() => null), fetchProfile().catch(() => null)]);
      setProfile(p);
      if (saved?.milestones?.length) {
        setSelectedCareerId(saved.selectedCareerId ?? 'car-1');
        setMilestones(saved.milestones as RoadmapMilestone[]);
      }
      setLoaded(true);
    })();
  }, []);

  /** Every change is saved to the server, the same as the website. */
  const persist = useCallback((careerId: string, next: RoadmapMilestone[]) => {
    setSelectedCareerId(careerId);
    setMilestones(next);
    saveRoadmap({ selectedCareerId: careerId, milestones: next }).then(() => setError('')).catch(() => setError('Could not save your roadmap. Check your connection.'));
  }, []);

  const progress = useMemo(() => computeRoadmapProgress(milestones), [milestones]);
  const categorized = useMemo(() => milestones.map((m) => ({ ...m, category: categorizeMilestone(m) })), [milestones]);
  const perCategory = useMemo(() => {
    const map: Record<string, number> = {};
    for (const cat of CATEGORY_ORDER) {
      let done = 0; let total = 0;
      for (const m of categorized.filter((x) => x.category === cat)) { done += m.tasks.filter((t) => t.done).length; total += m.tasks.length; }
      map[cat] = total > 0 ? Math.round((done / total) * 100) : 0;
    }
    return map;
  }, [categorized]);
  const nextMilestone = categorized.find((m) => m.tasks.some((t) => !t.done));
  const nextTask = nextMilestone ? { milestone: nextMilestone, task: nextMilestone.tasks.find((t) => !t.done)! } : null;
  const estimate = useMemo(() => {
    const cur = milestones.find((m) => m.status === 'current');
    if (!cur) return null;
    const remaining = cur.tasks.length - cur.tasks.filter((t) => t.done).length;
    if (remaining === 0) return null;
    const weeks = Math.ceil(remaining * 1.5);
    if (weeks >= 4) return `~${Math.ceil(weeks / 4)} month${weeks >= 8 ? 's' : ''}`;
    return `~${weeks} week${weeks > 1 ? 's' : ''}`;
  }, [milestones]);

  const toggleTask = (milestoneId: RoadmapMilestone['id'], taskId: string) => {
    const next = milestones.map((m) => {
      if (m.id !== milestoneId) return m;
      const tasks = m.tasks.map((t) => (t.id === taskId ? { ...t, done: !t.done } : t));
      const allDone = tasks.every((t) => t.done);
      let status = m.status;
      if (allDone && m.status !== 'completed') status = 'completed';
      else if (!allDone && m.status === 'completed') status = 'current';
      return { ...m, tasks, status };
    });
    persist(selectedCareerId, next);
  };
  const generate = (careerId: string) => persist(careerId, getDefaultMilestonesForCareer(careerId));
  const doReset = async () => {
    setConfirmReset(false);
    setMilestones([]);
    try { await resetRoadmap(); } catch { setError('Could not reset your roadmap. Check your connection.'); }
  };

  const trackLabel = careerOptions.find((o) => o.id === selectedCareerId)?.label ?? 'Career Pathway';
  const card = [styles.card, { backgroundColor: c.surface, borderColor: c.border }];
  const catOf = (k: string) => CATEGORY_CONFIG[k] ?? CATEGORY_CONFIG.professional;
  const tint = (cat: Cat, key: 'bg' | 'border') => (dark ? cat.color + (key === 'bg' ? '1f' : '55') : cat[key]);

  if (!loaded) return <View style={[styles.center, { backgroundColor: c.bg }]}><ActivityIndicator color={Colors.primary} /></View>;

  if (milestones.length === 0) {
    const sug = getTemplateSuggestion(profile);
    return (
      <ScrollView style={{ backgroundColor: c.bg }} contentContainerStyle={styles.content}>
        <View style={styles.hero}>
          <View style={styles.heroIcon}><MapIcon size={36} color="#020617" /></View>
          <Text style={[styles.heroTitle, { color: '#4cc497', textAlign: 'center' }]}>Start Your Career Roadmap</Text>
          <Text style={{ color: '#cbd5e1', fontSize: FontSize.sm, textAlign: 'center', lineHeight: 20 }}>A personalized step-by-step journey from where you are today to your dream career. Track milestones, complete tasks, and watch your progress grow.</Text>
        </View>
        <View style={card}>
          <View style={styles.rowGap}>
            <View style={[styles.iconBox, { backgroundColor: Colors.primary + '26' }]}><sug.icon size={22} color={Colors.primary} /></View>
            <View><Text style={[styles.h3, { color: c.text }]}>Suggested for You</Text><Text style={{ color: c.muted, fontSize: FontSize.xs }}>Based on your profile</Text></View>
          </View>
          <Text style={{ color: c.text, fontWeight: FontWeight.extrabold }}>{sug.label}</Text>
          <Text style={{ color: c.muted, fontSize: FontSize.xs, lineHeight: 18 }}>{sug.desc}</Text>
          <TouchableOpacity onPress={() => generate(sug.id)} style={styles.primaryBtn} accessibilityLabel={`Generate ${sug.label}`}>
            <Sparkles size={15} color="#020617" /><Text style={styles.primaryText}>Generate This Roadmap</Text><ArrowRight size={15} color="#020617" />
          </TouchableOpacity>
        </View>
        <View style={card}>
          <View style={styles.rowGap}>
            <View style={[styles.iconBox, { backgroundColor: c.surface2 }]}><ListChecks size={22} color={c.muted} /></View>
            <View><Text style={[styles.h3, { color: c.text }]}>Browse Roadmaps</Text><Text style={{ color: c.muted, fontSize: FontSize.xs }}>Choose any track</Text></View>
          </View>
          {careerOptions.map((opt) => (
            <TouchableOpacity key={opt.id} onPress={() => generate(opt.id)} style={[styles.option, { borderColor: c.border }]} accessibilityLabel={`Browse ${opt.label} roadmap`}>
              <Text style={{ color: c.text, fontSize: FontSize.sm, fontWeight: FontWeight.semibold, flex: 1 }}>{opt.label}</Text>
              <ChevronRight size={16} color={c.muted} />
            </TouchableOpacity>
          ))}
        </View>
        {!!error && <Text style={{ color: Colors.danger, fontSize: FontSize.sm }}>{error}</Text>}
      </ScrollView>
    );
  }

  const TaskButton = ({ m, task, cat }: { m: RoadmapMilestone; task: RoadmapMilestone['tasks'][number]; cat: Cat }) => (
    <TouchableOpacity onPress={() => toggleTask(m.id, task.id)} accessibilityRole="checkbox" accessibilityState={{ checked: task.done }}
      accessibilityLabel={`${task.done ? 'Mark incomplete:' : 'Mark complete:'} ${task.text}`}
      style={[styles.task, { backgroundColor: task.done ? tint(cat, 'bg') : c.surface, borderColor: task.done ? tint(cat, 'border') : c.border }]}>
      {task.done ? <CheckSquare size={19} color={cat.color} /> : <Square size={19} color={c.border} />}
      <Text style={{ flex: 1, fontSize: FontSize.xs, fontWeight: FontWeight.medium, lineHeight: 18, color: task.done ? c.muted : c.text, textDecorationLine: task.done ? 'line-through' : 'none' }}>{task.text}</Text>
    </TouchableOpacity>
  );

  return (
    <ScrollView style={{ backgroundColor: c.bg }} contentContainerStyle={styles.content}>
      <Modal visible={confirmReset} transparent animationType="fade" onRequestClose={() => setConfirmReset(false)}>
        <View style={styles.backdrop}>
          <View style={[styles.modal, { backgroundColor: c.surface }]} accessibilityViewIsModal>
            <View style={styles.rowGap}>
              <View style={[styles.iconBox, { backgroundColor: '#fbf0ec' }]}><AlertTriangle size={20} color="#9c4430" /></View>
              <Text style={[styles.h3, { color: c.text, flex: 1 }]}>Reset Roadmap Progress?</Text>
            </View>
            <Text style={{ color: c.muted, fontSize: FontSize.sm, lineHeight: 20 }}>This action will permanently clear all milestones and completed tasks for your current roadmap. This cannot be undone.</Text>
            <View style={[styles.rowGap, styles.warnBox]}>
              <RotateCcw size={16} color="#9c4430" />
              <View><Text style={{ color: '#7f3829', fontWeight: FontWeight.bold, fontSize: FontSize.xs }}>Irreversible</Text><Text style={{ color: '#7f3829', fontSize: FontSize.xs }}>All saved progress will be lost</Text></View>
            </View>
            <View style={{ flexDirection: 'row', gap: Spacing.sm }}>
              <TouchableOpacity onPress={() => setConfirmReset(false)} style={[styles.ghostBtn, { borderColor: c.border, flex: 1 }]}><Text style={{ color: c.text, fontWeight: FontWeight.semibold }}>Cancel</Text></TouchableOpacity>
              <TouchableOpacity onPress={() => void doReset()} style={[styles.dangerBtn, { flex: 1 }]}><Text style={{ color: '#fff', fontWeight: FontWeight.bold, fontSize: FontSize.sm }}>Yes, Reset Everything</Text></TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <View style={styles.hero}>
        <View style={styles.rowGap}>
          <View style={styles.heroIconSm}><MapIcon size={26} color="#020617" /></View>
          <View style={{ flex: 1 }}>
            <Text style={styles.heroTitle}>Career Roadmap</Text>
            <Text style={{ color: '#94a3b8', fontSize: FontSize.sm, marginTop: 2 }}>
              {profile?.targetCareer ? <>Your guided path to becoming a <Text style={{ color: '#4cc497', fontWeight: FontWeight.semibold }}>{profile.targetCareer}</Text></> : 'Track your journey from foundation to career launch'}
            </Text>
          </View>
        </View>
        <View style={[styles.rowGap, { flexWrap: 'wrap' }]}>
          <View style={styles.heroPill}><Calendar size={12} color="#4cc497" /><Text style={styles.heroPillText}>{progress.doneTasks}/{progress.totalTasks} tasks</Text></View>
          <View style={styles.rowGap}><View style={styles.liveDot} /><Text style={{ color: '#5d6a63', fontSize: 11, fontWeight: FontWeight.medium }}>Auto-saved</Text></View>
        </View>
        <View style={[styles.rowGap, { gap: Spacing.lg }]}>
          <ProgressRing value={progress.pct} size={104} stroke={10} color={Colors.primary} trackColor="rgba(255,255,255,0.1)">
            <Text style={{ color: '#fff', fontSize: 22, fontWeight: FontWeight.extrabold }}>{progress.pct}<Text style={{ fontSize: 13, color: '#94a3b8' }}>%</Text></Text>
            <Text style={{ color: '#94a3b8', fontSize: 10, fontWeight: FontWeight.bold, letterSpacing: 1 }}>READY</Text>
          </ProgressRing>
          <View style={{ flex: 1, gap: 6 }}>
            <Text style={styles.heroOverline}>OVERALL PROGRESS</Text>
            <View style={{ height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.1)', overflow: 'hidden' }}><View style={{ height: '100%', width: `${progress.pct}%`, backgroundColor: Colors.primary }} /></View>
            <Text style={{ color: '#fff', fontWeight: FontWeight.extrabold }}>{progress.completedMilestones}<Text style={{ color: '#94a3b8', fontSize: 11, fontWeight: FontWeight.normal }}> / {progress.totalMilestones}</Text></Text>
            <Text style={styles.heroOverline}>MILESTONES</Text>
          </View>
        </View>
        <View style={[styles.rowGap, { gap: Spacing.sm }]}>
          <TouchableOpacity onPress={() => setPickerOpen((o) => !o)} accessibilityState={{ expanded: pickerOpen }} style={[styles.heroBtn, { flex: 1, justifyContent: 'space-between' }]}>
            <Text numberOfLines={1} style={{ color: '#e4dccd', fontWeight: FontWeight.bold, fontSize: FontSize.xs, flex: 1 }}>{selectedCareerId === 'default' ? 'General Career Pathway' : trackLabel}</Text>
            <ChevronDown size={14} color="#e4dccd" style={{ transform: [{ rotate: pickerOpen ? '180deg' : '0deg' }] }} />
          </TouchableOpacity>
          <TouchableOpacity onPress={() => setConfirmReset(true)} accessibilityLabel="Reset roadmap progress" style={styles.heroBtn}><RotateCcw size={16} color="#94a3b8" /></TouchableOpacity>
        </View>
        {pickerOpen && (
          <View style={[styles.picker, { backgroundColor: c.surface }]}>
            {[...careerOptions, { id: 'default', label: 'General Career Pathway' }].map((opt) => {
              const on = selectedCareerId === opt.id;
              return (
                <TouchableOpacity key={opt.id} onPress={() => { setPickerOpen(false); generate(opt.id); }} accessibilityState={{ selected: on }}
                  style={[styles.pickerRow, on && { backgroundColor: Colors.primary + '18' }]}>
                  <Text style={{ color: on ? '#0d6349' : c.text, fontSize: FontSize.xs, fontWeight: FontWeight.semibold, flex: 1 }}>{opt.label}</Text>
                  {on && <CheckCircle2 size={14} color="#0d6349" />}
                </TouchableOpacity>
              );
            })}
          </View>
        )}
        <View style={{ borderTopWidth: 1, borderColor: 'rgba(255,255,255,0.1)', paddingTop: Spacing.md, gap: 6 }}>
          <Text style={styles.heroOverline}>PROGRESS BY PHASE</Text>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {CATEGORY_ORDER.map((k) => (
              <View key={k} style={styles.phaseCell}>
                <ProgressRing value={perCategory[k] ?? 0} size={40} stroke={5} color={CATEGORY_CONFIG[k].color} trackColor="rgba(255,255,255,0.12)" />
                <Text style={{ color: '#94a3b8', fontSize: 10, fontWeight: FontWeight.bold, textAlign: 'center' }}>{CATEGORY_CONFIG[k].label}</Text>
                <Text style={{ color: CATEGORY_CONFIG[k].color, fontSize: 11, fontWeight: FontWeight.extrabold }}>{perCategory[k] ?? 0}%</Text>
              </View>
            ))}
          </View>
        </View>
        <View style={styles.tabs} accessibilityRole="tablist">
          {VIEW_TABS.map((t) => {
            const on = activeView === t.id;
            return (
              <TouchableOpacity key={t.id} onPress={() => setActiveView(t.id)} accessibilityRole="tab" accessibilityState={{ selected: on }} style={[styles.tab, on && { backgroundColor: Colors.primary }]}>
                <Text style={{ color: on ? '#020617' : '#94a3b8', fontSize: 11, fontWeight: FontWeight.bold }}>{t.label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
      {!!error && <Text style={{ color: Colors.danger, fontSize: FontSize.sm }}>{error}</Text>}

      {activeView === 'timeline' && (
        <>
          {categorized.map((m) => {
            const cat = catOf(m.category);
            const done = m.tasks.filter((t) => t.done).length;
            const pct = m.tasks.length ? Math.round((done / m.tasks.length) * 100) : 0;
            return (
              <View key={String(m.id)} style={[styles.card, { backgroundColor: c.surface, borderColor: m.status === 'current' ? Colors.primary + '66' : c.border, borderWidth: m.status === 'current' ? 2 : 1, padding: 0, overflow: 'hidden' }]}>
                <View style={[styles.catHead, { backgroundColor: tint(cat, 'bg'), borderColor: c.border }]}>
                  <View style={styles.rowGap}>
                    <View style={[styles.catIcon, { backgroundColor: cat.color }]}><cat.icon size={13} color="#fff" /></View>
                    <Text style={{ color: cat.color, fontSize: 11, fontWeight: FontWeight.extrabold, letterSpacing: 0.6 }}>{cat.label.toUpperCase()}</Text>
                  </View>
                  <View style={styles.rowGap}>
                    <Text style={{ color: c.muted, fontSize: 11, fontWeight: FontWeight.bold }}>{done}/{m.tasks.length}</Text>
                    <Text style={[styles.status, m.status === 'completed' ? { backgroundColor: '#d1fae5', color: '#0d6349' } : m.status === 'current' ? { backgroundColor: '#f8e9c9', color: '#a96c15' } : { backgroundColor: c.surface2, color: c.muted }]}>{m.status === 'current' ? 'Active' : m.status}</Text>
                  </View>
                </View>
                <View style={{ padding: Spacing.lg, gap: Spacing.md }}>
                  <View style={{ gap: 3 }}>
                    <Text style={[styles.h3, { color: c.text }]}>{m.title}</Text>
                    <View style={styles.rowGap}><Clock size={12} color={c.muted} /><Text style={{ color: c.muted, fontSize: FontSize.xs, fontWeight: FontWeight.medium }}>{m.period}</Text></View>
                  </View>
                  <View style={{ gap: 5 }}>
                    <View style={styles.rowBetween}><Text style={{ color: c.muted, fontSize: 11, fontWeight: FontWeight.bold }}>Progress</Text><Text style={{ color: cat.color, fontSize: 11, fontWeight: FontWeight.bold }}>{pct}%</Text></View>
                    <Bar pct={pct} color={cat.color} />
                  </View>
                  <Text style={[styles.overline, { color: c.muted }]}>ACTION ITEMS</Text>
                  {m.tasks.map((task) => <TaskButton key={task.id} m={m} task={task} cat={cat} />)}
                  {m.status === 'completed' && (
                    <View style={[styles.rowGap, styles.doneBox]}><Award size={16} color="#0e4f3c" /><Text style={{ color: '#0e4f3c', fontSize: FontSize.xs, fontWeight: FontWeight.bold, flex: 1 }}>Milestone completed — excellent progress!</Text></View>
                  )}
                </View>
              </View>
            );
          })}

          <View style={card}>
            <View style={styles.rowGap}>
              <View style={[styles.iconBoxSm, { backgroundColor: Colors.primary + '26' }]}><Target size={17} color={Colors.primary} /></View>
              <View style={{ flex: 1 }}><Text style={[styles.h4, { color: c.text }]}>Roadmap Progress</Text><Text numberOfLines={1} style={{ color: c.muted, fontSize: 11 }}>{trackLabel}</Text></View>
            </View>
            <View style={styles.rowBetween}><Text style={{ color: c.muted, fontSize: FontSize.xs, fontWeight: FontWeight.bold }}>Overall</Text><Text style={{ color: Colors.primary, fontWeight: FontWeight.extrabold }}>{progress.pct}%</Text></View>
            <Bar pct={progress.pct} color={Colors.primary} h={10} />
            <View style={{ flexDirection: 'row', gap: Spacing.sm }}>
              {[[progress.completedMilestones, 'DONE'], [progress.totalMilestones, 'TOTAL']].map(([v, l]) => (
                <View key={String(l)} style={[styles.statBox, { backgroundColor: c.surface2, borderColor: c.border }]}>
                  <Text style={{ color: c.text, fontSize: FontSize.lg, fontWeight: FontWeight.extrabold }}>{v}</Text>
                  <Text style={{ color: c.muted, fontSize: 11, fontWeight: FontWeight.bold }}>{l}</Text>
                </View>
              ))}
            </View>
          </View>

          <View style={card}>
            <View style={styles.rowGap}><TrendingUp size={16} color="#e3a03a" /><Text style={[styles.h4, { color: c.text }]}>Milestones Breakdown</Text></View>
            {categorized.map((m) => {
              const cat = catOf(m.category);
              const pct = m.tasks.length ? Math.round((m.tasks.filter((t) => t.done).length / m.tasks.length) * 100) : 0;
              return (
                <View key={String(m.id)} style={{ gap: 5 }}>
                  <View style={styles.rowGap}>
                    <View style={[styles.dot, { backgroundColor: cat.color }]} />
                    <Text numberOfLines={1} style={{ color: c.text, fontSize: 11, fontWeight: FontWeight.semibold, flex: 1 }}>{m.title}</Text>
                    <Text style={{ color: c.muted, fontSize: 11, fontWeight: FontWeight.extrabold }}>{pct}%</Text>
                  </View>
                  <View style={{ paddingLeft: 16 }}><Bar pct={pct} color={cat.color} h={4} /></View>
                </View>
              );
            })}
          </View>

          {nextTask && (
            <View style={[styles.card, { backgroundColor: c.surface, borderColor: '#fcd34d', borderWidth: 2 }]}>
              <View style={[styles.rowGap, styles.focusPill]}><Zap size={12} color="#a96c15" /><Text style={{ color: '#a96c15', fontSize: 11, fontWeight: FontWeight.extrabold, letterSpacing: 0.6 }}>FOCUS NOW</Text></View>
              <Text style={[styles.overline, { color: c.muted }]}>{nextTask.milestone.title.toUpperCase()}</Text>
              <Text style={{ color: c.text, fontWeight: FontWeight.bold, fontSize: FontSize.sm }}>{nextTask.task.text}</Text>
              <TouchableOpacity onPress={() => toggleTask(nextTask.milestone.id, nextTask.task.id)} style={styles.amberBtn}>
                <CheckCircle2 size={14} color="#020617" /><Text style={{ color: '#020617', fontWeight: FontWeight.extrabold, fontSize: FontSize.xs }}>Mark as Complete</Text>
              </TouchableOpacity>
            </View>
          )}

          {estimate && (
            <View style={card}>
              <View style={styles.rowGap}><Clock size={16} color={Colors.primary} /><Text style={[styles.h4, { color: c.text }]}>Next Milestone</Text></View>
              <Text style={{ color: c.muted, fontSize: FontSize.xs, lineHeight: 18 }}>At your current pace, approximately <Text style={{ color: Colors.primary, fontWeight: FontWeight.bold }}>{estimate}</Text> to complete the active milestone tasks.</Text>
            </View>
          )}

          {progress.pct === 100 && (
            <View style={[styles.card, { backgroundColor: dark ? 'rgba(16,185,129,0.12)' : '#ecfdf5', borderColor: '#a7f3d0' }]}>
              <GraduationCap size={26} color="#0d6349" />
              <Text style={{ color: c.text, fontWeight: FontWeight.extrabold }}>Roadmap Complete!</Text>
              <Text style={{ color: c.muted, fontSize: FontSize.xs }}>Prepare for your next step with our AI mock interview.</Text>
              <TouchableOpacity onPress={() => onNavigate?.('mockInterview')} style={styles.primaryBtn}><Sparkles size={14} color="#020617" /><Text style={styles.primaryText}>Practice Interview</Text><ArrowRight size={14} color="#020617" /></TouchableOpacity>
            </View>
          )}
        </>
      )}

      {activeView === 'checklist' && (
        <View style={card}>
          <View style={styles.rowGap}>
            <View style={[styles.iconBoxSm, { backgroundColor: Colors.primary + '26' }]}><ListChecks size={20} color={Colors.primary} /></View>
            <View><Text style={[styles.h3, { color: c.text, fontSize: FontSize.lg }]}>Master Checklist</Text><Text style={{ color: c.muted, fontSize: FontSize.xs }}>{progress.doneTasks} of {progress.totalTasks} tasks complete</Text></View>
          </View>
          <View style={styles.rowBetween}><Text style={{ color: c.muted, fontSize: 11, fontWeight: FontWeight.bold }}>Total Progress</Text><Text style={{ color: Colors.primary, fontSize: 11, fontWeight: FontWeight.bold }}>{progress.pct}%</Text></View>
          <Bar pct={progress.pct} color={Colors.primary} h={10} />
          <Text style={[styles.overline, { color: c.muted }]}>BY PHASE</Text>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {CATEGORY_ORDER.map((k) => {
              const cat = CATEGORY_CONFIG[k];
              return (
                <View key={k} style={[styles.phaseBox, { backgroundColor: tint(cat, 'bg'), borderColor: tint(cat, 'border') }]}>
                  <View style={[styles.catIcon, { backgroundColor: cat.color }]}><cat.icon size={13} color="#fff" /></View>
                  <Text style={{ color: c.text, fontSize: 9, fontWeight: FontWeight.bold, textAlign: 'center' }}>{cat.label.toUpperCase()}</Text>
                  <Text style={{ color: cat.color, fontSize: FontSize.sm, fontWeight: FontWeight.extrabold }}>{perCategory[k] ?? 0}%</Text>
                </View>
              );
            })}
          </View>
          {categorized.map((m) => {
            const cat = catOf(m.category);
            const done = m.tasks.filter((t) => t.done).length;
            return (
              <View key={String(m.id)} style={[styles.checkGroup, { backgroundColor: tint(cat, 'bg'), borderColor: tint(cat, 'border') }]}>
                <View style={styles.rowGap}>
                  <View style={[styles.iconBoxSm, { backgroundColor: cat.color }]}><cat.icon size={17} color="#fff" /></View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: c.text, fontWeight: FontWeight.bold, fontSize: FontSize.sm }}>{m.title}</Text>
                    <Text style={{ color: c.muted, fontSize: 11 }}>{m.period} · {done}/{m.tasks.length} tasks</Text>
                  </View>
                  {done === m.tasks.length && <View style={[styles.rowGap, styles.donePill]}><CheckCircle2 size={12} color="#0d6349" /><Text style={{ color: '#0d6349', fontSize: 11, fontWeight: FontWeight.extrabold }}>Done</Text></View>}
                </View>
                <Bar pct={m.tasks.length ? Math.round((done / m.tasks.length) * 100) : 0} color={cat.color} h={6} />
                {m.tasks.map((task) => <TaskButton key={task.id} m={m} task={task} cat={cat} />)}
              </View>
            );
          })}
        </View>
      )}

      {activeView === 'overview' && (
        <>
          <View style={[card, { alignItems: 'center' }]}>
            <ProgressRing value={progress.pct} size={150} stroke={13} color={Colors.primary} trackColor={c.surface2}>
              <Text style={{ color: c.text, fontSize: 34, fontWeight: FontWeight.extrabold }}>{progress.pct}<Text style={{ fontSize: 18, color: c.muted }}>%</Text></Text>
              <Text style={{ color: c.muted, fontSize: 11, fontWeight: FontWeight.bold, letterSpacing: 1 }}>COMPLETE</Text>
            </ProgressRing>
            <Text style={{ color: c.text, fontSize: FontSize.xl, fontWeight: FontWeight.extrabold, textAlign: 'center' }}>{trackLabel}</Text>
            {!!profile?.targetCareer && <Text style={{ color: c.muted, fontSize: FontSize.sm }}>Target role: <Text style={{ color: Colors.primary, fontWeight: FontWeight.semibold }}>{profile.targetCareer}</Text></Text>}
            <View style={styles.statGrid}>
              {([
                ['TOTAL TASKS', progress.totalTasks, c.text, ListChecks],
                ['COMPLETED', progress.doneTasks, '#0f7a58', CheckCircle2],
                ['REMAINING', progress.totalTasks - progress.doneTasks, '#c9861f', Clock],
                ['MILESTONES', `${progress.completedMilestones}/${progress.totalMilestones}`, '#2f5a51', Flag],
              ] as [string, string | number, string, LucideIcon][]).map(([l, v, col, Icon]) => (
                <View key={l} style={[styles.statCell, { backgroundColor: c.surface2, borderColor: c.border }]}>
                  <View style={styles.rowGap}><Icon size={13} color={col} /><Text style={{ color: c.muted, fontSize: 10, fontWeight: FontWeight.bold }}>{l}</Text></View>
                  <Text style={{ color: col, fontSize: FontSize.xl, fontWeight: FontWeight.extrabold }}>{v}</Text>
                </View>
              ))}
            </View>
          </View>

          <View style={card}>
            <View style={styles.rowBetween}>
              <View style={styles.rowGap}><Sparkles size={16} color="#3f6f65" /><Text style={[styles.h4, { color: c.text }]}>Phase Progress Rings</Text></View>
              <Text style={{ color: c.muted, fontSize: 10, fontWeight: FontWeight.bold }}>5-PHASE ROADMAP</Text>
            </View>
            <View style={styles.statGrid}>
              {CATEGORY_ORDER.map((k) => {
                const cat = CATEGORY_CONFIG[k];
                return (
                  <View key={k} style={[styles.statCell, { alignItems: 'center', backgroundColor: tint(cat, 'bg'), borderColor: tint(cat, 'border') }]}>
                    <ProgressRing value={perCategory[k] ?? 0} size={64} stroke={7} color={cat.color} trackColor={c.surface2}>
                      <Text style={{ color: cat.color, fontSize: FontSize.xs, fontWeight: FontWeight.extrabold }}>{perCategory[k] ?? 0}%</Text>
                    </ProgressRing>
                    <Text style={{ color: c.text, fontSize: 11, fontWeight: FontWeight.extrabold }}>{cat.label.toUpperCase()}</Text>
                  </View>
                );
              })}
            </View>
          </View>

          <View style={card}>
            <View style={styles.rowGap}><TrendingUp size={16} color={Colors.primary} /><Text style={[styles.h4, { color: c.text }]}>Milestone Progression</Text></View>
            {categorized.map((m) => {
              const cat = catOf(m.category);
              const done = m.tasks.filter((t) => t.done).length;
              const pct = m.tasks.length ? Math.round((done / m.tasks.length) * 100) : 0;
              return (
                <View key={String(m.id)} style={{ gap: 6 }}>
                  <View style={styles.rowBetween}>
                    <View style={[styles.rowGap, { flex: 1 }]}><View style={[styles.dot, { backgroundColor: cat.color, width: 10, height: 10 }]} /><Text numberOfLines={1} style={{ color: c.text, fontSize: FontSize.xs, fontWeight: FontWeight.bold, flex: 1 }}>{m.title}</Text></View>
                    <Text style={{ color: c.muted, fontSize: 11, fontWeight: FontWeight.bold }}>{done}/{m.tasks.length} <Text style={{ color: cat.color }}>{pct}%</Text></Text>
                  </View>
                  <Bar pct={pct} color={cat.color} h={6} />
                </View>
              );
            })}
          </View>

          <View style={card}>
            <View style={styles.rowGap}><Sparkles size={16} color="#e3a03a" /><Text style={[styles.h4, { color: c.text }]}>Next Recommended Step</Text></View>
            {nextTask ? (
              <>
                <View style={[styles.checkGroup, { backgroundColor: tint(catOf(nextTask.milestone.category), 'bg'), borderColor: tint(catOf(nextTask.milestone.category), 'border') }]}>
                  <Text style={[styles.overline, { color: c.muted }]}>{nextTask.milestone.title.toUpperCase()}</Text>
                  <Text style={{ color: c.text, fontWeight: FontWeight.bold, fontSize: FontSize.sm }}>{nextTask.task.text}</Text>
                </View>
                <TouchableOpacity onPress={() => toggleTask(nextTask.milestone.id, nextTask.task.id)} style={styles.primaryBtn}><CheckCircle2 size={15} color="#020617" /><Text style={styles.primaryText}>Complete This Task</Text></TouchableOpacity>
              </>
            ) : (
              <View style={{ alignItems: 'center', gap: 6, paddingVertical: Spacing.lg }}>
                <PartyPopper size={28} color="#0d6349" />
                <Text style={{ color: '#0f7a58', fontWeight: FontWeight.bold }}>All tasks complete!</Text>
                <Text style={{ color: c.muted, fontSize: FontSize.xs }}>You&apos;re fully prepared for your career journey.</Text>
              </View>
            )}
          </View>

          <View style={card}>
            <View style={styles.rowGap}><Flag size={16} color="#3f6f65" /><Text style={[styles.h4, { color: c.text }]}>Milestone Status</Text></View>
            {([['completed', 'Completed', '#179068'], ['current', 'In Progress', '#e3a03a'], ['upcoming', 'Upcoming', '#94a3b8']] as const).map(([s, label, col]) => (
              <View key={s} style={[styles.rowBetween, styles.statusRow, { borderColor: col + '55', backgroundColor: col + '14' }]}>
                <View style={styles.rowGap}><View style={[styles.dot, { backgroundColor: col, width: 10, height: 10 }]} /><Text style={{ color: c.text, fontSize: FontSize.xs, fontWeight: FontWeight.bold }}>{label}</Text></View>
                <Text style={{ color: c.text, fontWeight: FontWeight.extrabold }}>{milestones.filter((m) => m.status === s).length}</Text>
              </View>
            ))}
          </View>

          {progress.pct < 100 && progress.upcomingTasks.length > 0 && (
            <View style={card}>
              <View style={styles.rowGap}><Target size={16} color="#3f6f65" /><Text style={[styles.h4, { color: c.text }]}>Upcoming Tasks</Text></View>
              {progress.upcomingTasks.slice(0, 5).map((t, i) => (
                <View key={t.id} style={[styles.rowGap, { alignItems: 'flex-start' }]}>
                  <View style={styles.num}><Text style={{ color: '#264940', fontSize: 11, fontWeight: FontWeight.extrabold }}>{i + 1}</Text></View>
                  <Text style={{ color: c.muted, fontSize: FontSize.xs, fontWeight: FontWeight.medium, flex: 1, lineHeight: 18 }}>{t.text}</Text>
                </View>
              ))}
              <TouchableOpacity onPress={() => onNavigate?.('skillGap')} style={styles.rowGap}>
                <TrendingUp size={14} color="#0f7a58" /><Text style={{ color: '#0f7a58', fontSize: FontSize.xs, fontWeight: FontWeight.bold }}>View Skill Gap Analysis</Text><ChevronRight size={14} color="#0f7a58" />
              </TouchableOpacity>
            </View>
          )}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center:      { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content:     { padding: Spacing.lg, paddingBottom: 100, gap: Spacing.md },
  hero:        { backgroundColor: '#12201a', borderRadius: 24, padding: Spacing.lg, gap: Spacing.md, borderWidth: 1, borderColor: '#1e293b' },
  heroIcon:    { width: 72, height: 72, borderRadius: 22, backgroundColor: Colors.primary, alignItems: 'center', justifyContent: 'center', alignSelf: 'center' },
  heroIconSm:  { width: 54, height: 54, borderRadius: 16, backgroundColor: Colors.primary, alignItems: 'center', justifyContent: 'center' },
  heroTitle:   { color: '#fff', fontFamily: Fonts.display, fontSize: FontSize['2xl'], fontWeight: FontWeight.extrabold },
  heroPill:    { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 99, backgroundColor: 'rgba(30,41,59,0.8)', borderWidth: 1, borderColor: '#334155' },
  heroPillText:{ color: '#cbd5e1', fontSize: 11, fontWeight: FontWeight.bold },
  heroOverline:{ color: '#94a3b8', fontSize: 11, fontWeight: FontWeight.bold, letterSpacing: 0.8 },
  heroBtn:     { flexDirection: 'row', alignItems: 'center', gap: 6, height: 40, paddingHorizontal: 12, borderRadius: Radius.lg, borderWidth: 1, borderColor: '#334155' },
  liveDot:     { width: 6, height: 6, borderRadius: 3, backgroundColor: '#4cc497' },
  picker:      { borderRadius: Radius.xl, padding: 6 },
  pickerRow:   { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 10, borderRadius: Radius.lg },
  phaseCell:   { flex: 1, alignItems: 'center', gap: 4, padding: 4, borderRadius: Radius.md, backgroundColor: 'rgba(255,255,255,0.05)' },
  tabs:        { flexDirection: 'row', gap: 4, padding: 4, borderRadius: Radius.xl, backgroundColor: 'rgba(30,41,59,0.5)', borderWidth: 1, borderColor: 'rgba(51,65,85,0.6)' },
  tab:         { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 10, borderRadius: Radius.lg },
  card:        { borderWidth: 1, borderRadius: Radius['2xl'], padding: Spacing.lg, gap: Spacing.md },
  catHead:     { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: Spacing.lg, paddingVertical: 10, borderBottomWidth: 1 },
  catIcon:     { width: 24, height: 24, borderRadius: 7, alignItems: 'center', justifyContent: 'center' },
  status:      { fontSize: 11, fontWeight: FontWeight.bold, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 99, overflow: 'hidden', textTransform: 'capitalize' },
  task:        { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: Radius.lg, borderWidth: 1 },
  doneBox:     { padding: 12, borderRadius: Radius.lg, backgroundColor: '#d1fae5', borderWidth: 1, borderColor: '#a7f3d0' },
  rowGap:      { flexDirection: 'row', alignItems: 'center', gap: 8 },
  rowBetween:  { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  iconBox:     { width: 46, height: 46, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  iconBoxSm:   { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  h3:          { fontSize: FontSize.base, fontWeight: FontWeight.bold },
  h4:          { fontSize: FontSize.sm, fontWeight: FontWeight.bold },
  overline:    { fontSize: 11, fontWeight: FontWeight.extrabold, letterSpacing: 0.6 },
  option:      { flexDirection: 'row', alignItems: 'center', padding: 12, borderRadius: Radius.lg, borderWidth: 1 },
  primaryBtn:  { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 46, borderRadius: Radius.lg, backgroundColor: Colors.primary },
  primaryText: { color: '#020617', fontWeight: FontWeight.extrabold, fontSize: FontSize.sm },
  amberBtn:    { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 42, borderRadius: Radius.lg, backgroundColor: '#e3a03a' },
  ghostBtn:    { height: 44, borderRadius: Radius.lg, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  dangerBtn:   { height: 44, borderRadius: Radius.lg, backgroundColor: '#9c4430', alignItems: 'center', justifyContent: 'center' },
  backdrop:    { flex: 1, backgroundColor: 'rgba(2,6,23,0.6)', justifyContent: 'center', padding: Spacing.lg },
  modal:       { borderRadius: Radius['2xl'], padding: Spacing.xl, gap: Spacing.md },
  warnBox:     { padding: 12, borderRadius: Radius.lg, backgroundColor: '#fbf0ec' },
  statBox:     { flex: 1, alignItems: 'center', padding: 10, borderRadius: Radius.lg, borderWidth: 1 },
  dot:         { width: 8, height: 8, borderRadius: 5 },
  focusPill:   { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 99, backgroundColor: 'rgba(245,158,11,0.2)', gap: 5 },
  phaseBox:    { flex: 1, alignItems: 'center', gap: 4, padding: 6, borderRadius: Radius.lg, borderWidth: 1 },
  checkGroup:  { gap: Spacing.sm, padding: Spacing.md, borderRadius: Radius.xl, borderWidth: 1 },
  donePill:    { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 99, backgroundColor: '#d1fae5', gap: 4 },
  statGrid:    { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, alignSelf: 'stretch' },
  statCell:    { width: '48%', flexGrow: 1, padding: Spacing.md, borderRadius: Radius.xl, borderWidth: 1, gap: 6 },
  statusRow:   { padding: 12, borderRadius: Radius.lg, borderWidth: 1 },
  num:         { width: 20, height: 20, borderRadius: 10, backgroundColor: '#dbe6e3', alignItems: 'center', justifyContent: 'center' },
});
