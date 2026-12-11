/**
 * My Pathway — same layout and content as the website's PathwayTab.jsx:
 * the saved class with a Change button (full class form), the class guide
 * (focus, exams, options, tips, official sources), tools and class history.
 */
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Linking, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { CalendarClock, ExternalLink, Pencil, X } from 'lucide-react-native';
import { useTheme } from '../../context/ThemeContext';
import { Colors, FontSize, FontWeight, Radius, Spacing, Fonts } from '../../utils/theme';
import { Card } from '../../components/Card';
import { ClassHistory } from '../../components/ClassHistory';
import { EducationLevelForm } from '../../components/EducationLevelForm';
import { fetchProfile } from '../../api/careers';
import { LEVEL_BY_ID, normalizeStream } from '../../config/access';
import { LEVEL_GUIDES } from '../../config/levelGuides';
import { labelOf, toolsForLevel } from '../../config/navigation';
import { useLanguage } from '../../context/LanguageContext';
import { useLiveRefresh } from '../../utils/liveData';

const nice = (iso?: string | null) => (iso
  ? new Date(`${String(iso).slice(0, 10)}T00:00:00Z`).toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
  : '');

export function PathwayScreen({ onNavigate }: { onNavigate?: (route: string) => void }) {
  const { dark, colors: c } = useTheme();
  const { language } = useLanguage();
  const ur = language === 'ur';
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);

  const load = useCallback(async () => {
    try {
      const p = await fetchProfile();
      setProfile(p);
      if (!p?.education?.level) setEditing(true);
    } catch { setProfile(null); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);
  useLiveRefresh(load);

  const edu = profile?.education ?? null;
  const level: string | null = edu?.level || null;
  const guide = level ? LEVEL_GUIDES[level] : null;
  const tools = toolsForLevel(level);
  const levelName = (id?: string | null) => {
    const l = id ? LEVEL_BY_ID[id] : null;
    return l ? (ur ? l.labelUr : l.label) : '';
  };
  const stream = edu?.stream || profile?.preferredStream;
  const institution = edu?.institution || profile?.institution;

  if (loading) return <View style={[styles.center, { backgroundColor: c.bg }]}><ActivityIndicator color={Colors.primary} /></View>;

  const bullets = (items: string[], dot: string = Colors.primary) => items.map((item) => (
    <View key={item} style={styles.bulletRow}>
      <View style={[styles.dot, { backgroundColor: dot }]} />
      <Text style={{ color: c.text, fontSize: FontSize.sm, lineHeight: 20, flex: 1 }}>{item}</Text>
    </View>
  ));

  return (
    <ScrollView style={{ backgroundColor: c.bg }} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text style={[styles.title, { color: c.text }]}>{ur ? 'میرا راستہ' : 'My Pathway'}</Text>
      <Text style={[styles.summary, { color: c.muted }]}>
        {ur ? 'آپ کی جماعت کے مطابق رہنمائی اور ٹولز۔' : 'Guidance and tools matched to your class in the Pakistani education system.'}
      </Text>

      <Card dark={dark} elevated style={styles.card}>
        {editing ? (
          <View style={{ gap: Spacing.md }}>
            <View style={styles.rowBetween}>
              <Text style={[styles.cardTitle, { color: c.text, flex: 1 }]}>{level ? 'Change your class / level' : 'Tell us your class to personalise NexStep'}</Text>
              {!!level && (
                <TouchableOpacity onPress={() => setEditing(false)} accessibilityLabel="Cancel" style={{ padding: 4 }}>
                  <X size={18} color={c.muted} />
                </TouchableOpacity>
              )}
            </View>
            <EducationLevelForm
              initialLevel={level}
              initialStream={normalizeStream(stream)}
              initialInstitution={institution}
              onSaved={() => { setEditing(false); load(); }}
            />
          </View>
        ) : (
          <View style={{ gap: 4 }}>
            <Text style={{ color: c.text, fontSize: FontSize.lg, fontWeight: FontWeight.bold }}>
              {levelName(level)}{stream ? <Text style={{ color: c.muted, fontWeight: FontWeight.normal }}>{` · ${normalizeStream(stream)}`}</Text> : null}
            </Text>
            {!!institution && <Text style={{ color: c.muted, fontSize: FontSize.sm }}>{institution}</Text>}
            {edu?.nextLevel && edu?.promotionDate ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <CalendarClock size={15} color={c.muted} />
                <Text style={{ color: c.muted, fontSize: FontSize.sm, flex: 1 }}>
                  Moves to {levelName(edu.nextLevel)} on {nice(edu.promotionDate)}{edu.customPromotionDate ? ' (your date)' : ''}
                </Text>
              </View>
            ) : (
              <Text style={{ color: c.muted, fontSize: FontSize.sm }}>Final level</Text>
            )}
            {!!edu?.needsStream && <Text style={{ color: Colors.warning, fontSize: FontSize.sm }}>Choose your group for this level to get better recommendations.</Text>}
            <TouchableOpacity onPress={() => setEditing(true)} style={[styles.changeBtn, { borderColor: c.border }]} accessibilityRole="button">
              <Pencil size={15} color={c.text} />
              <Text style={{ color: c.text, fontWeight: FontWeight.semibold, fontSize: FontSize.sm }}>Change</Text>
            </TouchableOpacity>
          </View>
        )}
      </Card>

      {guide && (
        <>
          <View style={[styles.guideBox, { backgroundColor: dark ? 'rgba(16,185,129,0.12)' : '#ecfdf5', borderColor: dark ? 'rgba(16,185,129,0.3)' : '#d1fae5' }]}>
            <Text style={{ color: dark ? '#a7f3d0' : '#064e3b', fontWeight: FontWeight.bold, fontSize: FontSize.base }}>{guide.title}</Text>
            <Text style={{ color: dark ? '#a7f3d0' : '#0e4f3c', fontSize: FontSize.sm, marginTop: 4, lineHeight: 20 }}>{guide.summary}</Text>
          </View>

          <Card dark={dark} style={styles.card}>
            <Text style={[styles.cardTitle, { color: c.text }]}>Focus this year</Text>
            {bullets(guide.focus)}
          </Card>

          <Card dark={dark} style={styles.card}>
            <Text style={[styles.cardTitle, { color: c.text }]}>Exams & tests to know</Text>
            {guide.exams.length === 0
              ? <Text style={{ color: c.muted, fontSize: FontSize.sm }}>No board exam this year — focus on choosing your Matric group.</Text>
              : bullets(guide.exams)}
          </Card>

          <Card dark={dark} style={styles.card}>
            <Text style={[styles.cardTitle, { color: c.text }]}>Your options next</Text>
            {guide.options.map((o) => (
              <View key={o.title} style={[styles.option, { borderColor: c.border }]}>
                <Text style={{ color: c.text, fontWeight: FontWeight.semibold }}>{o.title}</Text>
                <Text style={{ color: c.muted, fontSize: FontSize.sm, marginTop: 2 }}>{o.leadsTo}</Text>
                {!!o.needs && <Text style={{ color: c.muted, fontSize: FontSize.xs, marginTop: 6 }}><Text style={{ fontWeight: FontWeight.bold }}>Requires:</Text> {o.needs}</Text>}
              </View>
            ))}
          </Card>

          <Card dark={dark} style={styles.card}>
            <Text style={[styles.cardTitle, { color: c.text }]}>Good to know</Text>
            {bullets(guide.tips, Colors.warning)}
          </Card>

          <Card dark={dark} style={styles.card}>
            <Text style={[styles.cardTitle, { color: c.text }]}>Official sources</Text>
            {guide.sources.map((s) => (
              <TouchableOpacity key={s.url} onPress={() => Linking.openURL(s.url)} style={styles.sourceRow} accessibilityRole="link">
                <Text style={{ color: Colors.primary, fontSize: FontSize.sm, flexShrink: 1 }}>{s.name}</Text>
                <ExternalLink size={13} color={Colors.primary} />
              </TouchableOpacity>
            ))}
            <Text style={{ color: c.muted, fontSize: FontSize.xs, marginTop: Spacing.sm }}>Dates, fees and merit change every year — always confirm on the official website.</Text>
          </Card>

          {tools.length > 0 && (
            <Card dark={dark} style={styles.card}>
              <Text style={[styles.cardTitle, { color: c.text }]}>Tools for your level</Text>
              {tools.map((tool) => (
                <TouchableOpacity key={tool.id} onPress={() => onNavigate?.(tool.id)} style={styles.tool} accessibilityRole="button">
                  <View style={[styles.toolIcon, { backgroundColor: c.surface2 }]}><tool.icon size={17} color={c.muted} /></View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: c.text, fontWeight: FontWeight.semibold, fontSize: FontSize.sm }}>{labelOf(tool, language)}</Text>
                    <Text numberOfLines={1} style={{ color: c.muted, fontSize: FontSize.xs }}>{tool.desc}</Text>
                  </View>
                </TouchableOpacity>
              ))}
            </Card>
          )}

          <ClassHistory language={language} refreshKey={level} />
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center:    { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content:   { padding: Spacing.lg, paddingBottom: 80, gap: Spacing.md },
  title:     { fontFamily: Fonts.display, fontSize: FontSize['2xl'], fontWeight: FontWeight.extrabold },
  summary:   { fontSize: FontSize.sm, lineHeight: 20 },
  card:      { gap: Spacing.xs },
  cardTitle: { fontSize: FontSize.base, fontWeight: FontWeight.bold, marginBottom: 4 },
  rowBetween:{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  changeBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', borderWidth: 1, borderRadius: Radius.lg, paddingHorizontal: Spacing.md, paddingVertical: 8, marginTop: Spacing.sm },
  guideBox:  { borderWidth: 1, borderRadius: Radius.xl, padding: Spacing.lg },
  bulletRow: { flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
  dot:       { width: 6, height: 6, borderRadius: 3, marginTop: 8 },
  option:    { borderWidth: 1, borderRadius: Radius.lg, padding: Spacing.md, marginTop: Spacing.xs },
  sourceRow: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 4 },
  tool:      { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingVertical: 8 },
  toolIcon:  { width: 36, height: 36, borderRadius: Radius.md, alignItems: 'center', justifyContent: 'center' },
});
