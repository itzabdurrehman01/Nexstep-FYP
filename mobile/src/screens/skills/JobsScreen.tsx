/**
 * Jobs & Internships — the mobile version of the website's tabs/JobPortalTab.jsx:
 * same header, type and city filters, search, cards, save, official link and apply.
 * Applying happens on the employer's site; NexStep only records it.
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator, TextInput, Linking, FlatList, RefreshControl } from 'react-native';
import { Briefcase, BriefcaseBusiness, Building2, MapPin, Search, CheckCircle2, Bookmark, ArrowRight, Clock, ExternalLink, DollarSign, RefreshCw, AlertTriangle } from 'lucide-react-native';
import { fetchJobsWithFields, sendJobFieldFeedback } from '../../api/careers';
import { addBookmark, createApplication, fetchApplications, fetchBookmarks, removeBookmark } from '../../api/features';
import { SelectField, SampleDataNotice } from '../../components/SelectField';
import { FontSize, FontWeight, Radius, Spacing } from '../../utils/theme';
import { IndusLink } from '../../components/IndusLink';
import { useTheme } from '../../context/ThemeContext';
import { SourceStamp, formatDay } from '../../components/SourceStamp';

const GREEN = '#0f7a58';

type Job = {
  id: string; title: string; company: string; type: string; location: string; city?: string; salary: string; description: string;
  requirements: string[]; applyUrl: string; officialUrl: string; deadline?: string; sourceName?: string; verificationStatus?: string; isSample?: boolean;
  expiresAt?: string | null; sourcePageUrl?: string | null; retrievedAt?: string | null; field?: string; fieldSource?: string;
};

/** Same field mapping and fallbacks as the website's toJobListing. */
function toListing(job: any, index: number): Job {
  const reqs = ['required_skills', 'requiredSkills', 'requirements', 'qualifications', 'skills'].map((k) => job?.[k]).find(Array.isArray)
    || (typeof job?.skills === 'string' ? job.skills.split(',').map((s: string) => s.trim()).filter(Boolean) : []);
  const min = job?.salary_min ?? job?.salaryMin;
  const max = job?.salary_max ?? job?.salaryMax;
  const salary = job?.stipendSalary
    || (min ? `PKR ${Number(min).toLocaleString()}${max ? ` - ${Number(max).toLocaleString()}` : ''} / mo` : null)
    || job?.salary || job?.salaryRange || job?.compensation || 'Salary not listed';
  const link = job?.applyUrl || job?.applicationUrl || job?.applyLink || job?.officialUrl || 'https://njp.gov.pk';
  return {
    ...job,
    id: String(job?.id ?? `job-${index}`),
    title: job?.title || 'Career opportunity',
    company: job?.company || job?.organization || 'Organisation not listed',
    type: job?.type || job?.employmentType || 'Full-Time',
    location: job?.location || (job?.city ? `${job.city}, Pakistan` : 'Pakistan'),
    salary,
    description: job?.description || 'Open opportunity details are available through the official listing.',
    requirements: reqs,
    applyUrl: link,
    officialUrl: job?.officialUrl || link,
  };
}

const cityOf = (j: Job) => String(j.city || j.location || '').split('/')[0].trim();

export function JobsScreen() {
  const { colors: c } = useTheme();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [fetchError, setFetchError] = useState('');
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState('All');
  const [filterCity, setFilterCity] = useState('All');
  const [filterField, setFilterField] = useState('All');
  const [fields, setFields] = useState<string[]>([]);
  const [applied, setApplied] = useState<string[]>([]);
  const [saved, setSaved] = useState<string[]>([]);

  const load = useCallback(async () => {
    setFetchError('');
    try {
      const [data, apps, marks] = await Promise.all([fetchJobsWithFields(), fetchApplications().catch(() => []), fetchBookmarks().catch(() => [])]);
      setJobs(data.jobs.map(toListing));
      setFields(data.fields);
      setApplied(apps.map((a: any) => String(a.targetId || a.id)));
      setSaved(marks.map((b: any) => String(b.id)));
    } catch {
      setFetchError('Could not load job listings right now. Please try again later.');
    } finally { setLoading(false); setRefreshing(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const typeOptions = useMemo(() => [...new Set(jobs.map((j) => j.type).filter(Boolean))].sort().map((t) => ({ value: t, label: t })), [jobs]);
  const cityOptions = useMemo(() => {
    const m = new Map<string, number>();
    jobs.forEach((j) => { const city = cityOf(j); if (city) m.set(city, (m.get(city) || 0) + 1); });
    return [...m].sort((a, b) => a[0].localeCompare(b[0])).map(([city, n]) => ({ value: city, label: city, hint: `${n} ${n === 1 ? 'job' : 'jobs'}` }));
  }, [jobs]);

  // Fields come from NexStep's job-field model (or corrections students taught it).
  const fieldOptions = useMemo(() => {
    const m = new Map<string, number>();
    jobs.forEach((j) => { if (j.field) m.set(j.field, (m.get(j.field) || 0) + 1); });
    return [...m].sort((a, b) => a[0].localeCompare(b[0])).map(([f, n]) => ({ value: f, label: f, hint: `${n} ${n === 1 ? 'job' : 'jobs'}` }));
  }, [jobs]);

  const q = search.toLowerCase();
  const filtered = jobs.filter((j) => (j.title.toLowerCase().includes(q) || j.company.toLowerCase().includes(q))
    && (filterType === 'All' || j.type === filterType)
    && (filterCity === 'All' || cityOf(j).toLowerCase() === filterCity.toLowerCase())
    && (filterField === 'All' || j.field === filterField));

  const apply = (job: Job) => {
    void Linking.openURL(job.applyUrl);
    if (applied.includes(job.id)) return;
    setApplied((p) => [...p, job.id]);
    createApplication({ targetId: job.id, title: job.title, targetName: job.company, type: 'Job / Internship', officialUrl: job.officialUrl }).catch(() => {});
  };
  const toggleSave = (job: Job) => {
    if (saved.includes(job.id)) {
      setSaved((p) => p.filter((i) => i !== job.id));
      removeBookmark(job.id).catch(() => {});
    } else {
      setSaved((p) => [...p, job.id]);
      addBookmark({ id: job.id, type: 'job', title: job.title, provider: job.company, officialUrl: job.officialUrl }).catch(() => {});
    }
  };
  const refresh = () => { setRefreshing(true); void load(); };

  if (loading) return <View style={[styles.center, { backgroundColor: c.bg }]}><ActivityIndicator color={GREEN} size="large" /></View>;

  const card = [styles.card, { backgroundColor: c.surface, borderColor: c.border }];
  const header = (
    <View style={{ gap: Spacing.md }}>
      <View style={card}>
        <View style={{ flexDirection: 'row', gap: Spacing.md, alignItems: 'flex-start' }}>
          <View style={styles.heroIcon}><BriefcaseBusiness size={26} color="#fff" strokeWidth={2.25} /></View>
          <View style={{ flex: 1, gap: 6 }}>
            <View style={styles.pill}><CheckCircle2 size={12} color={GREEN} /><Text style={{ color: GREEN, fontSize: 11, fontWeight: FontWeight.bold }}>{jobs.length} Opportunities</Text></View>
            <Text style={{ color: c.text, fontSize: FontSize.xl, fontWeight: FontWeight.extrabold }}>Graduate Job &amp; Internship Opportunities</Text>
            <Text style={{ color: c.muted, fontSize: FontSize.sm }}>Top Tech, Finance &amp; Engineering roles tailored for fresh graduates</Text>
          </View>
        </View>
        <TouchableOpacity onPress={refresh} accessibilityLabel="Refresh job listings" style={[styles.ghostBtn, { borderColor: c.border, alignSelf: 'flex-start' }]}>
          <RefreshCw size={14} color={c.text} /><Text style={{ color: c.text, fontSize: FontSize.xs, fontWeight: FontWeight.semibold }}>Refresh</Text>
        </TouchableOpacity>
        <SelectField value={filterType} onChange={setFilterType} options={typeOptions} allLabel="All types" searchPlaceholder="Search type…" />
        <SelectField value={filterCity} onChange={setFilterCity} options={cityOptions} allLabel="All cities" searchPlaceholder="Search city…" />
        {fieldOptions.length > 0 && <SelectField value={filterField} onChange={setFilterField} options={fieldOptions} allLabel="All fields" searchPlaceholder="Search field…" />}
      </View>
      <IndusLink section="jobs" />
      <SampleDataNotice show={jobs.some((j) => j.isSample)} />
      {!!fetchError && (
        <View style={[styles.errorBox]}>
          <AlertTriangle size={16} color="#7f3829" />
          <Text style={{ color: '#7f3829', fontSize: FontSize.xs, flex: 1 }}>{fetchError}</Text>
          <TouchableOpacity onPress={refresh} accessibilityLabel="Retry loading jobs" style={styles.inline}><RefreshCw size={13} color="#7f3829" /><Text style={{ color: '#7f3829', fontWeight: FontWeight.bold, fontSize: FontSize.xs }}>Retry</Text></TouchableOpacity>
        </View>
      )}
      <View style={[styles.search, { backgroundColor: c.surface, borderColor: c.border }]}>
        <Search size={16} color={c.muted} />
        <TextInput value={search} onChangeText={setSearch} placeholder="Search jobs, internships, companies, or technologies..." placeholderTextColor={c.muted}
          accessibilityLabel="Search jobs, internships, companies, or technologies" style={{ flex: 1, color: c.text, fontSize: FontSize.sm, paddingVertical: 10 }} />
      </View>
    </View>
  );

  return (
    <FlatList
      style={{ flex: 1, backgroundColor: c.bg }}
      contentContainerStyle={styles.content}
      data={filtered}
      keyExtractor={(j) => j.id}
      keyboardShouldPersistTaps="handled"
      ListHeaderComponent={header}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={GREEN} />}
      ListEmptyComponent={
        <View style={[...card, { alignItems: 'center' }]}>
          <Briefcase size={32} color={c.muted} strokeWidth={1.8} />
          <Text style={{ color: c.text, fontWeight: FontWeight.bold }}>No matching opportunities found</Text>
          <Text style={{ color: c.muted, fontSize: FontSize.sm, textAlign: 'center' }}>Try broadening your search term, switching the job type filter, or refreshing live listings.</Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TouchableOpacity onPress={() => { setSearch(''); setFilterType('All'); setFilterCity('All'); }} style={styles.primaryBtn}><Text style={styles.primaryText}>Clear Filters</Text></TouchableOpacity>
            <TouchableOpacity onPress={refresh} style={[styles.ghostBtn, { borderColor: c.border }]}><RefreshCw size={13} color={c.text} /><Text style={{ color: c.text, fontSize: FontSize.xs, fontWeight: FontWeight.semibold }}>Refresh Listings</Text></TouchableOpacity>
          </View>
        </View>
      }
      renderItem={({ item: job }) => {
        const isApplied = applied.includes(job.id);
        const isSaved = saved.includes(job.id);
        return (
          <View style={card}>
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}>
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={styles.type}>{job.type}</Text>
                {job.field ? <FieldTag job={job} fields={fields} color={c.muted} /> : null}
                <Text style={{ color: c.text, fontSize: FontSize.base, fontWeight: FontWeight.bold }}>{job.title}</Text>
                <View style={styles.inline}><Building2 size={13} color={c.muted} /><Text style={{ color: c.text, fontSize: FontSize.xs, fontWeight: FontWeight.semibold }}>{job.company}</Text></View>
                <View style={styles.inline}><CheckCircle2 size={12} color={GREEN} /><Text style={{ color: c.muted, fontSize: 11 }}>{[job.sourceName, job.verificationStatus].filter(Boolean).join(' • ') || 'Source not listed'}</Text></View>
                {job.expiresAt ? <Text style={{ color: '#7f3829', fontSize: 11, fontWeight: FontWeight.semibold }}>Apply by {formatDay(job.expiresAt)}</Text> : null}
                <SourceStamp sourceUrl={job.sourcePageUrl} retrievedAt={job.retrievedAt} color={c.muted} />
              </View>
              <TouchableOpacity onPress={() => toggleSave(job)} accessibilityLabel={isSaved ? 'Remove from saved jobs' : 'Save job'} accessibilityState={{ selected: isSaved }}
                style={[styles.iconBtn, { borderColor: isSaved ? '#fcd34d' : c.border, backgroundColor: isSaved ? '#fcf6ea' : c.surface2 }]}>
                <Bookmark size={16} color={isSaved ? '#c9861f' : c.muted} fill={isSaved ? '#c9861f' : 'transparent'} />
              </TouchableOpacity>
            </View>
            <Text style={{ color: c.muted, fontSize: FontSize.sm, lineHeight: 20 }}>{job.description}</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
              <View style={styles.inline}><MapPin size={13} color={c.muted} /><Text style={{ color: c.text, fontSize: FontSize.xs }}>{job.location}</Text></View>
              <View style={styles.inline}><DollarSign size={13} color={GREEN} /><Text style={{ color: c.text, fontSize: FontSize.xs, fontWeight: FontWeight.semibold }}>{job.salary}</Text></View>
            </View>
            <View style={{ gap: 6 }}>
              <Text style={styles.label}>Key Requirements</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {job.requirements.slice(0, 5).map((r) => <View key={r} style={[styles.chip, { backgroundColor: c.surface2, borderColor: c.border }]}><Text style={{ color: c.text, fontSize: 11 }}>{r}</Text></View>)}
                {job.requirements.length > 5 && <Text style={{ color: c.muted, fontSize: 11 }}>+{job.requirements.length - 5} more</Text>}
                {job.requirements.length === 0 && <Text style={{ color: c.muted, fontSize: 11 }}>See official listing for requirements</Text>}
              </View>
            </View>
            <View style={[styles.footer, { borderTopColor: c.border }]}>
              {job.officialUrl ? (
                <TouchableOpacity onPress={() => { void Linking.openURL(job.officialUrl); }} accessibilityLabel={`View official listing for ${job.title}`} style={styles.inline}>
                  <Text style={{ color: GREEN, fontSize: FontSize.xs, fontWeight: FontWeight.bold }}>Official Link</Text><ExternalLink size={13} color={GREEN} />
                </TouchableOpacity>
              ) : (
                <View style={styles.inline}><Clock size={13} color={c.muted} /><Text style={{ color: c.muted, fontSize: FontSize.xs }}>Apply before: {job.deadline || 'Rolling basis'}</Text></View>
              )}
              <TouchableOpacity onPress={() => apply(job)} disabled={isApplied}
                accessibilityLabel={isApplied ? `Application submitted for ${job.title}` : `Apply to ${job.title} on the employer's website`}
                style={[isApplied ? [styles.ghostBtn, { borderColor: c.border }] : styles.primaryBtn, { flexDirection: 'row', alignItems: 'center', gap: 5 }]}>
                {isApplied ? <CheckCircle2 size={13} color={c.text} /> : null}
                <Text style={isApplied ? { color: c.text, fontSize: FontSize.xs, fontWeight: FontWeight.bold } : styles.primaryText}>{isApplied ? 'Application Submitted' : 'Apply on Official Site'}</Text>
                {!isApplied && <ArrowRight size={13} color="#fff" />}
              </TouchableOpacity>
            </View>
          </View>
        );
      }}
    />
  );
}

/** The job's field; "Wrong field?" lets a student choose the right one so the model learns. */
function FieldTag({ job, fields, color }: { job: Job; fields: string[]; color: string }) {
  const [pick, setPick] = useState('');
  const [state, setState] = useState<'' | 'open' | 'thanks' | 'signin' | 'error'>('');
  const send = async (field: string) => {
    setPick(field);
    try { await sendJobFieldFeedback(job.id, field); setState('thanks'); }
    catch (e: any) { setState(e?.response?.status === 401 ? 'signin' : 'error'); }
  };
  return (
    <View style={{ gap: 4 }}>
      <View style={styles.inline}>
        <View style={[styles.chip, { borderColor: '#cfe3d8', backgroundColor: 'rgba(16,185,129,0.08)' }]}><Text style={{ color: GREEN, fontSize: 11, fontWeight: FontWeight.semibold }}>{job.field}</Text></View>
        {state === '' && fields.length > 0 && (
          <TouchableOpacity onPress={() => setState('open')} accessibilityLabel={`Report the wrong field for ${job.title}`}>
            <Text style={{ color, fontSize: 11, textDecorationLine: 'underline' }}>Wrong field?</Text>
          </TouchableOpacity>
        )}
        {state === 'thanks' && <Text style={{ color: GREEN, fontSize: 11 }}>Thanks, the model learns from this</Text>}
        {state === 'signin' && <Text style={{ color, fontSize: 11 }}>Sign in to correct the field</Text>}
        {state === 'error' && <Text style={{ color: '#b42318', fontSize: 11 }}>Could not save, try again</Text>}
      </View>
      {state === 'open' && (
        <SelectField value={pick} onChange={(v) => { if (v) void send(v); }} placeholder="Choose the right field…"
          options={fields.filter((f) => f !== job.field).map((f) => ({ value: f, label: f }))} searchPlaceholder="Search field…" />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { padding: Spacing.lg, paddingBottom: 100, gap: Spacing.md },
  card: { borderRadius: Radius['2xl'], borderWidth: 1, padding: Spacing.lg, gap: Spacing.md },
  heroIcon: { width: 52, height: 52, borderRadius: Radius['2xl'], backgroundColor: GREEN, alignItems: 'center', justifyContent: 'center' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999, backgroundColor: 'rgba(16,185,129,0.1)' },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: Radius.xl, paddingHorizontal: Spacing.md },
  errorBox: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: Spacing.md, borderRadius: Radius.xl, backgroundColor: '#fbf0ec', borderWidth: 1, borderColor: '#fecaca' },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  type: { color: GREEN, fontSize: 11, fontWeight: FontWeight.extrabold, textTransform: 'uppercase' },
  iconBtn: { padding: 8, borderRadius: Radius.lg, borderWidth: 1 },
  label: { color: '#5d6a63', fontSize: 11, fontWeight: FontWeight.extrabold, textTransform: 'uppercase' },
  chip: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, borderWidth: 1 },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, borderTopWidth: 1, paddingTop: Spacing.md },
  primaryBtn: { backgroundColor: GREEN, paddingHorizontal: 12, paddingVertical: 8, borderRadius: Radius.lg },
  primaryText: { color: '#fff', fontSize: FontSize.xs, fontWeight: FontWeight.bold },
  ghostBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 8, borderRadius: Radius.lg },
});
