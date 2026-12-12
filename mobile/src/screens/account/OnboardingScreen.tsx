/**
 * Profile — the mobile version of the website's tabs/OnboardingTab.jsx: photo, basic information,
 * education background (marks, income, budget) and career goals, saved with the same checks,
 * then on to the next setup page (class → interest quiz → dashboard).
 */
import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, ActivityIndicator, Image, Modal } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useUser } from '@clerk/expo';
import {
  User, Mail, Briefcase, GraduationCap, Target, MapPin, Calendar, Upload, CheckCircle2, Trash2, Sparkles, Save, Compass, BookOpen, AlertCircle, Smartphone,
} from 'lucide-react-native';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { FontSize, FontWeight, Radius, Spacing, Fonts } from '../../utils/theme';
import { fetchProfile, updateProfile } from '../../api/careers';
import { SelectField } from '../../components/SelectField';
import { InstitutionField } from '../../components/InstitutionField';
import { Field, SectionHeader, TagInput } from '../../components/ProfileFormParts';
import { normalizeStream, normalizeProvince, streamsForLevel } from '../../config/access';
import { careerSuggestionsForLevel, skillSuggestionsForLevel } from '../../config/classSuggestions';
import { amountProblem, cleanPersonName, nameProblem, passingPercentProblem, phoneProblem } from '../../auth/accountRules';

const GREEN = '#0f7a58';
const PROVINCE_OPTIONS = [
  { value: 'Punjab', label: 'Punjab' },
  { value: 'Sindh', label: 'Sindh' },
  { value: 'KPK', label: 'Khyber Pakhtunkhwa' },
  { value: 'Balochistan', label: 'Balochistan' },
  { value: 'Islamabad', label: 'Islamabad Capital' },
  { value: 'AJK/GB', label: 'Azad Jammu & Kashmir / Gilgit Baltistan' },
];
const LANGUAGE_SUGGESTIONS = ['English', 'Urdu', 'Punjabi', 'Sindhi', 'Pashto', 'Balochi', 'Saraiki', 'Arabic', 'Spanish', 'French', 'Mandarin', 'German'];
const INTEREST_SUGGESTIONS = ['Reading', 'Coding', 'Gaming', 'Photography', 'Volunteering', 'Sports', 'Music', 'Art', 'Robotics', 'Debates', 'Community Work', 'Tutoring'];

const skillNames = (list: any): string[] => (Array.isArray(list) ? list.map((s: any) => (typeof s === 'string' ? s : s?.name)).filter(Boolean) : []);
const profileStream = (p: any) => normalizeStream(p?.education?.stream || p?.preferredStream || '') || p?.education?.stream || p?.preferredStream || '';
const profileInstitution = (p: any) => p?.education?.institution || p?.institution || '';
const str = (v: unknown) => (v == null || v === '' || v === 0 ? '' : String(v));
const errMsg = (e: any, fb: string) => e?.response?.data?.error || e?.errors?.[0]?.message || e?.message || fb;

/** Same rule as the website's nextSetupPage, with mobile page ids. */
function nextSetupPage(p: any) {
  const stage = p?.setupStage;
  if (stage) return ({ class: 'pathway', riasec: 'quiz' } as Record<string, string>)[stage] || 'home';
  if (!p?.education?.level && !p?.educationLevel) return 'pathway';
  if (!p?.topRiasecCluster) return 'quiz';
  return 'home';
}

function toForm(p: any, auth: any) {
  return {
    firstName: p?.firstName || auth?.firstName || '',
    lastName: p?.lastName || auth?.lastName || '',
    email: p?.email || auth?.email || '',
    phone: p?.phone ?? '',
    city: p?.city ?? '',
    province: normalizeProvince(p?.province) || '',
    stream: profileStream(p),
    institution: profileInstitution(p),
    graduationYear: str(p?.graduationYear),
    targetCareer: p?.targetCareer ?? '',
    languages: Array.isArray(p?.languages) && p.languages.length ? p.languages as string[] : ['English', 'Urdu'],
    skills: skillNames(p?.skills),
    interests: Array.isArray(p?.interests) ? p.interests as string[] : [],
    bio: p?.bio ?? '',
    matricPct: str(p?.marks?.matricPct),
    fscPct: str(p?.marks?.fscPct),
    budgetAnnualPkr: str(p?.budgetAnnualPkr),
    monthlyIncome: str(p?.familyMonthlyIncomePkr),
  };
}
type Form = ReturnType<typeof toForm>;
type Notice = { tone: 'success' | 'error'; title: string; message: string; next?: string };

export function OnboardingScreen({ onNavigate }: { onNavigate?: (route: string) => void }) {
  const { colors: c } = useTheme();
  const { user, refreshUser } = useAuth();
  const { user: clerkUser } = useUser();
  const [saved, setSaved] = useState<any>(null);
  const [form, setForm] = useState<Form>(() => toForm({}, user));
  const [avatarUrl, setAvatarUrl] = useState<string>(user?.avatarUrl || '');
  const [loading, setLoading] = useState(true);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<Notice | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState('');

  const apply = (p: any) => { setSaved(p); setForm(toForm(p, user)); setAvatarUrl(p?.avatarUrl || user?.avatarUrl || ''); };

  useEffect(() => {
    let alive = true;
    fetchProfile().then((p) => { if (alive && p) apply(p); }).catch(() => {}).finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const goNext = (next?: string) => { if (next) onNavigate?.(next); };
  useEffect(() => {
    if (notice?.tone !== 'success' || !notice.next) return undefined;
    const timer = setTimeout(() => { const n = notice.next; setNotice(null); setSaveState('idle'); goNext(n); }, 1200);
    return () => clearTimeout(timer);
  }, [notice]); // eslint-disable-line react-hooks/exhaustive-deps

  const isDirty = useMemo(() => !loading && JSON.stringify(form) !== JSON.stringify(toForm(saved || {}, user)), [form, saved, user, loading]);
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }));
  const level = saved?.education?.level || saved?.educationLevel || '';
  const levelLabel = saved?.education?.levelLabel;
  const streamOptions = useMemo(() => {
    const listed = streamsForLevel(level);
    const opts = listed.map((s) => ({ value: s, label: s }));
    return form.stream && !listed.includes(form.stream) ? [{ value: form.stream, label: form.stream }, ...opts] : opts;
  }, [level, form.stream]);
  const provinceOptions = form.province && !PROVINCE_OPTIONS.some((o) => o.value === form.province) ? [{ value: form.province, label: form.province }, ...PROVINCE_OPTIONS] : PROVINCE_OPTIONS;

  const handleSave = async () => {
    const first = cleanPersonName(form.firstName);
    const last = cleanPersonName(form.lastName);
    const next: Record<string, string> = {};
    const firstErr = nameProblem(first, 'First name');
    if (firstErr) next.firstName = firstErr;
    if (last) { const lastErr = nameProblem(last, 'Last name'); if (lastErr) next.lastName = lastErr; }
    setErrors(next);
    if (Object.keys(next).length) {
      setSaveState('idle');
      setNotice({ tone: 'error', title: 'Check your details', message: 'Fix the highlighted name fields, then save again.' });
      return;
    }
    const problem = (!form.city.trim() && 'Enter your city.')
      || (!normalizeProvince(form.province) && 'Select your province / region.')
      || phoneProblem(form.phone)
      || passingPercentProblem(form.matricPct, 'Matric percentage')
      || passingPercentProblem(form.fscPct, 'FSc percentage', 'fsc')
      || amountProblem(form.monthlyIncome, 'Family monthly income', 10_000_000)
      || amountProblem(form.budgetAnnualPkr, 'Annual budget');
    if (problem) { setSaveState('idle'); setNotice({ tone: 'error', title: 'Check your details', message: problem }); return; }

    setSaveState('saving'); setNotice(null);
    try {
      const payload: Record<string, any> = {
        phone: form.phone,
        city: form.city,
        province: normalizeProvince(form.province),
        preferredStream: normalizeStream(form.stream) || form.stream,
        institution: form.institution,
        graduationYear: form.graduationYear ? parseInt(form.graduationYear, 10) : null,
        targetCareer: form.targetCareer,
        avatarUrl,
        languages: form.languages,
        skills: form.skills,
        interests: form.interests,
        bio: form.bio,
        marks: { matricPct: form.matricPct === '' ? null : Number(form.matricPct), fscPct: form.fscPct === '' ? null : Number(form.fscPct) },
        budgetAnnualPkr: form.budgetAnnualPkr === '' ? null : Number(form.budgetAnnualPkr),
        familyMonthlyIncomePkr: form.monthlyIncome === '' ? null : Number(form.monthlyIncome),
        // Marks onboarding as finished (the server checks class, name, city and province).
        completeOnboarding: true,
      };
      if (first) payload.firstName = first;
      if (last) payload.lastName = last;
      await updateProfile(payload);
      const fresh = await fetchProfile();
      if (fresh) apply(fresh);
      void refreshUser();
      setSaveState('saved');
      setNotice({ tone: 'success', title: 'Data updated and saved', message: 'Your profile details have been saved. Continuing to the next page.', next: nextSetupPage(fresh) });
    } catch (e) {
      setSaveState('error');
      setNotice({ tone: 'error', title: 'Could not save', message: errMsg(e, 'Something went wrong while saving. Check your connection and try again.') });
    }
  };

  const savePhoto = async (url: string) => { await updateProfile({ avatarUrl: url }); setAvatarUrl(url); setSaved((s: any) => ({ ...(s || {}), avatarUrl: url })); };
  const pickPhoto = async () => {
    setPhotoError('');
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8, allowsEditing: true, aspect: [1, 1], base64: true });
    if (res.canceled || !res.assets?.[0]) return;
    const a = res.assets[0];
    if (a.fileSize && a.fileSize > 5 * 1024 * 1024) { setPhotoError('Image must be under 5 MB.'); return; }
    if (!clerkUser || !a.base64) { setPhotoError('Upload failed.'); return; }
    setPhotoBusy(true);
    try {
      const img: any = await clerkUser.setProfileImage({ file: `data:${a.mimeType || 'image/jpeg'};base64,${a.base64}` });
      await savePhoto(img?.publicUrl || clerkUser.imageUrl);
    } catch (e) { setPhotoError(errMsg(e, 'Upload failed.')); } finally { setPhotoBusy(false); }
  };
  const removePhoto = async () => {
    setPhotoError(''); setPhotoBusy(true);
    try { await savePhoto(''); } catch (e) { setPhotoError(errMsg(e, 'Could not remove the photo.')); } finally { setPhotoBusy(false); }
  };

  const card = [styles.card, { backgroundColor: c.surface, borderColor: c.border }];
  const initials = [form.firstName, form.lastName].filter(Boolean).map((w) => w[0]).join('').slice(0, 2).toUpperCase() || '?';
  const numInput = (label: string, key: 'matricPct' | 'fscPct' | 'monthlyIncome' | 'budgetAnnualPkr', placeholder: string) => (
    <Field label={label} value={form[key]} onChange={(v) => set(key, v)} placeholder={placeholder} keyboard="numeric" />
  );

  if (loading) return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: c.bg }}><ActivityIndicator color={GREEN} /></View>;

  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.bg }} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={styles.hero}>
        <View style={{ flexDirection: 'row', gap: Spacing.md, alignItems: 'flex-start' }}>
          <View style={styles.heroIcon}><Sparkles size={26} color="#fff" /></View>
          <View style={{ flex: 1, gap: 6 }}>
            <View style={styles.heroPill}><Compass size={12} color="#6ee7b7" /><Text style={{ color: '#6ee7b7', fontSize: 11, fontWeight: FontWeight.bold }}>Setup Wizard · Profile</Text></View>
            <Text style={{ color: '#fff', fontFamily: Fonts.display, fontSize: FontSize['2xl'], fontWeight: FontWeight.extrabold }}>Tell us about yourself</Text>
          </View>
        </View>
        <Text style={{ color: '#cbd5e1', fontSize: FontSize.sm, lineHeight: 20 }}>Fill in a few details to build your personalized career roadmap. We'll use this to match you with careers, skills, and opportunities across Pakistan.</Text>
        <SaveStateBadge state={saveState} dirty={isDirty} />
      </View>

      <View style={card}>
        <SectionHeader Icon={User} title="Basic Information" subtitle="Your identity and contact details" />
        <Text style={{ color: c.muted, fontSize: 11, fontWeight: FontWeight.bold, textTransform: 'uppercase' }}>Profile Photo</Text>
        <View style={{ flexDirection: 'row', gap: Spacing.md, alignItems: 'center' }}>
          <View>
            <View style={[styles.avatar, { backgroundColor: 'rgba(16,185,129,0.15)' }]}>
              {avatarUrl ? <Image source={{ uri: avatarUrl }} style={styles.avatar} accessibilityLabel="Profile photo" /> : <Text style={{ color: GREEN, fontSize: 28, fontWeight: FontWeight.extrabold }}>{initials}</Text>}
            </View>
            {!!avatarUrl && !photoBusy && (
              <TouchableOpacity onPress={removePhoto} accessibilityLabel="Remove profile photo" style={styles.removeBtn}><Trash2 size={13} color="#fff" /></TouchableOpacity>
            )}
          </View>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={{ color: c.text, fontWeight: FontWeight.bold, fontSize: FontSize.sm }}>Upload a photo</Text>
            <Text style={{ color: c.muted, fontSize: FontSize.xs }}>JPG, PNG or WebP under 5 MB. Saved straight away. Helps mentors and recruiters recognize you.</Text>
            <TouchableOpacity onPress={pickPhoto} disabled={photoBusy} style={[styles.ghostBtn, { borderColor: c.border }]}>
              {photoBusy ? <ActivityIndicator size="small" color={c.text} /> : <Upload size={14} color={c.text} />}
              <Text style={{ color: c.text, fontSize: FontSize.xs, fontWeight: FontWeight.bold }}>{photoBusy ? 'Saving…' : avatarUrl ? 'Change photo' : 'Choose file'}</Text>
            </TouchableOpacity>
            {!!photoError && <Text style={{ color: '#9c4430', fontSize: FontSize.xs }} accessibilityRole="alert">{photoError}</Text>}
          </View>
        </View>
        <Field label="First Name" value={form.firstName} onChange={(v) => set('firstName', v)} error={errors.firstName} Icon={User} placeholder="e.g. Muhammad" />
        <Field label="Last Name" value={form.lastName} onChange={(v) => set('lastName', v)} error={errors.lastName} Icon={User} placeholder="e.g. Ali" />
        <Field label="Email Address" value={form.email} Icon={Mail} editable={false} help="Your sign-in email. Change it in Settings → Account." keyboard="email-address" />
        <Field label="Phone (Optional)" value={form.phone} onChange={(v) => set('phone', v)} Icon={Smartphone} placeholder="e.g. 0300 1234567" keyboard="phone-pad" />
        <Field label="City *" value={form.city} onChange={(v) => set('city', v)} Icon={MapPin} placeholder="e.g. Lahore" />
        <SelectField label="Province / Region *" value={form.province} onChange={(v) => set('province', normalizeProvince(v) || v)} options={provinceOptions} placeholder="Select a province" />
      </View>

      <View style={card}>
        <SectionHeader Icon={GraduationCap} title="Education Background" subtitle="Your current academic standing" color="#2f5a51" />
        {(levelLabel || form.stream || form.institution) ? (
          <View style={[styles.eduSummary, { backgroundColor: 'rgba(37,99,235,0.06)', borderColor: 'rgba(37,99,235,0.2)' }]}>
            <Text style={{ color: c.text, fontWeight: FontWeight.bold, fontSize: FontSize.sm }}>{levelLabel || 'Class not set'}{form.stream ? ` · ${form.stream}` : ''}</Text>
            {!!form.institution && <Text style={{ color: c.muted, fontSize: FontSize.xs }}>{form.institution}</Text>}
          </View>
        ) : null}
        <View style={{ gap: 4 }}>
          <Text style={[styles.label, { color: c.muted }]}>Current class / level</Text>
          <TouchableOpacity onPress={() => onNavigate?.('pathway')} style={[styles.readonly, { borderColor: c.border, backgroundColor: c.surface2 }]} accessibilityRole="button">
            <BookOpen size={15} color={c.muted} /><Text style={{ color: c.text, flex: 1, fontSize: FontSize.sm }}>{levelLabel || 'Not set'}</Text>
            <Text style={{ color: GREEN, fontSize: FontSize.xs, fontWeight: FontWeight.semibold }}>Change</Text>
          </TouchableOpacity>
        </View>
        <SelectField label="Academic Stream / Major" value={normalizeStream(form.stream) || form.stream} onChange={(v) => set('stream', normalizeStream(v) || v)} options={streamOptions} placeholder="Select stream" />
        <View style={{ gap: 4 }}>
          <Text style={[styles.label, { color: c.muted }]}>School / College / University</Text>
          <InstitutionField level={level} value={form.institution} onChange={(v) => set('institution', v || '')} />
        </View>
        {numInput('Matric / current marks %', 'matricPct', 'e.g. 82')}
        {numInput('FSc / Inter marks %', 'fscPct', 'Leave blank if not in Inter yet')}
        {numInput('Monthly family income (PKR)', 'monthlyIncome', 'e.g. 60000 — used to match need-based scholarships')}
        {numInput('Annual education budget (PKR)', 'budgetAnnualPkr', 'e.g. 250000')}
        <Field label="Expected Graduation Year" value={form.graduationYear} onChange={(v) => set('graduationYear', v)} Icon={Calendar} placeholder="e.g. 2028" keyboard="numeric" />
      </View>

      <View style={card}>
        <SectionHeader Icon={Target} title="Career Goals & Profile" subtitle="Shape your personalized NexStep roadmap" color="#c9861f" />
        <Field label="Target Career (Where do you want to be in 5 years?)" value={form.targetCareer} onChange={(v) => set('targetCareer', v)} Icon={Briefcase} placeholder="e.g. Software Engineer, Doctor, Architect…" />
        {!form.targetCareer.trim() && (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: -4 }}>
            {careerSuggestionsForLevel(level).map((s) => (
              <TouchableOpacity key={s} onPress={() => set('targetCareer', s)} style={[styles.suggest, { borderColor: c.border }]}><Text style={{ color: c.text, fontSize: 11 }}>{s}</Text></TouchableOpacity>
            ))}
          </View>
        )}
        <Text style={[styles.label, { color: c.muted }]}>Short Bio ({form.bio.length}/280)</Text>
        <TextInput value={form.bio} onChangeText={(v) => set('bio', v)} multiline maxLength={280} accessibilityLabel="Short Bio"
          placeholder="e.g. Class 11 ICS student from Multan, interested in software engineering and preparing for NUST NET." placeholderTextColor={c.muted}
          style={[styles.textarea, { color: c.text, borderColor: c.border, backgroundColor: c.surface2 }]} />
        <TagInput label="Languages" value={form.languages} onChange={(v) => set('languages', v)} suggestions={LANGUAGE_SUGGESTIONS} maxTags={8} placeholder="Type and press Enter to add languages" />
        <TagInput label="Current Skills" value={form.skills} onChange={(v) => set('skills', v)} suggestions={skillSuggestionsForLevel(level)} maxTags={15} placeholder="Add skills like Python, React, Data Analysis…" />
        <TagInput label="Interests & Hobbies" value={form.interests} onChange={(v) => set('interests', v)} suggestions={INTEREST_SUGGESTIONS} maxTags={12} placeholder="Add interests and areas of curiosity" />
      </View>

      <View style={[card, { gap: Spacing.sm }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Text style={{ color: c.text, fontWeight: FontWeight.bold, fontSize: FontSize.sm }}>Profile Progress</Text>
          {isDirty && <View style={styles.unsaved}><Text style={{ color: '#a96c15', fontSize: 10, fontWeight: FontWeight.bold }}>Unsaved changes</Text></View>}
        </View>
        <Text style={{ color: c.muted, fontSize: FontSize.xs }}>Save your info and we'll generate a personalized career roadmap for you.</Text>
        <TouchableOpacity onPress={handleSave} disabled={saveState === 'saving'} style={[styles.primaryBtn, saveState === 'saving' && { opacity: 0.6 }]} accessibilityRole="button">
          {saveState === 'saving' ? <ActivityIndicator size="small" color="#fff" /> : saveState === 'saved' ? <CheckCircle2 size={16} color="#fff" /> : <Save size={16} color="#fff" />}
          <Text style={{ color: '#fff', fontWeight: FontWeight.bold, fontSize: FontSize.sm }}>{saveState === 'saving' ? 'Saving…' : saveState === 'saved' ? 'Saved!' : 'Save & Continue'}</Text>
        </TouchableOpacity>
      </View>

      <Modal visible={Boolean(notice)} transparent animationType="fade" onRequestClose={() => setNotice(null)}>
        <View style={styles.overlay}>
          <View style={[styles.noticeBox, { backgroundColor: c.surface }]} accessibilityRole={notice?.tone === 'error' ? 'alert' : undefined}>
            {notice?.tone === 'success' ? <CheckCircle2 size={34} color={GREEN} /> : <AlertCircle size={34} color="#9c4430" />}
            <Text style={{ color: c.text, fontWeight: FontWeight.bold, fontSize: FontSize.lg, textAlign: 'center' }}>{notice?.title}</Text>
            <Text style={{ color: c.muted, fontSize: FontSize.sm, textAlign: 'center' }}>{notice?.message}</Text>
            <TouchableOpacity onPress={() => { const n = notice?.tone === 'success' ? notice.next : ''; setNotice(null); setSaveState('idle'); goNext(n); }}
              style={[styles.primaryBtn, { alignSelf: 'stretch' }, notice?.tone === 'error' && { backgroundColor: '#9c4430' }]}>
              <Text style={{ color: '#fff', fontWeight: FontWeight.bold }}>{notice?.tone === 'success' ? 'Continue' : 'OK'}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

function SaveStateBadge({ state, dirty }: { state: string; dirty: boolean }) {
  const [bg, fg, Icon, text] = state === 'saved' ? ['rgba(16,185,129,0.2)', '#6ee7b7', CheckCircle2, 'All changes saved']
    : state === 'saving' ? ['rgba(148,163,184,0.2)', '#cbd5e1', null, 'Saving…']
      : state === 'error' ? ['rgba(239,68,68,0.2)', '#fca5a5', AlertCircle, "Couldn't save"]
        : dirty ? ['rgba(245,158,11,0.2)', '#fcd34d', Sparkles, 'Unsaved changes']
          : ['rgba(148,163,184,0.2)', '#cbd5e1', CheckCircle2, 'Up to date'];
  const I = Icon as any;
  return (
    <View style={[styles.badge, { backgroundColor: bg as string }]}>
      {I ? <I size={13} color={fg as string} /> : <ActivityIndicator size="small" color={fg as string} />}
      <Text style={{ color: fg as string, fontSize: 11, fontWeight: FontWeight.bold }}>{text as string}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.lg, paddingBottom: 80, gap: Spacing.lg },
  hero: { backgroundColor: '#12201a', borderRadius: Radius['2xl'], padding: Spacing.lg, gap: Spacing.md },
  heroIcon: { width: 52, height: 52, borderRadius: Radius['2xl'], backgroundColor: '#179068', alignItems: 'center', justifyContent: 'center' },
  heroPill: { flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999, backgroundColor: 'rgba(16,185,129,0.15)', borderWidth: 1, borderColor: 'rgba(16,185,129,0.3)' },
  card: { borderRadius: Radius['2xl'], borderWidth: 1, padding: Spacing.lg, gap: Spacing.md },
  label: { fontSize: 12, fontWeight: FontWeight.semibold },
  avatar: { width: 80, height: 80, borderRadius: 40, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  removeBtn: { position: 'absolute', right: -2, top: -2, width: 26, height: 26, borderRadius: 13, backgroundColor: '#9c4430', alignItems: 'center', justifyContent: 'center' },
  ghostBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', borderWidth: 1, borderRadius: Radius.lg, paddingHorizontal: 12, paddingVertical: 7 },
  readonly: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: Radius.xl, paddingHorizontal: Spacing.md, minHeight: 44 },
  eduSummary: { borderWidth: 1, borderRadius: Radius.xl, padding: Spacing.md, gap: 2 },
  suggest: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  textarea: { minHeight: 88, borderWidth: 1, borderRadius: Radius.xl, padding: Spacing.md, textAlignVertical: 'top', fontSize: FontSize.sm },
  unsaved: { backgroundColor: 'rgba(245,158,11,0.15)', paddingHorizontal: 6, paddingVertical: 1, borderRadius: 999 },
  primaryBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 46, borderRadius: Radius.xl, backgroundColor: GREEN, paddingHorizontal: Spacing.lg },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center', padding: Spacing.xl },
  noticeBox: { width: '100%', maxWidth: 380, borderRadius: Radius['2xl'], padding: Spacing.xl, gap: Spacing.md, alignItems: 'center' },
});
