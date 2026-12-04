/**
 * Degree → Career — the mobile version of the website's tabs/DegreeCareerTab.jsx.
 * Same careers (config/careersData.ts), the same "For students already in a degree" panel,
 * the same comparison tool and the same directory cards.
 */
import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Linking } from 'react-native';
import { Briefcase, BookOpen, ArrowRightLeft, Grid, Search, GraduationCap, TrendingUp, DollarSign } from 'lucide-react-native';
import { fetchProfile } from '../../api/careers';
import { useTheme } from '../../context/ThemeContext';
import { useLanguage } from '../../context/LanguageContext';
import { FontSize, FontWeight, Radius, Spacing } from '../../utils/theme';
import { SampleDataNotice } from '../../components/SelectField';
import { CAREERS_DATA, type Career } from '../../config/careersData';
import { CareerComparisonScreen } from './CareerComparisonScreen';

const GREEN = '#059669';

// Same lists as the website (and the backend's /api/degree-outcomes).
const FREE_CERTS = [
  { provider: 'DigiSkills.pk', title: 'Freelancing, digital marketing, graphic design', url: 'https://digiskills.pk' },
  { provider: 'Google Career Certificates', title: 'Data Analytics, IT Support, UX, Project Management', url: 'https://grow.google/certificates/' },
  { provider: 'Coursera', title: 'Audit a course in your field for free', url: 'https://www.coursera.org' },
];
const GENERAL_POSTGRAD = [
  { degree: 'MS / MPhil', test: 'GAT General (often 50%) or university test', note: 'Same field as your bachelor degree; HEC indigenous scholarships available', career: 'Any degree' },
  { degree: 'MBA', test: 'University test or GAT', note: 'Management pivot after any degree, usually with work experience', career: 'Any degree' },
  { degree: 'LLM', test: 'University test / GAT', note: 'For LLB graduates moving into specialised law or academia', career: 'Law graduates' },
];

function formatSalaryBand(c: Career) {
  const b = c.salaryBands;
  if (!b?.entryPkrMonth) return c.avgSalaryPkr || 'See career card';
  const f = (n: number) => `PKR ${Number(n).toLocaleString('en-PK')}`;
  return `${f(b.entryPkrMonth)} → ${f(b.midPkrMonth)} → ${f(b.seniorPkrMonth)} / month`;
}

function UniversityStudentPanel() {
  const { colors: c } = useTheme();
  const [degree, setDegree] = useState('your degree');
  useEffect(() => {
    fetchProfile().then((p: any) => {
      const d = p?.education?.stream || p?.preferredStream || p?.education?.levelLabel;
      if (d) setDegree(d);
    }).catch(() => {});
  }, []);

  const words = String(degree).toLowerCase().split(/\s+/).filter((w) => w.length > 3);
  const matches = CAREERS_DATA.filter((x) => words.some((w) => `${x.title} ${x.streamRequired} ${x.category || ''}`.toLowerCase().includes(w))).slice(0, 2);
  const shown = matches.length ? matches : CAREERS_DATA.slice(0, 2);
  const postgrad = [
    ...shown.flatMap((x) => (x.postgraduatePaths || []).map((p) => ({ ...p, career: x.title }))).slice(0, 4),
    ...GENERAL_POSTGRAD,
  ];
  const small = { color: c.muted, fontSize: FontSize.xs, lineHeight: 18 };

  return (
    <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
      <Text style={[styles.h2, { color: c.text }]}>For students already in a degree</Text>
      <Text style={small}>Mapped from {degree}. Job titles, salary bands, hiring sectors, and postgraduate routes use the stored sample set.</Text>
      {shown.map((x) => (
        <View key={x.id} style={[styles.box, { backgroundColor: c.surface2 }]}>
          <Text style={{ color: c.text, fontWeight: FontWeight.bold }}>{x.title}</Text>
          <Text style={small}>Jobs: {x.jobTitles.slice(0, 4).join(', ')}</Text>
          <Text style={small}>Salary band: {formatSalaryBand(x)}</Text>
          <Text style={small}>Hiring sectors: {(x.hiringSectors || [x.category]).join(' · ')}</Text>
          <Text style={small}>Demand: {x.demandLevel || 'See directory'}</Text>
        </View>
      ))}
      <Text style={[styles.h3, { color: c.text }]}>Free certificates</Text>
      {FREE_CERTS.map((cert) => (
        <TouchableOpacity key={cert.provider} onPress={() => { void Linking.openURL(cert.url); }} accessibilityRole="link">
          <Text style={small}><Text style={{ color: GREEN, fontWeight: FontWeight.bold }}>{cert.provider}</Text> — {cert.title}</Text>
        </TouchableOpacity>
      ))}
      <Text style={[styles.h3, { color: c.text }]}>Postgraduate pathways</Text>
      {postgrad.map((p) => (
        <View key={`${p.career}-${p.degree}`} style={[styles.box, { backgroundColor: c.surface2 }]}>
          <Text style={{ color: c.text, fontWeight: FontWeight.bold, fontSize: FontSize.sm }}>{p.degree}</Text>
          <Text style={{ color: GREEN, fontSize: FontSize.xs }}>{p.career}</Text>
          <Text style={small}>{p.note || (p as any).who}</Text>
          <Text style={small}>Test: {p.test}</Text>
        </View>
      ))}
    </View>
  );
}

const demandColor = (d?: string) => (d === 'Very High' || d === 'High' ? ['#047857', 'rgba(16,185,129,0.12)'] : d === 'Medium' ? ['#b45309', 'rgba(245,158,11,0.14)'] : ['#64748b', 'rgba(100,116,139,0.12)']);

export function DegreeCareerScreen() {
  const { colors: c } = useTheme();
  const { language } = useLanguage();
  const ur = language === 'ur';
  const [viewMode, setViewMode] = useState<'compare' | 'directory'>('compare');
  const [search, setSearch] = useState('');

  const q = search.toLowerCase();
  const filtered = CAREERS_DATA.filter((x) => !search || x.title.toLowerCase().includes(q) || x.titleUr.includes(search)
    || x.streamRequired.toLowerCase().includes(q) || x.jobTitles.some((j) => j.toLowerCase().includes(q)));
  const paths = CAREERS_DATA.reduce((n, x) => n + (x.jobTitles?.length || 0), 0);

  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.bg }} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <SampleDataNotice ur={ur} />
      <UniversityStudentPanel />

      <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
        <View style={{ flexDirection: 'row', gap: Spacing.md, alignItems: 'flex-start' }}>
          <View style={styles.heroIcon}><Briefcase size={26} color="#fff" strokeWidth={2.25} /></View>
          <View style={{ flex: 1, gap: 6 }}>
            <View style={styles.pill}><BookOpen size={12} color={GREEN} /><Text style={{ color: GREEN, fontSize: 11, fontWeight: FontWeight.bold }}>{CAREERS_DATA.length} Degrees • {paths}+ Career Paths</Text></View>
            <Text style={{ color: c.text, fontSize: FontSize.xl, fontWeight: FontWeight.extrabold }}>{ur ? 'ڈگری سے کیریئر' : 'Degree to Career'}</Text>
            <Text style={{ color: c.muted, fontSize: FontSize.sm, lineHeight: 20 }}>{ur ? 'اپنی ڈگری سے جڑے کیریئر کے راستے دریافت کریں۔' : 'See which careers each degree leads to, with typical job titles and growth outlook.'}</Text>
          </View>
        </View>
        <View style={[styles.tabs, { backgroundColor: c.surface2 }]} accessibilityRole="tablist">
          {([['compare', 'Career Comparison Tool', ArrowRightLeft], ['directory', 'All Careers Directory', Grid]] as const).map(([id, label, Icon]) => {
            const on = viewMode === id;
            return (
              <TouchableOpacity key={id} onPress={() => setViewMode(id)} accessibilityRole="tab" accessibilityState={{ selected: on }} style={[styles.tabBtn, on && { backgroundColor: c.surface }]}>
                <Icon size={14} color={on ? GREEN : c.muted} />
                <Text style={{ color: on ? GREEN : c.muted, fontSize: FontSize.xs, fontWeight: FontWeight.bold, flexShrink: 1 }}>{label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
        {viewMode === 'directory' && (
          <View style={[styles.search, { backgroundColor: c.surface2, borderColor: c.border }]}>
            <Search size={16} color={c.muted} />
            <TextInput value={search} onChangeText={setSearch} placeholder="Search by degree name, job title, or stream..." placeholderTextColor={c.muted}
              accessibilityLabel="Search careers by degree, job title, or required stream" style={{ flex: 1, color: c.text, fontSize: FontSize.sm, paddingVertical: 10 }} />
          </View>
        )}
      </View>

      {viewMode === 'compare' ? (
        <CareerComparisonScreen embedded />
      ) : filtered.length === 0 ? (
        <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border, alignItems: 'center' }]}>
          <GraduationCap size={32} color={c.muted} strokeWidth={1.8} />
          <Text style={{ color: c.text, fontWeight: FontWeight.bold }}>No matching degrees or careers</Text>
          <Text style={{ color: c.muted, fontSize: FontSize.sm, textAlign: 'center' }}>Try searching a broader keyword like &quot;engineering&quot;, &quot;medical&quot;, &quot;commerce&quot;, or clear the search box.</Text>
          <TouchableOpacity onPress={() => setSearch('')} style={styles.cta}><Text style={{ color: '#fff', fontWeight: FontWeight.bold, fontSize: FontSize.xs }}>Clear Search</Text></TouchableOpacity>
        </View>
      ) : (
        filtered.map((x) => {
          const [fg, bg] = demandColor(x.demandLevel);
          return (
            <View key={x.id} style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
              <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}>
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={{ color: c.text, fontSize: FontSize.base, fontWeight: FontWeight.bold }}>{ur ? x.titleUr : x.title}</Text>
                  <View style={{ flexDirection: 'row', gap: 4, alignItems: 'center' }}><GraduationCap size={13} color={c.muted} /><Text style={{ color: c.muted, fontSize: FontSize.xs, flex: 1 }}>{x.streamRequired}</Text></View>
                </View>
                <View style={[styles.badge, { backgroundColor: bg }]}><TrendingUp size={12} color={fg} /><Text style={{ color: fg, fontSize: 11, fontWeight: FontWeight.bold }}>{x.demandLevel} Demand</Text></View>
              </View>
              <Text style={{ color: c.muted, fontSize: FontSize.sm, lineHeight: 20 }}>{x.description}</Text>
              <View style={[styles.box, { backgroundColor: c.surface2 }]}>
                <Text style={styles.label}>Job Roles in Industry</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                  {x.jobTitles.slice(0, 4).map((j) => <View key={j} style={[styles.chip, { backgroundColor: c.surface, borderColor: c.border }]}><Text style={{ color: c.text, fontSize: 11 }}>{j}</Text></View>)}
                  {x.jobTitles.length > 4 && <View style={[styles.chip, { backgroundColor: c.surface, borderColor: c.border }]}><Text style={{ color: c.muted, fontSize: 11 }}>+{x.jobTitles.length - 4}</Text></View>}
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><DollarSign size={12} color={c.muted} /><Text style={styles.label}>Salary band:</Text></View>
                <Text style={{ color: c.text, fontSize: FontSize.xs, fontWeight: FontWeight.bold }}>{formatSalaryBand(x)}</Text>
                <Text style={styles.label}>Hiring sectors</Text>
                <Text style={{ color: c.text, fontSize: FontSize.xs }}>{(x.hiringSectors || []).join(', ') || x.category || 'See career page'}</Text>
                <Text style={styles.label}>Postgraduate</Text>
                <Text style={{ color: c.text, fontSize: FontSize.xs }}>{(x.postgraduatePaths || []).map((p) => p.degree).join(' · ') || 'GAT / university MS routes'}</Text>
                <Text style={styles.label}>Top Universities</Text>
                <Text style={{ color: c.text, fontSize: FontSize.xs }}>{(x.topUniversities || []).join(', ') || 'See Universities tab'}</Text>
              </View>
            </View>
          );
        })
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.lg, paddingBottom: 60, gap: Spacing.lg },
  card: { borderRadius: Radius['2xl'], borderWidth: 1, padding: Spacing.lg, gap: Spacing.md },
  h2: { fontSize: FontSize.lg, fontWeight: FontWeight.extrabold },
  h3: { fontSize: FontSize.sm, fontWeight: FontWeight.bold },
  heroIcon: { width: 52, height: 52, borderRadius: Radius['2xl'], backgroundColor: GREEN, alignItems: 'center', justifyContent: 'center' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999, backgroundColor: 'rgba(16,185,129,0.1)' },
  tabs: { flexDirection: 'row', padding: 4, borderRadius: Radius.xl, gap: 4 },
  tabBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, paddingVertical: 8, paddingHorizontal: 6, borderRadius: Radius.lg },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: Radius.lg, paddingHorizontal: Spacing.md },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999 },
  box: { borderRadius: Radius.xl, padding: Spacing.md, gap: 6 },
  label: { color: '#64748b', fontSize: 11, fontWeight: FontWeight.extrabold, textTransform: 'uppercase' },
  chip: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, borderWidth: 1 },
  cta: { backgroundColor: GREEN, paddingHorizontal: 14, paddingVertical: 8, borderRadius: Radius.lg },
});
