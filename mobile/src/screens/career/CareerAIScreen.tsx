/**
 * Career AI — same layout, wording and data as the website's CareerAiTab.jsx:
 * careers ranked by the server against interests, group, skills and marks,
 * with the factor breakdown, strengths/gaps, degrees, pathway, target and compare.
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { RouteChip, RouteNote } from '../../components/RouteNote';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import {
  AlertCircle, ArrowRight, CheckCircle2, ChevronDown, Circle, Columns3, GraduationCap, Info, ListChecks,
  RefreshCw, Route, Sparkles, Square, SquareCheck, Star, Target, UserCog, X,
} from 'lucide-react-native';
import { apiClient } from '../../api/client';
import { setSkillGapCareer } from '../../api/features';
import { ProgressRing } from '../../components/ProgressRing';
import { PlanBadge, UpgradeCard, usePlan } from '../../components/Premium';
import { useTheme } from '../../context/ThemeContext';
import { Colors, FontSize, FontWeight, Radius, Spacing, Fonts } from '../../utils/theme';
import { useLiveRefresh } from '../../utils/liveData';

const RIASEC: Record<string, string> = { R: 'Realistic', I: 'Investigative', A: 'Artistic', S: 'Social', E: 'Enterprising', C: 'Conventional' };
type Sort = 'balanced' | 'interest' | 'marks';

function tone(score: number) {
  if (score >= 75) return '#179068';
  if (score >= 55) return '#3f6f65';
  if (score >= 40) return '#e3a03a';
  return '#94a3b8';
}
const errText = (e: any, fallback: string) => e?.response?.data?.error || fallback;

function MatchCard({ m, rank, isTarget, onTarget, onGap, selectable, selected, onSelect, busy }: {
  m: any; rank: number; isTarget: boolean; onTarget: () => void; onGap: () => void;
  selectable: boolean; selected: boolean; onSelect: () => void; busy: boolean;
}) {
  const { colors: c } = useTheme();
  const [open, setOpen] = useState(rank === 1);
  const car = m.career;
  const degrees: string[] = car.degrees || [];
  const salary = Number(car.startingSalaryPkr) || 0;
  return (
    <View style={[styles.card, { backgroundColor: c.surface, borderColor: selected ? Colors.primary : c.border, borderWidth: selected ? 2 : 1 }]}>
      <View style={{ flexDirection: 'row', gap: Spacing.md }}>
        <ProgressRing value={m.score} size={64} stroke={6} color={tone(m.score)} trackColor={c.surface2}>
          <Text style={{ color: tone(m.score), fontWeight: FontWeight.bold, fontSize: FontSize.sm }}>{m.score}%</Text>
        </ProgressRing>
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
            <Text style={{ color: c.muted, fontSize: FontSize.xs, fontWeight: FontWeight.medium }}>#{rank}</Text>
            <Text style={{ color: c.text, fontSize: FontSize.base, fontWeight: FontWeight.semibold }}>{car.title}</Text>
            {isTarget && (
              <View style={styles.targetTag}><Star size={11} color="#0d6349" fill="#0d6349" /><Text style={{ color: '#0d6349', fontSize: FontSize.xs, fontWeight: FontWeight.medium }}>My target</Text></View>
            )}
          </View>
          <Text style={{ color: c.muted, fontSize: FontSize.xs, marginTop: 2 }}>{car.category} · {m.fit} · Interests {car.riasecCode}</Text>
          {m.route ? <View style={{ marginTop: 4 }}><RouteChip kind={m.route.kind} /></View> : null}
          {!!car.description && <Text style={{ color: c.text, fontSize: FontSize.sm, marginTop: 6, lineHeight: 19 }}>{car.description}</Text>}
        </View>
      </View>
      {selectable && (
        <TouchableOpacity onPress={onSelect} style={styles.compareTick} accessibilityRole="checkbox" accessibilityState={{ checked: selected }}>
          {selected ? <SquareCheck size={17} color={Colors.primary} /> : <Square size={17} color={c.muted} />}
          <Text style={{ color: c.text, fontSize: FontSize.xs }}>Compare</Text>
        </TouchableOpacity>
      )}

      <View style={{ gap: Spacing.sm }}>
        {m.route && (m.route.kind === 'bridge' || m.route.kind === 'switch') ? <RouteNote route={m.route} textColor={c.text} mutedColor={c.muted} /> : null}
        {(m.factors || []).map((f: any) => (
          <View key={f.key}>
            <View style={styles.rowBetween}>
              <Text style={{ color: c.text, fontSize: FontSize.xs, fontWeight: FontWeight.medium }}>{f.label}</Text>
              <Text style={{ color: c.muted, fontSize: FontSize.xs }}>{f.score}/{f.max}</Text>
            </View>
            <View style={[styles.bar, { backgroundColor: c.surface2 }]}>
              <View style={{ height: '100%', width: `${(f.score / f.max) * 100}%`, backgroundColor: tone((f.score / f.max) * 100) }} />
            </View>
            <Text style={{ color: c.muted, fontSize: FontSize.xs, marginTop: 3 }}>{f.note}</Text>
          </View>
        ))}
      </View>

      <TouchableOpacity onPress={() => setOpen((o) => !o)} accessibilityState={{ expanded: open }} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <ChevronDown size={16} color={c.text} style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }} />
        <Text style={{ color: c.text, fontSize: FontSize.sm, fontWeight: FontWeight.medium }}>{open ? 'Hide details' : 'Why this career & how to get there'}</Text>
      </TouchableOpacity>
      {open && (
        <View style={{ gap: Spacing.md }}>
          {(m.strengths.length > 0 || m.gaps.length > 0) && (
            <>
              <View style={{ gap: 6 }}>
                <Text style={[styles.overline, { color: '#0d6349' }]}>IN YOUR FAVOUR</Text>
                {m.strengths.length ? m.strengths.map((s: string, i: number) => (
                  <View key={i} style={styles.li}><CheckCircle2 size={15} color={Colors.primary} style={{ marginTop: 2 }} /><Text style={[styles.liText, { color: c.text }]}>{s}</Text></View>
                )) : <Text style={{ color: c.muted, fontSize: FontSize.sm }}>Complete your profile to see your strengths.</Text>}
              </View>
              <View style={{ gap: 6 }}>
                <Text style={[styles.overline, { color: '#a96c15' }]}>TO WORK ON</Text>
                {m.gaps.length ? m.gaps.map((s: string, i: number) => (
                  <View key={i} style={styles.li}><Target size={15} color="#c9861f" style={{ marginTop: 2 }} /><Text style={[styles.liText, { color: c.text }]}>{s}</Text></View>
                )) : <Text style={{ color: c.muted, fontSize: FontSize.sm }}>Nothing major — keep going.</Text>}
              </View>
            </>
          )}
          {degrees.length > 0 && (
            <View style={{ gap: 6 }}>
              <View style={styles.li}><GraduationCap size={13} color={c.muted} /><Text style={[styles.overline, { color: c.muted }]}>DEGREES</Text></View>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {degrees.map((d) => <Text key={d} style={[styles.pill, { backgroundColor: c.surface2, color: c.text }]}>{d}</Text>)}
              </View>
            </View>
          )}
          {!!car.pathway && (
            <View style={{ gap: 6 }}>
              <View style={styles.li}><Route size={13} color={c.muted} /><Text style={[styles.overline, { color: c.muted }]}>PATHWAY</Text></View>
              <Text style={{ color: c.text, fontSize: FontSize.sm, lineHeight: 19 }}>{car.pathway}</Text>
            </View>
          )}
          {(salary > 0 || !!car.demandLevel) && (
            <Text style={{ color: c.muted, fontSize: FontSize.xs }}>
              {car.demandLevel ? `Demand: ${car.demandLevel}` : ''}{car.demandLevel && salary ? ' · ' : ''}{salary ? `Starting salary about Rs ${salary.toLocaleString('en-PK')} / month` : ''}
            </Text>
          )}
        </View>
      )}

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm }}>
        <TouchableOpacity onPress={onGap} style={styles.primaryBtn}><Target size={15} color="#fff" /><Text style={styles.primaryText}>Skill gap</Text></TouchableOpacity>
        {!isTarget && (
          <TouchableOpacity onPress={onTarget} disabled={busy} style={[styles.ghostBtn, { borderColor: c.border, opacity: busy ? 0.5 : 1 }]}>
            {busy ? <ActivityIndicator size="small" color={c.text} /> : <Star size={15} color={c.text} />}
            <Text style={{ color: c.text, fontSize: FontSize.sm, fontWeight: FontWeight.medium }}>Set as my target</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

function CompareTable({ items, onClose }: { items: any[]; onClose: () => void }) {
  const { colors: c } = useTheme();
  const factor = (m: any, k: string) => m.factors.find((x: any) => x.key === k);
  const rows: [string, (m: any) => string][] = [
    ['Match', (m) => `${m.score}%`],
    ...['interests', 'stream', 'skills', 'marks'].map((k) => [factor(items[0], k)?.label || k, (m: any) => { const f = factor(m, k); return f ? `${f.score}/${f.max}` : '—'; }] as [string, (m: any) => string]),
    ['Category', (m) => m.career.category],
    ['Interest code', (m) => m.career.riasecCode],
    ['Usual groups', (m) => (m.career.streams || []).join(', ') || 'Any'],
    ['Degrees', (m) => (m.career.degrees || []).join(', ') || '—'],
    ['Skills you have', (m) => (m.have.length ? m.have.join(', ') : 'None yet')],
    ['Skills to build', (m) => (m.missing.length ? m.missing.join(', ') : 'None')],
  ];
  return (
    <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
      <View style={styles.rowBetween}>
        <Text style={{ color: c.text, fontSize: FontSize.base, fontWeight: FontWeight.semibold }}>Comparison</Text>
        <TouchableOpacity onPress={onClose} accessibilityLabel="Close comparison" style={{ padding: 6 }}><X size={16} color={c.muted} /></TouchableOpacity>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator>
        <View>
          <View style={styles.tr}>
            <View style={styles.th} />
            {items.map((m) => <Text key={m.career.id} style={[styles.td, { color: c.text, fontWeight: FontWeight.semibold }]}>{m.career.title}</Text>)}
          </View>
          {rows.map(([label, fn]) => (
            <View key={label} style={[styles.tr, { borderTopWidth: StyleSheet.hairlineWidth, borderColor: c.border }]}>
              <Text style={[styles.th, { color: c.muted }]}>{label}</Text>
              {items.map((m) => <Text key={m.career.id} style={[styles.td, { color: label === 'Match' ? tone(m.score) : c.text, fontWeight: label === 'Match' ? FontWeight.bold : FontWeight.normal }]}>{fn(m)}</Text>)}
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

export function CareerAIScreen({ onNavigate }: { onNavigate: (r: string) => void }) {
  const { colors: c } = useTheme();
  const { plan, isPremium } = usePlan();
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [sortBy, setSortBy] = useState<Sort>('balanced');
  const [category, setCategory] = useState('all');
  const [selected, setSelected] = useState<string[]>([]);
  const [compare, setCompare] = useState<any[] | null>(null);
  const [busyTarget, setBusyTarget] = useState<string | null>(null);
  const [compareError, setCompareError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data: json } = await apiClient.get('/api/career-ai/matches', { params: { sort: sortBy } });
      setData(json); setError('');
    } catch (e) { setError(errText(e, 'Could not load your matches.')); } finally { setLoading(false); }
  }, [sortBy]);
  useEffect(() => { void load(); }, [load]);
  useLiveRefresh(load);

  const rows: any[] = useMemo(() => data?.data || [], [data]);
  const categories = useMemo(() => ['all', ...new Set(rows.map((m) => m.career.category))], [rows]);
  const shown = rows.filter((m) => category === 'all' || m.career.category === category);
  const p = data?.profile;

  const setTarget = async (careerId: string) => {
    setBusyTarget(careerId);
    try {
      const { data: json } = await apiClient.put('/api/career-ai/target', { careerId });
      setData((d: any) => ({ ...d, profile: { ...d.profile, targetCareer: json.targetCareer } }));
    } catch (e) { setError(errText(e, 'Could not save.')); } finally { setBusyTarget(null); }
  };
  const openGap = (careerId: string) => { setSkillGapCareer(careerId); onNavigate('skillGap'); };
  const runCompare = async () => {
    setCompareError('');
    try {
      const { data: json } = await apiClient.post('/api/career-ai/compare', { ids: selected });
      setCompare(json.data);
    } catch (e) { setCompareError(errText(e, 'Could not compare.')); }
  };
  const toggleSelect = (id: string) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : s.length >= 3 ? s : [...s, id]));

  const profileSteps = p ? [
    { done: !!p.riasec, label: p.riasec ? `Interests: ${String(p.riasec).split('').map((l: string) => RIASEC[l]).join(', ')}` : 'Take the interest quiz', hint: 'Interests count for 35% of each match. Retake the quiz to change this.', action: p.riasec ? 'Retake quiz' : 'Take quiz', tab: 'quiz' },
    { done: !!p.stream || p.level === 'dae', label: p.stream ? `Group: ${p.stream}` : 'Add your group / stream', hint: 'Used to check which careers your group leads to.', action: 'Open settings', tab: 'settings' },
    { done: p.skillsCount > 0, label: p.skillsCount ? `${p.skillsCount} skill${p.skillsCount === 1 ? '' : 's'} in your profile` : 'Add skills you already have', hint: 'Skills you list are matched against each career.', action: 'Add skills', tab: 'skillGap' },
    { done: !!p.hasMarks, label: p.hasMarks ? 'Marks added' : 'Add your Matric / Inter marks', hint: 'Marks show how competitive your admissions will be.', action: 'Open settings', tab: 'settings' },
  ] : [];
  const completed = profileSteps.filter((s) => s.done).length;
  const chip = (on: boolean, dark = false) => [styles.chip, { backgroundColor: on ? (dark ? c.text : Colors.primaryHover) : c.surface2 }];
  const chipText = (on: boolean, dark = false) => ({ color: on ? (dark ? c.bg : '#fff') : c.muted, fontSize: FontSize.xs, fontWeight: FontWeight.medium });

  return (
    <ScrollView style={{ backgroundColor: c.bg }} contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={false} onRefresh={() => void load()} tintColor={Colors.primary} />}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Sparkles size={22} color={Colors.primary} />
        <Text style={[styles.title, { color: c.text }]}>Career AI</Text>
      </View>
      <Text style={{ color: c.muted, fontSize: FontSize.sm, lineHeight: 20 }}>
        {sortBy === 'interest'
          ? 'A different set of careers chosen from your interest quiz — not the marks list.'
          : sortBy === 'marks'
            ? 'A different set of careers chosen from your marks, grades and group — not the interest list.'
            : 'Careers ranked against your interests, group, skills and marks.'}
      </Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: Spacing.sm }}>
        <PlanBadge plan={plan} />
        <TouchableOpacity onPress={() => void load()} disabled={loading} style={[styles.ghostBtn, { borderColor: c.border }]}>
          {loading ? <ActivityIndicator size="small" color={c.text} /> : <RefreshCw size={15} color={c.text} />}
          <Text style={{ color: c.text, fontSize: FontSize.sm, fontWeight: FontWeight.medium }}>Refresh</Text>
        </TouchableOpacity>
      </View>

      {!!error && (
        <View style={styles.errorBox} accessibilityRole="alert">
          <AlertCircle size={15} color="#7f3829" /><Text style={{ color: '#7f3829', fontSize: FontSize.sm, flex: 1 }}>{error}</Text>
        </View>
      )}

      {!data ? (!error && (
        <View style={styles.loading}><ActivityIndicator color={c.muted} /><Text style={{ color: c.muted, fontSize: FontSize.sm }}>Calculating your matches…</Text></View>
      )) : (
        <>
          {completed < profileSteps.length && (
            <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
              <View style={styles.rowBetween}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><UserCog size={15} color={c.text} /><Text style={{ color: c.text, fontSize: FontSize.sm, fontWeight: FontWeight.semibold }}>Improve your matches</Text></View>
                <Text style={{ color: c.muted, fontSize: FontSize.xs }}>{completed} of {profileSteps.length} done</Text>
              </View>
              {profileSteps.map((s) => (
                <View key={s.label} style={{ flexDirection: 'row', gap: Spacing.md, alignItems: 'flex-start' }}>
                  {s.done ? <CheckCircle2 size={19} color={Colors.primary} /> : <Circle size={19} color={c.border} />}
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: c.text, fontSize: FontSize.sm, fontWeight: s.done ? FontWeight.normal : FontWeight.medium }}>{s.label}</Text>
                    {!s.done && <Text style={{ color: c.muted, fontSize: FontSize.xs, marginTop: 2 }}>{s.hint}</Text>}
                  </View>
                  {!s.done && <TouchableOpacity onPress={() => onNavigate(s.tab)}><Text style={{ color: '#0d6349', fontSize: FontSize.xs, fontWeight: FontWeight.medium }}>{s.action}</Text></TouchableOpacity>}
                </View>
              ))}
            </View>
          )}

          {data.total === 0 ? (
            <View style={[styles.empty, { borderColor: c.border }]}>
              <ListChecks size={30} color={c.border} />
              <Text style={{ color: c.text, fontSize: FontSize.sm, fontWeight: FontWeight.medium, marginTop: 6 }}>No careers available yet</Text>
              <Text style={{ color: c.muted, fontSize: FontSize.xs }}>An admin adds careers from Admin → Content → Careers.</Text>
            </View>
          ) : (
            <>
              <View style={styles.chips} accessibilityLabel="Rank careers by">
                {([['balanced', 'Both'], ['interest', 'By interest'], ['marks', 'By marks']] as [Sort, string][]).map(([id, label]) => (
                  <TouchableOpacity key={id} onPress={() => setSortBy(id)} accessibilityState={{ selected: sortBy === id }} style={chip(sortBy === id)}>
                    <Text style={chipText(sortBy === id)}>{label}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <View style={styles.chips}>
                {categories.map((cat) => (
                  <TouchableOpacity key={cat} onPress={() => setCategory(cat)} accessibilityState={{ selected: category === cat }} style={chip(category === cat, true)}>
                    <Text style={chipText(category === cat, true)}>{cat === 'all' ? 'All' : cat}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              {isPremium && (
                <TouchableOpacity onPress={() => void runCompare()} disabled={selected.length < 2} style={[styles.ghostBtn, { borderColor: c.border, alignSelf: 'flex-start', opacity: selected.length < 2 ? 0.5 : 1 }]}>
                  <Columns3 size={15} color={c.text} /><Text style={{ color: c.text, fontSize: FontSize.sm, fontWeight: FontWeight.medium }}>Compare {selected.length ? `(${selected.length})` : ''}</Text>
                </TouchableOpacity>
              )}
              {isPremium && selected.length < 2 && (
                <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}><Info size={13} color={c.muted} /><Text style={{ color: c.muted, fontSize: FontSize.xs, flex: 1 }}>Tick “Compare” on two or three careers to see them side by side.</Text></View>
              )}
              {!!compareError && <Text style={{ color: Colors.danger, fontSize: FontSize.sm }}>{compareError}</Text>}
              {compare && <CompareTable items={compare} onClose={() => setCompare(null)} />}

              {shown.map((m) => (
                <MatchCard key={m.career.id} m={m} rank={rows.indexOf(m) + 1}
                  isTarget={p?.targetCareer === m.career.title}
                  onTarget={() => void setTarget(m.career.id)} busy={busyTarget === m.career.id}
                  onGap={() => openGap(m.career.id)}
                  selectable={isPremium} selected={selected.includes(m.career.id)} onSelect={() => toggleSelect(m.career.id)} />
              ))}

              {data.limited && (
                <UpgradeCard
                  title={`${data.total - rows.length} more careers matched your profile`}
                  text="Premium shows every match, lets you compare careers side by side and unlocks the full skill plan."
                  onUpgrade={() => onNavigate('pricing')} />
              )}
              {!isPremium && !data.limited && (
                <TouchableOpacity onPress={() => onNavigate('pricing')} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Text style={{ color: '#0d6349', fontSize: FontSize.sm, fontWeight: FontWeight.medium }}>Compare careers with Premium</Text><ArrowRight size={15} color="#0d6349" />
                </TouchableOpacity>
              )}
            </>
          )}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content:    { padding: Spacing.lg, paddingBottom: 100, gap: Spacing.md },
  title:      { fontFamily: Fonts.display, fontSize: FontSize['2xl'], fontWeight: FontWeight.semibold },
  card:       { borderWidth: 1, borderRadius: Radius['2xl'], padding: Spacing.lg, gap: Spacing.md },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  bar:        { height: 6, borderRadius: 3, overflow: 'hidden', marginTop: 4 },
  targetTag:  { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 6, paddingVertical: 2, borderRadius: Radius.md, backgroundColor: '#ecfdf5' },
  compareTick:{ flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start' },
  overline:   { fontSize: FontSize.xs, fontWeight: FontWeight.semibold, letterSpacing: 0.5 },
  li:         { flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
  liText:     { fontSize: FontSize.sm, flex: 1, lineHeight: 19 },
  pill:       { paddingHorizontal: 8, paddingVertical: 4, borderRadius: Radius.lg, fontSize: FontSize.xs, overflow: 'hidden' },
  primaryBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 38, paddingHorizontal: 14, borderRadius: Radius.lg, backgroundColor: Colors.primaryHover },
  primaryText:{ color: '#fff', fontSize: FontSize.sm, fontWeight: FontWeight.medium },
  ghostBtn:   { flexDirection: 'row', alignItems: 'center', gap: 6, height: 38, paddingHorizontal: 14, borderRadius: Radius.lg, borderWidth: 1 },
  errorBox:   { flexDirection: 'row', gap: 8, padding: Spacing.md, borderRadius: Radius.lg, backgroundColor: '#fbf0ec' },
  loading:    { paddingVertical: 60, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8 },
  empty:      { borderWidth: 1, borderStyle: 'dashed', borderRadius: Radius['2xl'], paddingVertical: 50, alignItems: 'center', gap: 2 },
  chips:      { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip:       { height: 32, paddingHorizontal: 12, borderRadius: Radius.lg, justifyContent: 'center' },
  tr:         { flexDirection: 'row' },
  th:         { width: 110, paddingVertical: 8, paddingRight: 8, fontSize: FontSize.xs, fontWeight: FontWeight.medium },
  td:         { width: 160, paddingVertical: 8, paddingHorizontal: 8, fontSize: FontSize.sm },
});
