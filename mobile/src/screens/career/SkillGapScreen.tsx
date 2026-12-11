import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, ActivityIndicator, Linking, Alert } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useTheme } from '../../context/ThemeContext';
import { Colors, FontSize, FontWeight, Radius, Spacing, Fonts } from '../../utils/theme';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { fetchCareerMatches } from '../../api/careers';
import { SelectField } from '../../components/SelectField';
import { PlanBadge, UpgradeCard, usePlan } from '../../components/Premium';
import { addCareerSkill, fetchCareerGap, fetchProfileSkills, removeCareerSkill, setTargetCareer, takeSkillGapCareer } from '../../api/features';

const LEVELS = ['Beginner', 'Intermediate', 'Advanced'];

export function SkillGapScreen({ onNavigate }: { onNavigate?: (route: string) => void }) {
  const { dark, colors: c } = useTheme();
  const { plan, isPremium } = usePlan();
  const [matches, setMatches] = useState<any[]>([]);
  const [careerId, setCareerId] = useState('');
  const [gap, setGap] = useState<any>(null);
  const [skills, setSkills] = useState<any[]>([]);
  const [newSkill, setNewSkill] = useState('');
  const [newLevel, setNewLevel] = useState('Beginner');
  const [loading, setLoading] = useState(true);
  const [gapLoading, setGapLoading] = useState(false);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [limited, setLimited] = useState(false);

  const loadSkills = useCallback(async () => {
    try { setSkills(await fetchProfileSkills()); } catch { setSkills([]); }
  }, []);

  const loadGap = useCallback(async (id: string) => {
    if (!id) return;
    setGapLoading(true);
    try { setGap(await fetchCareerGap(id)); setError(''); }
    catch (e: any) { setGap(null); setError(e?.response?.data?.error || 'Could not load the skill gap.'); }
    finally { setGapLoading(false); }
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const result = await fetchCareerMatches('balanced');
        const rows = result.matches || [];
        setMatches(rows);
        setLimited(Boolean(result.limited));
        const wanted = takeSkillGapCareer();
        const target = rows.find((m: any) => m.title === result.profile?.targetCareer);
        const first = rows.find((m: any) => m.id === wanted) || target || rows[0];
        setCareerId(first?.id || '');
      } catch (e: any) {
        setError(e?.response?.data?.error || 'Could not load careers.');
      } finally { setLoading(false); }
    })();
    void loadSkills();
  }, [loadSkills]);

  useEffect(() => { void loadGap(careerId); }, [careerId, loadGap]);

  const addSkill = async (name: string, level = 'Intermediate') => {
    const n = name.trim();
    if (n.length < 2) return;
    setBusy(n);
    try {
      await addCareerSkill(n, level);
      await loadSkills();
      await loadGap(careerId);
      setNewSkill('');
    } catch (e: any) { setError(e?.response?.data?.error || 'Could not add skill.'); }
    finally { setBusy(''); }
  };

  const removeSkill = async (name: string) => {
    setBusy(name);
    try { await removeCareerSkill(name); await loadSkills(); await loadGap(careerId); }
    catch (e: any) { setError(e?.response?.data?.error || 'Could not remove skill.'); }
    finally { setBusy(''); }
  };

  const setTarget = async () => {
    setBusy('target');
    try { await setTargetCareer(careerId); setGap((g: any) => ({ ...g, isTarget: true })); }
    catch (e: any) { Alert.alert('Target career', e?.response?.data?.error || 'Could not save.'); }
    finally { setBusy(''); }
  };

  if (loading) return <View style={[styles.center, { backgroundColor: c.bg }]}><ActivityIndicator color={Colors.primary} /></View>;

  return (
    <ScrollView style={[styles.container, { backgroundColor: c.bg }]} contentContainerStyle={styles.content}>
      <Animated.View entering={FadeInDown.duration(350)} style={styles.header}>
        <Text style={styles.eyebrow}>SKILL GAP</Text>
        <Text style={[styles.title, { color: c.text }]}>Skill Gap</Text>
        <Text style={[styles.subtitle, { color: c.muted }]}>See which skills a career needs, mark what you already know and plan the rest.</Text>
        <PlanBadge plan={plan} />
      </Animated.View>

      {!!error && <Text style={{ color: Colors.danger }}>{error}</Text>}
      {matches.length === 0 ? (
        <Card dark={dark} elevated style={[styles.card, { alignItems: 'center' }]}>
          <Text style={[styles.cardTitle, { color: c.text }]}>No careers available yet</Text>
          <Text style={{ color: c.muted, fontSize: FontSize.xs, textAlign: 'center' }}>An admin adds careers from Admin → Content → Careers.</Text>
        </Card>
      ) : (
        <SelectField label="Career" value={careerId} onChange={setCareerId}
          options={matches.map((m) => ({ value: m.id, label: `${m.title} — ${m.matchScore}% match` }))} />
      )}
      {limited && (
        <Text style={[styles.subtitle, { color: c.muted }]}>Free plan: skill gap for your top 3 matches. <Text onPress={() => onNavigate?.('pricing')} style={{ color: Colors.primary, fontWeight: FontWeight.bold }}>Premium</Text> unlocks every career.</Text>
      )}

      {gapLoading && !gap ? <ActivityIndicator color={Colors.primary} /> : gap && (
        <Card dark={dark} elevated style={styles.card}>
          <View style={styles.scoreRow}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.cardTitle, { color: c.text }]}>Skill readiness</Text>
              <Text style={[styles.scoreDesc, { color: c.muted }]}>How many required skills you already have</Text>
            </View>
            <View style={[styles.scoreCircle, { backgroundColor: Colors.primary + '25' }]}>
              <Text style={[styles.scoreNumber, { color: Colors.primary }]}>{gap.readiness ?? 0}%</Text>
            </View>
          </View>
          {gap.isTarget
            ? <Text style={{ color: Colors.warning, fontWeight: FontWeight.bold, fontSize: FontSize.sm }}>★ Your target career</Text>
            : <Button title="Set as my target" onPress={setTarget} disabled={busy === 'target'} loading={busy === 'target'} />}
          <Button title="Back to Career AI" variant="outline" onPress={() => onNavigate?.('career')} />

          <Text style={[styles.sectionHeading, { color: Colors.success }]}>You have ({(gap.have || []).length})</Text>
          {!(gap.have || []).length && <Text style={{ color: c.muted, fontSize: FontSize.xs }}>None yet. Tick the skills you already know.</Text>}
          {(gap.have || []).map((s: string) => (
            <View key={s} style={[styles.skillRow, { backgroundColor: c.surface2 }]}>
              <Text style={[styles.skillName, { color: c.text }]}>{s}</Text>
              <Text style={{ color: Colors.success, fontWeight: FontWeight.bold }}>Have</Text>
            </View>
          ))}
          <Text style={[styles.sectionHeading, { color: Colors.warning }]}>To build ({(gap.missing || []).length})</Text>
          {!(gap.missing || []).length && <Text style={{ color: c.muted, fontSize: FontSize.xs }}>You have every key skill for this career.</Text>}
          {(gap.missing || []).map((s: string) => (
            <View key={s} style={[styles.skillRow, { backgroundColor: c.surface2 }]}>
              <Text style={[styles.skillName, { color: c.text }]}>{s}</Text>
              <TouchableOpacity onPress={() => addSkill(s)} disabled={!!busy}>{busy === s ? <ActivityIndicator size="small" color={Colors.primary} /> : <Text style={{ color: Colors.primary, fontWeight: FontWeight.bold }}>✓ I have this</Text>}</TouchableOpacity>
            </View>
          ))}
        </Card>
      )}

      {gap?.missing?.length > 0 && (
        <Card dark={dark} elevated style={styles.card}>
          <Text style={[styles.cardTitle, { color: c.text }]}>Learning plan</Text>
          {gap.learningPlan.map((item: any, i: number) => (
            <View key={item.skill || i} style={{ gap: 6 }}>
              <Text style={[styles.skillName, { color: c.text }]}>{i + 1}. {item.skill}</Text>
              {(item.courses || []).map((course: any) => (
                <TouchableOpacity key={course.id || course.title} onPress={() => course.url && Linking.openURL(course.url)} style={[styles.skillRow, { backgroundColor: c.surface2 }]}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.skillName, { color: c.text }]}>{course.title}</Text>
                    <Text style={{ color: c.muted, fontSize: FontSize.xs }}>{[course.provider, course.duration, course.format, course.pricePkr === 0 ? 'Free' : course.pricePkr ? `Rs ${Number(course.pricePkr).toLocaleString('en-PK')}` : null].filter(Boolean).join(' · ')}</Text>
                  </View>
                  {!!course.url && <Text style={{ color: Colors.primary }}>Open</Text>}
                </TouchableOpacity>
              ))}
              {!(item.courses || []).length && (
                <Text style={{ color: c.muted, fontSize: FontSize.xs }}>No course listed for this skill yet. <Text onPress={() => onNavigate?.('courses')} style={{ color: Colors.primary, fontWeight: FontWeight.bold }}>Browse courses</Text></Text>
              )}
            </View>
          ))}
          {gap.lockedSkills > 0 && (
            <UpgradeCard title={`${gap.lockedSkills} more skill${gap.lockedSkills > 1 ? 's' : ''} in your plan`} text="Premium shows the full learning plan for every skill and career." onUpgrade={() => onNavigate?.('pricing')} />
          )}
        </Card>
      )}

      <Card dark={dark} elevated style={styles.card}>
        <Text style={[styles.cardTitle, { color: c.text }]}>My skills</Text>
        <Text style={{ color: c.muted, fontSize: FontSize.xs }}>Saved to your profile and used by Career AI.</Text>
        <TextInput value={newSkill} onChangeText={setNewSkill} placeholder="e.g. Python, Biology, Public speaking" maxLength={80} accessibilityLabel="Skill name" placeholderTextColor={c.muted} style={[styles.input, { color: c.text, borderColor: c.border }]} />
        <View style={styles.chipRow}>
          {LEVELS.map((level) => (
            <TouchableOpacity key={level} onPress={() => setNewLevel(level)} style={[styles.chip, { backgroundColor: newLevel === level ? Colors.primary : c.surface2 }]}>
              <Text style={[styles.chipText, { color: newLevel === level ? '#06110d' : c.text }]}>{level}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <Button title="Add" onPress={() => addSkill(newSkill, newLevel)} disabled={newSkill.trim().length < 2 || !!busy} />
        {skills.length === 0 && <Text style={{ color: c.muted, fontSize: FontSize.xs }}>No skills yet.</Text>}
        {skills.map((s) => (
          <View key={s.name} style={[styles.skillRow, { backgroundColor: c.surface2 }]}>
            <Text style={[styles.skillName, { color: c.text }]}>{s.name}{s.level ? ` · ${s.level}` : ''}</Text>
            <TouchableOpacity onPress={() => removeSkill(s.name)} disabled={busy === s.name} accessibilityLabel={`Remove ${s.name}`}>{busy === s.name ? <ActivityIndicator size="small" color={Colors.danger} /> : <Text style={{ color: Colors.danger, fontWeight: FontWeight.bold }}>✕</Text>}</TouchableOpacity>
          </View>
        ))}
        {!isPremium && !!plan && <Text style={{ color: c.muted, fontSize: FontSize.xs }}>Free plan: learning plan for the first 3 missing skills.</Text>}
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  container: { flex: 1 },
  content: { padding: Spacing['2xl'], paddingBottom: 60, gap: Spacing.lg },
  header: { gap: Spacing.xs },
  eyebrow: { color: Colors.primary, fontSize: FontSize.xs, letterSpacing: 1.2, fontWeight: FontWeight.extrabold },
  title: { fontFamily: Fonts.display, fontSize: FontSize['3xl'], fontWeight: FontWeight.extrabold },
  subtitle: { fontSize: FontSize.sm, lineHeight: 20 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.xs },
  chip: { paddingHorizontal: Spacing.md, paddingVertical: 6, borderRadius: Radius.md },
  chipText: { fontSize: FontSize.xs, fontWeight: FontWeight.bold },
  card: { padding: Spacing.xl, borderRadius: Radius['2xl'], gap: Spacing.sm },
  scoreRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardTitle: { fontSize: FontSize.base, fontWeight: FontWeight.bold },
  scoreDesc: { fontSize: FontSize.xs },
  scoreCircle: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  scoreNumber: { fontSize: FontSize.lg, fontWeight: FontWeight.extrabold },
  sectionHeading: { fontSize: FontSize.sm, fontWeight: FontWeight.bold, marginTop: Spacing.xs },
  skillRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: Spacing.md, borderRadius: Radius.lg },
  skillName: { fontSize: FontSize.sm, fontWeight: FontWeight.bold, flex: 1 },
  input: { borderWidth: 1, borderRadius: Radius.md, padding: Spacing.md },
});
