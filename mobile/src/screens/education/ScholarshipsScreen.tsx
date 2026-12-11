/**
 * Scholarships — same matching, filters, wording and cards as the website's ScholarshipsTab.jsx:
 * ranked by the server for the student's income, marks, province and group, then filtered by
 * province, category, field, family income and marks; bookmarks and official "Apply Now" links.
 */
import React, { useEffect, useMemo, useState } from 'react';
import { Linking, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { AlertTriangle, Award, Bookmark, Calendar, CheckCircle2, DollarSign, ExternalLink, GraduationCap, PiggyBank } from 'lucide-react-native';
import { apiClient } from '../../api/client';
import { fetchProfile } from '../../api/careers';
import { addBookmark, fetchBookmarks, removeBookmark } from '../../api/features';
import { SampleDataNotice, SelectField } from '../../components/SelectField';
import { SourceStamp } from '../../components/SourceStamp';
import { normalizeProvince } from '../../config/access';
import { IndusLink } from '../../components/IndusLink';
import { useTheme } from '../../context/ThemeContext';
import { matchesStream, profileStream } from '../../utils/streamMatch';
import { Colors, FontSize, FontWeight, Radius, Spacing } from '../../utils/theme';
import { trackUsage } from '../../utils/usageTracker';

const toScholarship = (s: any, index: number) => ({
  ...s,
  id: String(s?.id ?? `scholarship-${index}`),
  title: s?.title || s?.name || 'Scholarship opportunity',
  provider: s?.provider || 'NexStep partner',
  category: s?.category || 'Merit-Based',
  province: s?.province || 'Pakistan',
  description: s?.description || 'See the official portal for eligibility and application details.',
  awardAmountPkr: s?.awardAmountPkr || s?.amountPkr || 'Award not listed',
  maxFamilyIncomePkr: Number(s?.maxFamilyIncomePkr) || 0,
  minAcademicPct: Number(s?.minAcademicPct) || 0,
  eligibleGrades: Array.isArray(s?.eligibleGrades) ? s.eligibleGrades : [],
  applicationUrl: s?.applicationUrl || s?.officialUrl || s?.application_url || s?.official_url || 'https://www.hec.gov.pk/english/scholarshipsgrants/Pages/default.aspx',
  eligibilityScore: Number(s?.eligibilityScore) || 0,
  eligibility: s?.eligibility || '',
  fieldsOfStudy: Array.isArray(s?.fieldsOfStudy) && s.fieldsOfStudy.length ? s.fieldsOfStudy : ['All fields'],
  verifiedYear: s?.verifiedYear || null,
  sourcePageUrl: (s?.sourcePageUrl || null) as string | null,
  retrievedAt: (s?.retrievedAt || null) as string | null,
  freshnessStatus: (s?.freshnessStatus || null) as string | null,
});
type Sch = ReturnType<typeof toScholarship>;
const isNational = (p?: string) => /federal|all provinces|all pakistan/i.test(p || '');
const CATEGORY_TONE: Record<string, [string, string]> = { 'Need-Based': ['#fcf6ea', '#a96c15'], 'Merit-Based': ['#ecfdf5', '#0d6349'], Federal: ['#eef3f2', '#264940'] };

export function ScholarshipsScreen() {
  const { colors: c } = useTheme();
  const [profile, setProfile] = useState<any>(null);
  const [all, setAll] = useState<Sch[]>([]);
  const [fetchError, setFetchError] = useState('');
  const [province, setProvince] = useState('All');
  const [category, setCategory] = useState('All');
  const [field, setField] = useState('All');
  const [income, setIncome] = useState('');
  const [merit, setMerit] = useState('');
  const [search, setSearch] = useState('');
  const [bookmarked, setBookmarked] = useState<string[]>([]);

  useEffect(() => {
    (async () => {
      const p = await fetchProfile().catch(() => null);
      setProfile(p);
      if (p?.province) setProvince(normalizeProvince(p.province) || 'All');
      setIncome(String(Number(p?.familyMonthlyIncomePkr) || ''));
      setMerit(String(Number(p?.marks?.fscPct || p?.marks?.matricPct) || ''));
      try {
        const { data } = await apiClient.post('/api/scholarships/match', {
          familyMonthlyIncomePkr: p?.familyMonthlyIncomePkr || p?.income,
          academicPct: p?.marks?.fscPct || p?.marks?.matricPct,
          province: p?.province || '',
          gradeLevel: p?.gradeLevel,
          stream: p?.education?.stream || p?.preferredStream || '',
        });
        if (Array.isArray(data?.data)) setAll(data.data.map(toScholarship));
      } catch { setFetchError('Could not load scholarships right now. Please try again later.'); }
    })();
    fetchBookmarks().then((rows) => setBookmarked(rows.map((b: any) => String(b.id)))).catch(() => {});
  }, []);

  const studentStream = profileStream(profile);
  const shown = useMemo(() => {
    const base = all.filter((s) => {
      if (province !== 'All' && !String(s.province).toLowerCase().includes(province.toLowerCase()) && !isNational(s.province)) return false;
      if (category !== 'All' && s.category !== category) return false;
      if (field !== 'All' && !s.fieldsOfStudy.includes(field) && !s.fieldsOfStudy.includes('All fields')) return false;
      const inc = Number(income) || 0;
      if (inc > 0 && s.maxFamilyIncomePkr > 0 && inc > s.maxFamilyIncomePkr) return false;
      const marks = Number(merit) || 0;
      if (marks > 0 && s.minAcademicPct > marks) return false;
      if (search) return `${s.title} ${s.provider} ${s.description || ''}`.toLowerCase().includes(search.toLowerCase());
      return true;
    });
    // Group matches first, nothing hidden (same as the website).
    if (!studentStream || field !== 'All') return base;
    const fits = (s: Sch) => matchesStream(`${s.title} ${s.provider} ${s.description || ''} ${s.category || ''}`, studentStream);
    return [...base].sort((a, b) => Number(fits(b)) - Number(fits(a)));
  }, [all, province, category, field, income, merit, search, studentStream]);

  const provinceOptions = useMemo(() => {
    const set = new Set<string>();
    all.forEach((s) => String(s.province || '').split(/\s*\/\s*/).forEach((p) => { if (p && !isNational(p)) set.add(p.trim()); }));
    return [...set].sort().map((p) => ({ value: p, label: p, hint: `${all.filter((s) => String(s.province || '').includes(p)).length} + national schemes` }));
  }, [all]);
  const categoryOptions = useMemo(() => {
    const m = new Map<string, number>();
    all.forEach((s) => { if (s.category) m.set(s.category, (m.get(s.category) || 0) + 1); });
    return [...m].sort((a, b) => a[0].localeCompare(b[0])).map(([v, n]) => ({ value: v, label: v, hint: `${n}` }));
  }, [all]);
  const fieldOptions = useMemo(() => {
    const m = new Map<string, number>();
    all.forEach((s) => s.fieldsOfStudy.forEach((f: string) => { if (f !== 'All fields') m.set(f, (m.get(f) || 0) + 1); }));
    return [...m].sort((a, b) => a[0].localeCompare(b[0])).map(([f, n]) => ({ value: f, label: f, hint: `${n} + open to all fields` }));
  }, [all]);
  const schOptions = useMemo(() => all.map((s) => ({ value: s.id, label: s.title, hint: [s.provider, s.province].filter(Boolean).join(' · ') })), [all]);

  const toggleBookmark = (s: Sch) => {
    if (bookmarked.includes(s.id)) { setBookmarked((b) => b.filter((x) => x !== s.id)); removeBookmark(s.id).catch(() => {}); }
    else { setBookmarked((b) => [...b, s.id]); trackUsage('scholarship_view', s.id); addBookmark({ id: s.id, type: 'scholarship', title: s.title, provider: s.provider, officialUrl: s.applicationUrl }).catch(() => {}); }
  };
  const card = [styles.card, { backgroundColor: c.surface, borderColor: c.border }];
  const input = [styles.input, { borderColor: c.border, color: c.text, backgroundColor: c.surface }];
  const label = { color: c.muted, fontSize: FontSize.xs, fontWeight: FontWeight.semibold } as const;

  return (
    <ScrollView style={{ backgroundColor: c.bg }} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={card}>
        <View style={styles.row}>
          <View style={styles.heroIcon}><Award size={26} color="#020617" /></View>
          <View style={{ flex: 1, gap: 4 }}>
            <View style={styles.pill}><PiggyBank size={13} color="#0f7a58" /><Text style={styles.pillText}>{shown.length} Matched Scholarships</Text></View>
            <Text style={[styles.title, { color: c.text }]}>Pakistan Scholarship Finder & Financial Aid</Text>
          </View>
        </View>
        {!!studentStream && <Text style={{ color: '#0d6349', fontSize: FontSize.xs, fontWeight: FontWeight.semibold }}>Prioritised for your stream: {studentStream}</Text>}
        <Text style={{ color: c.muted, fontSize: FontSize.sm, lineHeight: 20 }}>Federal, Provincial (PEEF, Ehsaas, HEC), and Skill-based awards matching your family income and academic merit.</Text>

        <Text style={label}>Search scholarships</Text>
        <TextInput value={search} onChangeText={setSearch} placeholder="e.g. HEC, PEEF, need-based, Chevening" placeholderTextColor={c.muted} style={input} />
        <SelectField label="Find a scholarship" value="" options={schOptions}
          onChange={(id) => { const x = all.find((s) => s.id === id); if (x) { setProvince('All'); setCategory('All'); setSearch(x.title); } }}
          placeholder={`Search all ${all.length} scholarships…`} searchPlaceholder="Type a scholarship name…" />
        <SampleDataNotice show={all.some((s) => s.isSample)} />
        <SelectField label="Province / Region" value={province} onChange={setProvince} options={provinceOptions} allLabel="All provinces" searchPlaceholder="Search province / region…" />
        <SelectField label="Category" value={category} onChange={setCategory} options={categoryOptions} allLabel="All categories" searchPlaceholder="Search category…" />
        <SelectField label="Field of study" value={field} onChange={setField} options={fieldOptions} allLabel="All fields" searchPlaceholder="Search field…" />
        <Text style={label}>Monthly family income (PKR)</Text>
        <View style={[styles.row, input, { paddingHorizontal: Spacing.md }]}>
          <DollarSign size={15} color="#179068" />
          <TextInput value={income} onChangeText={(v) => setIncome(v.replace(/[^0-9]/g, ''))} keyboardType="number-pad" placeholder="e.g. 45000 — hides schemes with a lower income limit" placeholderTextColor={c.muted} style={{ flex: 1, color: c.text }} />
        </View>
        <Text style={label}>Your marks (%) — minimum merit</Text>
        <TextInput value={merit} onChangeText={(v) => setMerit(v.replace(/[^0-9.]/g, ''))} keyboardType="decimal-pad" placeholder="e.g. 72 — hides schemes needing higher marks" placeholderTextColor={c.muted} style={input} />
      </View>
      <IndusLink section="scholarships" />

      {!!fetchError && <View style={[styles.row, styles.info]}><AlertTriangle size={16} color="#264940" /><Text style={{ color: '#264940', fontSize: FontSize.sm, fontWeight: FontWeight.semibold, flex: 1 }}>{fetchError}</Text></View>}

      {shown.length === 0 ? (
        <View style={[styles.empty, { borderColor: c.border }]}>
          <GraduationCap size={34} color={c.muted} />
          <Text style={{ color: c.text, fontWeight: FontWeight.bold }}>No scholarships match your profile</Text>
          <Text style={{ color: c.muted, fontSize: FontSize.sm, textAlign: 'center' }}>Try switching to &quot;All Provinces&quot; or &quot;All Categories&quot; to see more federal and nationwide opportunities.</Text>
          <TouchableOpacity onPress={() => { setProvince('All'); setCategory('All'); }} style={[styles.ghostBtn, { borderColor: c.border }]}><Text style={{ color: c.text, fontWeight: FontWeight.semibold }}>Expand Filters</Text></TouchableOpacity>
        </View>
      ) : shown.map((s) => {
        const saved = bookmarked.includes(s.id);
        const [bg, fg] = CATEGORY_TONE[s.category] || ['#f6f0f2', '#6d3f56'];
        const eligible = s.eligibilityScore >= 80;
        const deadline = s.deadlineNote || (s.deadline ? new Date(s.deadline).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Rolling / see website');
        return (
          <View key={s.id} style={card}>
            <View style={[styles.row, { alignItems: 'flex-start' }]}>
              <View style={{ flex: 1, gap: 6 }}>
                <View style={[styles.row, { flexWrap: 'wrap', gap: 6 }]}>
                  <Text style={[styles.badge, { backgroundColor: bg, color: fg }]}>{s.category}</Text>
                  {!!s.eligibility && <Text style={[styles.badge, eligible ? { backgroundColor: '#dcfce7', color: '#15803d' } : { backgroundColor: '#fcf6ea', color: '#a96c15' }]}>{s.eligibility}</Text>}
                </View>
                <Text style={{ color: c.text, fontWeight: FontWeight.bold, fontSize: FontSize.lg }}>{s.title}</Text>
                <Text style={{ color: c.muted, fontSize: FontSize.sm }}>{s.provider}</Text>
                <View style={[styles.row, styles.badgeRow]}><CheckCircle2 size={11} color="#0d6349" /><Text style={{ color: '#0d6349', fontSize: 10, fontWeight: FontWeight.bold, flexShrink: 1 }}>{s.sourceName || 'National Scholarship Fund'} • {s.verificationStatus || (s.isSample ? 'SAMPLE' : 'UNVERIFIED')}{!s.retrievedAt && s.verifiedYear ? ` • checked ${s.verifiedYear}` : ''}</Text></View>
                <SourceStamp sourceUrl={s.sourcePageUrl} retrievedAt={s.retrievedAt} freshnessStatus={s.freshnessStatus} color={c.muted} />
              </View>
              <TouchableOpacity onPress={() => toggleBookmark(s)} accessibilityLabel={saved ? 'Remove from saved bookmarks' : 'Save bookmark'} accessibilityState={{ selected: saved }}
                style={[styles.bookmark, { borderColor: saved ? '#fde68a' : c.border, backgroundColor: saved ? '#fcf6ea' : c.surface2 }]}>
                <Bookmark size={16} color={saved ? '#c9861f' : c.muted} fill={saved ? '#c9861f' : 'transparent'} />
              </TouchableOpacity>
            </View>
            <Text numberOfLines={2} style={{ color: c.text, fontSize: FontSize.sm, lineHeight: 20 }}>{s.description}</Text>
            <View style={[styles.facts, { backgroundColor: c.surface2, borderColor: c.border }]}>
              {([['Award Value:', String(s.awardAmountPkr), '#0d6349'], ['Max Household Income:', `PKR ${s.maxFamilyIncomePkr.toLocaleString()}/mo`, c.text], ['Min Marks Needed:', `${s.minAcademicPct}%`, c.text], ['Deadline:', deadline, '#a96c15']] as [string, string, string][]).map(([l, v, col]) => (
                <View key={l} style={[styles.row, { justifyContent: 'space-between' }]}>
                  <View style={styles.row}>{l === 'Deadline:' && <Calendar size={13} color={c.muted} />}<Text style={{ color: c.muted, fontSize: FontSize.sm }}>{l}</Text></View>
                  <Text numberOfLines={1} style={{ color: col, fontSize: FontSize.sm, fontWeight: FontWeight.bold, flexShrink: 1, textAlign: 'right' }}>{v}</Text>
                </View>
              ))}
            </View>
            <View style={[styles.row, { justifyContent: 'space-between', borderTopWidth: 1, borderColor: c.border, paddingTop: Spacing.sm }]}>
              <Text numberOfLines={1} style={{ color: c.muted, fontSize: FontSize.xs, flex: 1 }}>Eligible: {s.eligibleGrades.length ? s.eligibleGrades.join(', ') : 'All Students'}</Text>
              <TouchableOpacity onPress={() => { trackUsage('scholarship_view', s.id); void Linking.openURL(s.applicationUrl); }} accessibilityLabel={`Apply for ${s.title} on the official portal`} style={styles.primaryBtn}>
                <Text style={{ color: '#fff', fontSize: FontSize.xs, fontWeight: FontWeight.semibold }}>Apply Now</Text><ExternalLink size={13} color="#fff" />
              </TouchableOpacity>
            </View>
          </View>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content:   { padding: Spacing.lg, paddingBottom: 100, gap: Spacing.md },
  card:      { borderWidth: 1, borderRadius: Radius['2xl'], padding: Spacing.lg, gap: Spacing.sm },
  row:       { flexDirection: 'row', alignItems: 'center', gap: 6 },
  heroIcon:  { width: 54, height: 54, borderRadius: 16, backgroundColor: '#f0b75a', alignItems: 'center', justifyContent: 'center' },
  pill:      { flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 99, backgroundColor: 'rgba(16,185,129,0.1)', borderWidth: 1, borderColor: 'rgba(16,185,129,0.2)' },
  pillText:  { color: '#0f7a58', fontSize: 11, fontWeight: FontWeight.bold },
  title:     { fontSize: FontSize.xl, fontWeight: FontWeight.extrabold },
  input:     { borderWidth: 1, borderRadius: Radius.lg, paddingHorizontal: Spacing.md, height: 44 },
  info:      { padding: Spacing.md, borderRadius: Radius.lg, backgroundColor: '#eef3f2' },
  empty:     { borderWidth: 1, borderStyle: 'dashed', borderRadius: Radius['2xl'], padding: Spacing['2xl'], alignItems: 'center', gap: 8 },
  ghostBtn:  { height: 38, paddingHorizontal: 14, borderRadius: Radius.lg, borderWidth: 1, justifyContent: 'center' },
  badge:     { paddingHorizontal: 8, paddingVertical: 3, borderRadius: Radius.md, overflow: 'hidden', fontSize: 11, fontWeight: FontWeight.bold },
  badgeRow:  { alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 3, borderRadius: Radius.md, backgroundColor: '#ecfdf5' },
  bookmark:  { padding: 6, borderRadius: Radius.md, borderWidth: 1 },
  facts:     { padding: Spacing.md, borderRadius: Radius.lg, borderWidth: 1, gap: 6 },
  primaryBtn:{ flexDirection: 'row', alignItems: 'center', gap: 5, height: 34, paddingHorizontal: 12, borderRadius: Radius.lg, backgroundColor: Colors.primaryHover },
});
