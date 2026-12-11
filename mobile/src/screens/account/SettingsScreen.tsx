/**
 * Settings — the mobile version of the website's tabs/SettingsSubTab.jsx:
 * Profile (photo, basic info, education or mentor profile, about you), Account (Clerk sign-in details)
 * and Preferences (theme, language and notification switches that save straight away).
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, ActivityIndicator, Switch, Image, Alert } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useUser } from '@clerk/expo';
import {
  User, Mail, Briefcase, GraduationCap, Target, MapPin, Calendar, Upload, X, Plus, CheckCircle2, Sparkles, Save,
  BookOpen, Languages, Settings2, ShieldCheck, Bell, Moon, Sun, KeyRound, AlertCircle, LogOut, UserCog, Smartphone, Users, Globe,
} from 'lucide-react-native';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useLanguage } from '../../context/LanguageContext';
import { FontSize, FontWeight, Radius, Spacing, Fonts } from '../../utils/theme';
import { fetchProfile, updateProfile } from '../../api/careers';
import { apiClient } from '../../api/client';
import { SelectField } from '../../components/SelectField';
import { Field, SectionHeader, TagInput } from '../../components/ProfileFormParts';
import { InstitutionField } from '../../components/InstitutionField';
import { normalizeStream, streamsForLevel } from '../../config/access';
import { skillSuggestionsForLevel } from '../../config/classSuggestions';
import { cleanPersonName, nameProblem, passwordProblem, phoneProblem } from '../../auth/accountRules';

const GREEN = '#179068';

const PROVINCE_OPTIONS = [
  { value: 'Punjab', label: 'Punjab' },
  { value: 'Sindh', label: 'Sindh' },
  { value: 'KPK', label: 'Khyber Pakhtunkhwa' },
  { value: 'Balochistan', label: 'Balochistan' },
  { value: 'Islamabad', label: 'Islamabad Capital' },
  { value: 'AJK/GB', label: 'Azad Jammu & Kashmir / Gilgit Baltistan' },
];
const PROVINCE_ALIASES: Record<string, string> = {
  punjab: 'Punjab', sindh: 'Sindh', kpk: 'KPK', kp: 'KPK', 'khyber pakhtunkhwa': 'KPK', balochistan: 'Balochistan',
  islamabad: 'Islamabad', 'islamabad capital': 'Islamabad', 'islamabad capital territory': 'Islamabad',
  ajk: 'AJK/GB', gb: 'AJK/GB', 'ajk/gb': 'AJK/GB', 'azad jammu & kashmir': 'AJK/GB', 'azad jammu and kashmir': 'AJK/GB',
  'gilgit baltistan': 'AJK/GB', 'azad jammu & kashmir / gilgit baltistan': 'AJK/GB',
};
const normalizeProvince = (v?: string | null) => { const raw = String(v ?? '').trim(); return raw ? PROVINCE_ALIASES[raw.toLowerCase()] || raw : ''; };
const provinceOptionsFor = (v?: string | null) => {
  const n = normalizeProvince(v);
  return n && !PROVINCE_OPTIONS.some((o) => o.value === n || o.label === n) ? [{ value: n, label: String(v).trim() }, ...PROVINCE_OPTIONS] : PROVINCE_OPTIONS;
};
const withSaved = (opts: { value: string; label: string }[], v?: string) => (v && !opts.some((o) => o.value === v || o.label === v) ? [{ value: v, label: v }, ...opts] : opts);

const MENTOR_EXPERTISE = [
  'Medical admissions (MDCAT)', 'Engineering admissions (ECAT / NET)', 'Computer science & IT', 'Business & commerce',
  'Study abroad', 'Scholarships', 'Career counselling', 'Interview preparation', 'Resume review', 'Freelancing',
];
const MENTOR_SUBJECTS = ['Mathematics', 'Physics', 'Chemistry', 'Biology', 'Computer Science', 'English', 'Accounting', 'Economics', 'Urdu'];
const SESSION_MODES = [{ value: 'Online', label: 'Online' }, { value: 'In-person', label: 'In person' }, { value: 'Both', label: 'Online & in person' }];
const INTEREST_SUGGESTIONS = ['Reading', 'Coding', 'Gaming', 'Photography', 'Volunteering', 'Sports', 'Music', 'Art', 'Robotics', 'Debates'];
const LANGUAGE_SUGGESTIONS = ['English', 'Urdu', 'Punjabi', 'Sindhi', 'Pashto', 'Balochi', 'Saraiki', 'Arabic'];

const EMPTY_MENTOR = { headline: '', organization: '', expertise: [] as string[], subjects: [] as string[], yearsExperience: '', availability: '', sessionMode: '', maxMentees: '', linkedinUrl: '' };
const DEFAULT_PREFS = { emailNotif: true, alertEmails: true, inAppAlerts: true, pushNotif: false, mentorRequests: true, marketingOptin: false };

const skillNames = (list: any) => (Array.isArray(list) ? list.map((s: any) => (typeof s === 'string' ? s : s?.name)).filter(Boolean) : []);
const profileStream = (p: any) => p?.education?.stream || p?.preferredStream || '';
const profileInstitution = (p: any) => p?.education?.institution || p?.institution || '';

function toForm(p: any = {}, user: any) {
  const mp = p?.mentorProfile || {};
  return {
    firstName: p?.firstName ?? user?.firstName ?? '',
    lastName: p?.lastName ?? user?.lastName ?? '',
    phone: p?.phone ?? '',
    city: p?.city ?? '',
    province: normalizeProvince(p?.province),
    institution: profileInstitution(p),
    preferredStream: profileStream(p),
    graduationYear: p?.graduationYear ? String(p.graduationYear) : '',
    targetCareer: p?.targetCareer ?? '',
    bio: p?.bio ?? '',
    languages: Array.isArray(p?.languages) ? p.languages as string[] : [],
    interests: Array.isArray(p?.interests) ? p.interests as string[] : [],
    skills: skillNames(p?.skills) as string[],
    preferences: { ...DEFAULT_PREFS, ...(p?.preferences || {}) } as Record<string, any>,
    mentor: {
      ...EMPTY_MENTOR, ...mp,
      expertise: Array.isArray(mp.expertise) ? mp.expertise : [],
      subjects: Array.isArray(mp.subjects) ? mp.subjects : [],
      yearsExperience: mp.yearsExperience == null ? '' : String(mp.yearsExperience),
      maxMentees: mp.maxMentees == null ? '' : String(mp.maxMentees),
      sessionMode: mp.sessionMode ?? '',
    },
  };
}
type Form = ReturnType<typeof toForm>;
const errMsg = (e: any, fb: string) => e?.response?.data?.error || e?.errors?.[0]?.message || e?.message || fb;

export function SettingsScreen({ onNavigate }: { onNavigate?: (route: string) => void }) {
  const { user, logout, refreshUser } = useAuth();
  const { user: clerkUser } = useUser();
  const { dark, setPreference, colors: c } = useTheme();
  const { language, setLanguage } = useLanguage();
  const isMentor = String(user?.role || '').toUpperCase() === 'MENTOR';

  const [tab, setTab] = useState<'profile' | 'account' | 'preferences'>('profile');
  const [serverProfile, setServerProfile] = useState<any>(null);
  const [form, setForm] = useState<Form>(() => toForm({}, user));
  const [loading, setLoading] = useState(true);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [saveError, setSaveError] = useState('');
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; title: string; message: string } | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState('');
  const [photoUrl, setPhotoUrl] = useState<string>(user?.avatarUrl || '');
  const [prefNotice, setPrefNotice] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);

  useEffect(() => {
    let alive = true;
    fetchProfile()
      .then((p) => { if (!alive) return; setServerProfile(p); setForm(toForm(p, user)); setPhotoUrl(p?.avatarUrl || user?.avatarUrl || ''); })
      .catch((e) => alive && setSaveError(errMsg(e, 'Could not load your profile.')))
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const baseline = useMemo(() => JSON.stringify(toForm(serverProfile || {}, user)), [serverProfile, user]);
  const isDirty = !loading && JSON.stringify(form) !== baseline;
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }));
  const setMentor = (k: keyof typeof EMPTY_MENTOR, v: any) => setForm((f) => ({ ...f, mentor: { ...f.mentor, [k]: v } }));
  const edu = serverProfile?.education;
  const level = edu?.level || serverProfile?.educationLevel;

  const savePrefs = async (patch: Record<string, any>) => {
    const before = form.preferences;
    const next = { ...(serverProfile?.preferences || {}), ...before, ...patch };
    setForm((f) => ({ ...f, preferences: { ...f.preferences, ...patch } }));
    try {
      await updateProfile({ preferences: next });
      setServerProfile((sp: any) => ({ ...(sp || {}), preferences: next }));
      setPrefNotice({ tone: 'ok', text: 'Saved.' });
      setTimeout(() => setPrefNotice((n) => (n?.tone === 'ok' ? null : n)), 1500);
    } catch (e) {
      setForm((f) => ({ ...f, preferences: before }));
      setPrefNotice({ tone: 'error', text: errMsg(e, 'Could not save your preference.') });
    }
  };

  const handleSave = async () => {
    const first = cleanPersonName(form.firstName);
    const last = cleanPersonName(form.lastName);
    const next = {
      firstName: first ? (nameProblem(first, 'First name') || '') : 'Enter your first name.',
      lastName: last ? (nameProblem(last, 'Last name') || '') : '',
      phone: phoneProblem(form.phone) || '',
      graduationYear: !form.graduationYear || /^(19|20|21)\d\d$/.test(form.graduationYear) ? '' : 'Enter a 4-digit year.',
      linkedinUrl: !isMentor || !form.mentor.linkedinUrl || /^https?:\/\//i.test(form.mentor.linkedinUrl) ? '' : 'Link must start with https://',
    };
    setErrors(next);
    if (Object.values(next).some(Boolean)) {
      setTab('profile'); setSaveState('idle'); setSaveError('Fix the highlighted fields, then save again.');
      return;
    }
    setSaveState('saving'); setSaveError('');
    const body: Record<string, any> = {
      phone: form.phone.trim(), city: form.city.trim(), province: normalizeProvince(form.province),
      bio: form.bio.trim(), languages: form.languages, preferences: form.preferences,
    };
    if (first) body.firstName = first;
    if (last) body.lastName = last;
    if (isMentor) {
      body.mentorProfile = {
        ...form.mentor,
        yearsExperience: form.mentor.yearsExperience === '' ? null : Number(form.mentor.yearsExperience),
        maxMentees: form.mentor.maxMentees === '' ? null : Number(form.mentor.maxMentees),
      };
    } else {
      Object.assign(body, {
        institution: form.institution.trim(),
        preferredStream: normalizeStream(form.preferredStream) || form.preferredStream,
        graduationYear: form.graduationYear ? Number(form.graduationYear) : null,
        targetCareer: form.targetCareer.trim(),
        skills: form.skills,
        interests: form.interests,
      });
    }
    try {
      await updateProfile(body);
      const fresh = await fetchProfile();
      setServerProfile(fresh); setForm(toForm(fresh, user));
      void refreshUser();
      setSaveState('saved');
      setNotice({ tone: 'success', title: 'Data updated and saved', message: 'Your profile has been saved. The options you selected will stay selected when you reopen this page.' });
    } catch (e) {
      const m = errMsg(e, 'Something went wrong while saving. Please try again.');
      setSaveError(m); setSaveState('error');
      setNotice({ tone: 'error', title: 'Could not save', message: m });
    }
  };

  const uploadPhoto = async () => {
    setPhotoError('');
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8, allowsEditing: true, aspect: [1, 1], base64: true });
    if (res.canceled || !res.assets?.[0]) return;
    const a = res.assets[0];
    if (a.fileSize && a.fileSize > 5 * 1024 * 1024) { setPhotoError('Image must be under 5 MB.'); return; }
    if (!clerkUser || !a.base64) { setPhotoError('Upload failed.'); return; }
    setPhotoBusy(true);
    try {
      const img = await clerkUser.setProfileImage({ file: `data:${a.mimeType || 'image/jpeg'};base64,${a.base64}` });
      const url = (img as any)?.publicUrl || clerkUser.imageUrl;
      await apiClient.put('/api/profile', { avatarUrl: url }).catch(() => { throw new Error('Photo uploaded but could not be saved. Try again.'); });
      setPhotoUrl(url);
    } catch (e) { setPhotoError(errMsg(e, 'Upload failed.')); } finally { setPhotoBusy(false); }
  };

  const tabs = [
    { id: 'profile' as const, label: 'Profile', Icon: UserCog },
    { id: 'account' as const, label: 'Account', Icon: ShieldCheck },
    { id: 'preferences' as const, label: 'Preferences', Icon: Settings2 },
  ];
  const card = [styles.card, { backgroundColor: c.surface, borderColor: c.border }];

  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.bg }} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
        <View style={{ flex: 1 }}>
          <Text style={{ color: c.text, fontFamily: Fonts.display, fontSize: FontSize['2xl'], fontWeight: FontWeight.semibold }}>Settings</Text>
          <Text style={{ color: c.muted, fontSize: FontSize.sm }}>{isMentor ? 'Your mentor profile, account and preferences.' : 'Your profile, account and preferences.'}</Text>
        </View>
        <SaveStateBadge state={saveState} dirty={isDirty} onSave={handleSave} />
      </View>

      <View style={[styles.tabs, { backgroundColor: c.surface2 }]} accessibilityRole="tablist">
        {tabs.map(({ id, label, Icon }) => {
          const active = tab === id;
          return (
            <TouchableOpacity key={id} onPress={() => setTab(id)} accessibilityRole="tab" accessibilityState={{ selected: active }}
              style={[styles.tabBtn, active && { backgroundColor: c.surface }]}>
              <Icon size={15} color={active ? c.text : c.muted} />
              <Text style={{ color: active ? c.text : c.muted, fontSize: FontSize.sm, fontWeight: active ? FontWeight.medium : FontWeight.normal }}>{label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {!!saveError && <Banner tone="error" text={saveError} />}

      {loading ? (
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', paddingVertical: Spacing.xl }}><ActivityIndicator color={GREEN} /><Text style={{ color: c.muted }}>Loading your settings…</Text></View>
      ) : tab === 'profile' ? (
        <View style={{ gap: Spacing.lg }}>
          <View style={card}>
            <SectionHeader Icon={User} title="Basic information" subtitle="Your name and contact details" />
            <View style={{ flexDirection: 'row', gap: Spacing.md, alignItems: 'center' }}>
              <View style={[styles.avatar, { backgroundColor: 'rgba(16,185,129,0.15)' }]}>
                {photoUrl ? <Image source={{ uri: photoUrl }} style={styles.avatarImg} /> : <Text style={{ color: GREEN, fontSize: 26, fontWeight: FontWeight.bold }}>{(form.firstName || '?').charAt(0).toUpperCase()}</Text>}
              </View>
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={{ color: c.text, fontWeight: FontWeight.semibold, fontSize: FontSize.sm }}>Profile photo</Text>
                <Text style={{ color: c.muted, fontSize: FontSize.xs }}>Square JPG or PNG, under 5 MB. Saved straight away.</Text>
                <TouchableOpacity onPress={uploadPhoto} disabled={photoBusy} style={[styles.ghostBtn, { borderColor: c.border }]}>
                  {photoBusy ? <ActivityIndicator size="small" color={c.text} /> : <Upload size={14} color={c.text} />}
                  <Text style={{ color: c.text, fontSize: FontSize.xs, fontWeight: FontWeight.medium }}>{photoUrl ? 'Change photo' : 'Upload photo'}</Text>
                </TouchableOpacity>
                {!!photoError && <Text style={{ color: '#9c4430', fontSize: FontSize.xs }}>{photoError}</Text>}
              </View>
            </View>
            <Field label="First name" value={form.firstName} onChange={(v) => set('firstName', v)} error={errors.firstName} Icon={User} />
            <Field label="Last name" value={form.lastName} onChange={(v) => set('lastName', v)} error={errors.lastName} Icon={User} />
            <View style={{ gap: 4 }}>
              <Text style={[styles.label, { color: c.muted }]}>Email</Text>
              <View style={[styles.readonly, { borderColor: c.border, backgroundColor: c.surface2 }]}>
                <Mail size={15} color={c.muted} /><Text style={{ color: c.text, flex: 1, fontSize: FontSize.sm }} numberOfLines={1}>{serverProfile?.email || user?.email}</Text>
                <TouchableOpacity onPress={() => setTab('account')}><Text style={{ color: GREEN, fontSize: FontSize.xs, fontWeight: FontWeight.semibold }}>Change</Text></TouchableOpacity>
              </View>
            </View>
            <Field label="Phone (optional)" value={form.phone} onChange={(v) => set('phone', v)} error={errors.phone} Icon={Smartphone} placeholder="e.g. 0300 1234567" keyboard="phone-pad" />
            <Field label="City" value={form.city} onChange={(v) => set('city', v)} Icon={MapPin} />
            <SelectField label="Province / region" value={normalizeProvince(form.province)} onChange={(v) => set('province', normalizeProvince(v))} options={provinceOptionsFor(form.province)} placeholder="Select a province" />
          </View>

          {isMentor ? (
            <View style={card}>
              <SectionHeader Icon={Briefcase} title="Mentor profile" subtitle="What students see when they look for a mentor" color="#2f5a51" />
              <Field label="Headline" value={form.mentor.headline} onChange={(v) => setMentor('headline', v)} Icon={Sparkles} placeholder="e.g. Software engineer helping ICS students into CS" />
              <Field label="Organisation / institution" value={form.mentor.organization} onChange={(v) => setMentor('organization', v)} Icon={Briefcase} />
              <Field label="Years of experience" value={form.mentor.yearsExperience} onChange={(v) => setMentor('yearsExperience', v)} Icon={Calendar} keyboard="numeric" />
              <TagInput label="Areas you guide students in" value={form.mentor.expertise} onChange={(v) => setMentor('expertise', v)} suggestions={MENTOR_EXPERTISE} maxTags={15} />
              <TagInput label="Subjects (optional)" value={form.mentor.subjects} onChange={(v) => setMentor('subjects', v)} suggestions={MENTOR_SUBJECTS} maxTags={15} />
              <SelectField label="Session type" value={form.mentor.sessionMode} onChange={(v) => setMentor('sessionMode', v)} options={withSaved(SESSION_MODES, form.mentor.sessionMode)} placeholder="Select session type" />
              <Field label="Max. students at a time" value={form.mentor.maxMentees} onChange={(v) => setMentor('maxMentees', v)} Icon={Users} keyboard="numeric" />
              <Field label="Availability" value={form.mentor.availability} onChange={(v) => setMentor('availability', v)} Icon={Calendar} placeholder="e.g. Weekdays after 6 pm, Saturdays" />
              <Field label="LinkedIn profile (optional)" value={form.mentor.linkedinUrl} onChange={(v) => setMentor('linkedinUrl', v)} error={errors.linkedinUrl} Icon={Globe} placeholder="https://linkedin.com/in/…" keyboard="url" />
            </View>
          ) : (
            <View style={card}>
              <SectionHeader Icon={GraduationCap} title="Education" subtitle="Your class, stream and school" color="#2f5a51" />
              {(edu?.levelLabel || form.preferredStream || form.institution) ? (
                <View style={[styles.eduSummary, { backgroundColor: 'rgba(37,99,235,0.06)', borderColor: 'rgba(37,99,235,0.2)' }]}>
                  <Text style={{ color: c.text, fontWeight: FontWeight.semibold, fontSize: FontSize.sm }}>{edu?.levelLabel || 'Class not set'}{form.preferredStream ? ` · ${normalizeStream(form.preferredStream)}` : ''}</Text>
                  {!!form.institution && <Text style={{ color: c.muted, fontSize: FontSize.xs }}>{form.institution}</Text>}
                </View>
              ) : null}
              <View style={{ gap: 4 }}>
                <Text style={[styles.label, { color: c.muted }]}>Class / level</Text>
                <View style={[styles.readonly, { borderColor: c.border, backgroundColor: c.surface2 }]}>
                  <BookOpen size={15} color={c.muted} /><Text style={{ color: c.text, flex: 1, fontSize: FontSize.sm }}>{edu?.levelLabel || 'Not set'}</Text>
                  <TouchableOpacity onPress={() => onNavigate?.('pathway')}><Text style={{ color: GREEN, fontSize: FontSize.xs, fontWeight: FontWeight.semibold }}>Change</Text></TouchableOpacity>
                </View>
              </View>
              <SelectField label="Academic stream / group" value={normalizeStream(form.preferredStream) || form.preferredStream}
                onChange={(v) => set('preferredStream', normalizeStream(v) || v)}
                options={withSaved(streamsForLevel(level).map((s) => ({ value: s, label: s })), normalizeStream(form.preferredStream) || form.preferredStream)} placeholder="Select stream" />
              <View style={{ gap: 4 }}>
                <Text style={[styles.label, { color: c.muted }]}>School / college / university</Text>
                <InstitutionField level={level} value={form.institution} onChange={(v) => set('institution', v || '')} />
              </View>
              <Field label="Expected completion year" value={form.graduationYear} onChange={(v) => set('graduationYear', v)} error={errors.graduationYear} Icon={Calendar} placeholder="e.g. 2028" keyboard="numeric" />
              <Field label="Target career (optional)" value={form.targetCareer} onChange={(v) => set('targetCareer', v)} Icon={Target} />
              <TagInput label="Skills" value={form.skills} onChange={(v) => set('skills', v)} suggestions={skillSuggestionsForLevel(level)} maxTags={15} />
              <TagInput label="Interests & hobbies" value={form.interests} onChange={(v) => set('interests', v)} suggestions={INTEREST_SUGGESTIONS} maxTags={12} />
            </View>
          )}

          <View style={card}>
            <SectionHeader Icon={Languages} title="About you" subtitle={isMentor ? 'A short introduction for students' : 'A short introduction for mentors'} color="#2f5a51" />
            <Text style={[styles.label, { color: c.muted }]}>Bio ({form.bio.length}/{isMentor ? 600 : 280})</Text>
            <TextInput value={form.bio} onChangeText={(v) => set('bio', v)} multiline maxLength={isMentor ? 600 : 280}
              style={[styles.input, { minHeight: 96, textAlignVertical: 'top', paddingTop: 10, color: c.text, borderColor: c.border, backgroundColor: c.surface2 }]} accessibilityLabel="Bio" />
            <TagInput label="Languages" value={form.languages} onChange={(v) => set('languages', v)} suggestions={LANGUAGE_SUGGESTIONS} maxTags={8} />
          </View>

          {!(saveState === 'saved' && !isDirty) && (
            <View style={[card, { flexDirection: 'row', alignItems: 'center', gap: Spacing.md }]}>
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Text style={{ color: c.text, fontWeight: FontWeight.bold, fontSize: FontSize.sm }}>Profile Settings</Text>
                  {isDirty && saveState !== 'saving' && <View style={styles.unsaved}><Text style={{ color: '#a96c15', fontSize: 10, fontWeight: FontWeight.bold }}>Unsaved</Text></View>}
                </View>
                <Text style={{ color: c.muted, fontSize: FontSize.xs }}>Changes are saved to your account and also show on the website.</Text>
              </View>
              <TouchableOpacity onPress={handleSave} disabled={saveState === 'saving'} style={[styles.primaryBtn, saveState === 'saving' && { opacity: 0.6 }]}>
                {saveState === 'saving' ? <ActivityIndicator size="small" color="#fff" /> : <Save size={15} color="#fff" />}
                <Text style={styles.primaryText}>{saveState === 'saving' ? 'Saving…' : 'Save Changes'}</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      ) : tab === 'account' ? (
        <AccountTab clerkUser={clerkUser} logout={logout} />
      ) : (
        <View style={{ gap: Spacing.lg }}>
          {prefNotice && <Banner tone={prefNotice.tone === 'error' ? 'error' : 'ok'} text={prefNotice.text} />}
          <View style={card}>
            <SectionHeader Icon={Settings2} title="Appearance & language" subtitle="Applied straight away and remembered on every device you sign in on" color="#2f5a51" />
            <Text style={[styles.label, { color: c.muted }]}>Theme</Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {[{ id: 'light' as const, label: 'Light', I: Sun }, { id: 'dark' as const, label: 'Dark', I: Moon }].map(({ id, label, I }) => {
                const on = (dark ? 'dark' : 'light') === id;
                return (
                  <TouchableOpacity key={id} onPress={() => { setPreference(id); void savePrefs({ theme: id }); }} accessibilityRole="radio" accessibilityState={{ checked: on }}
                    style={[styles.choice, on ? styles.choiceOn : { borderColor: c.border }]}>
                    <I size={15} color={on ? '#0d6349' : c.text} /><Text style={{ color: on ? '#0d6349' : c.text, fontSize: FontSize.sm, fontWeight: FontWeight.medium }}>{label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            <Text style={[styles.label, { color: c.muted }]}>Language</Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {[{ id: 'en' as const, label: 'English' }, { id: 'ur' as const, label: 'اردو' }].map(({ id, label }) => {
                const on = language === id;
                return (
                  <TouchableOpacity key={id} onPress={() => { setLanguage(id); void savePrefs({ language: id }); }} accessibilityRole="radio" accessibilityState={{ checked: on }}
                    style={[styles.choice, on ? styles.choiceOn : { borderColor: c.border }]}>
                    <Languages size={15} color={on ? '#0d6349' : c.text} /><Text style={{ color: on ? '#0d6349' : c.text, fontSize: FontSize.sm, fontWeight: FontWeight.medium }}>{label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          <View style={card}>
            <SectionHeader Icon={Bell} title="Notifications" subtitle="Changes save automatically" color="#c9861f" />
            <Toggle Icon={Bell} checked={form.preferences.inAppAlerts !== false} onChange={(v) => savePrefs({ inAppAlerts: v })}
              label="Pop-up alerts in NexStep" description="Show calendar reminders and new messages as pop-ups while NexStep is open. They always stay in the bell." />
            <Toggle Icon={Mail} checked={form.preferences.emailNotif !== false} onChange={(v) => savePrefs({ emailNotif: v })}
              label="Email notifications" description={isMentor ? 'Email me about session requests, interviews to review and admin messages.' : 'Email me about mentor replies, interview reviews and payments.'} />
            {form.preferences.emailNotif !== false && (
              <Toggle Icon={Calendar} checked={form.preferences.alertEmails !== false} onChange={(v) => savePrefs({ alertEmails: v })}
                label="Calendar alerts by email" description="Also email me my calendar reminders when they are due." />
            )}
            <Toggle Icon={Users} checked={form.preferences.mentorRequests !== false} onChange={(v) => savePrefs({ mentorRequests: v })}
              label={isMentor ? 'Emails about students' : 'Emails about my mentor'} description={isMentor ? 'Session requests, cancellations and mock interviews from your students.' : 'Session replies and interview reviews from your mentor.'} />
            <Toggle Icon={Sparkles} checked={form.preferences.marketingOptin === true} onChange={(v) => savePrefs({ marketingOptin: v })}
              label="Product updates" description="Occasional emails about new NexStep features." />
            {serverProfile && serverProfile.emailDelivery === false && (
              <View style={{ flexDirection: 'row', gap: 6 }}><AlertCircle size={14} color="#a96c15" style={{ marginTop: 2 }} /><Text style={{ color: '#a96c15', fontSize: FontSize.xs, flex: 1 }}>Email sending is not set up on this server yet, so emails are not sent for now. Your choices are saved and apply once it is.</Text></View>
            )}
          </View>
        </View>
      )}

      {notice && (
        <View style={[styles.notice, { backgroundColor: notice.tone === 'success' ? 'rgba(16,185,129,0.1)' : 'rgba(239,68,68,0.1)', borderColor: notice.tone === 'success' ? 'rgba(16,185,129,0.35)' : 'rgba(239,68,68,0.35)' }]} accessibilityRole={notice.tone === 'error' ? 'alert' : undefined}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            {notice.tone === 'success' ? <CheckCircle2 size={18} color="#0d6349" /> : <AlertCircle size={18} color="#7f3829" />}
            <Text style={{ color: notice.tone === 'success' ? '#0d6349' : '#7f3829', fontWeight: FontWeight.bold, flex: 1 }}>{notice.title}</Text>
            <TouchableOpacity onPress={() => { setNotice(null); if (saveState === 'saved' || saveState === 'error') setSaveState('idle'); }} accessibilityLabel="Close"><X size={18} color={c.muted} /></TouchableOpacity>
          </View>
          <Text style={{ color: c.text, fontSize: FontSize.sm }}>{notice.message}</Text>
        </View>
      )}
    </ScrollView>
  );
}

function AccountTab({ clerkUser, logout }: { clerkUser: any; logout: () => Promise<void> }) {
  const { colors: c } = useTheme();
  const [manage, setManage] = useState(false);
  const [cur, setCur] = useState('');
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  const hasPassword = Boolean(clerkUser?.passwordEnabled);

  const changePassword = useCallback(async () => {
    setMsg(null);
    if (hasPassword && !cur) { setMsg({ tone: 'error', text: 'Enter your current password.' }); return; }
    const problem = passwordProblem(pw);
    if (problem) { setMsg({ tone: 'error', text: problem }); return; }
    if (pw !== pw2) { setMsg({ tone: 'error', text: 'The new passwords do not match.' }); return; }
    setBusy(true);
    try {
      await clerkUser.updatePassword(hasPassword ? { currentPassword: cur, newPassword: pw, signOutOfOtherSessions: true } : { newPassword: pw, signOutOfOtherSessions: true });
      setCur(''); setPw(''); setPw2('');
      setMsg({ tone: 'ok', text: 'Password changed. Other devices were signed out.' });
    } catch (e) { setMsg({ tone: 'error', text: errMsg(e, 'Could not change your password.') }); } finally { setBusy(false); }
  }, [clerkUser, cur, pw, pw2, hasPassword]);

  const input = [styles.input, { color: c.text, borderColor: c.border, backgroundColor: c.surface2 }];
  return (
    <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
      <SectionHeader Icon={ShieldCheck} title="Account & security" subtitle="Email, password, two-step verification and connected accounts" />
      <Text style={{ color: c.muted, fontSize: FontSize.sm, lineHeight: 20 }}>
        Sign-in details are managed securely by Clerk. Use “Manage account” to change your password here. To change your email, turn on two-step verification, connect Google or sign out other devices, use Manage account on the NexStep website.
      </Text>
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        <TouchableOpacity onPress={() => setManage((m) => !m)} disabled={!clerkUser} style={[styles.primaryBtn, !clerkUser && { opacity: 0.5 }]}>
          <KeyRound size={15} color="#fff" /><Text style={styles.primaryText}>Manage account</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => Alert.alert('Sign out', 'Are you sure?', [{ text: 'Cancel', style: 'cancel' }, { text: 'Sign out', style: 'destructive', onPress: () => { void logout(); } }])}
          style={[styles.ghostBtn, { borderColor: c.border, height: 40 }]}>
          <LogOut size={15} color={c.text} /><Text style={{ color: c.text, fontSize: FontSize.sm, fontWeight: FontWeight.medium }}>Sign out</Text>
        </TouchableOpacity>
      </View>
      {manage && (
        <View style={{ gap: 8, marginTop: 4 }}>
          <Text style={{ color: c.text, fontWeight: FontWeight.semibold }}>{hasPassword ? 'Change password' : 'Set a password'}</Text>
          {hasPassword && <TextInput value={cur} onChangeText={setCur} secureTextEntry placeholder="Current password" placeholderTextColor={c.muted} style={input} autoComplete="current-password" accessibilityLabel="Current password" />}
          <TextInput value={pw} onChangeText={setPw} secureTextEntry placeholder="New password" placeholderTextColor={c.muted} style={input} autoComplete="new-password" accessibilityLabel="New password" />
          <TextInput value={pw2} onChangeText={setPw2} secureTextEntry placeholder="Confirm new password" placeholderTextColor={c.muted} style={input} autoComplete="new-password" accessibilityLabel="Confirm new password" />
          {msg && <Text style={{ color: msg.tone === 'ok' ? '#0d6349' : '#7f3829', fontSize: FontSize.sm }} accessibilityRole={msg.tone === 'error' ? 'alert' : undefined}>{msg.text}</Text>}
          <TouchableOpacity onPress={changePassword} disabled={busy} style={[styles.primaryBtn, busy && { opacity: 0.6 }]}>
            {busy ? <ActivityIndicator size="small" color="#fff" /> : <Save size={15} color="#fff" />}<Text style={styles.primaryText}>Save password</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}




function Toggle({ checked, onChange, label, description, Icon }: { checked: boolean; onChange: (v: boolean) => void; label: string; description?: string; Icon?: any }) {
  const { colors: c } = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start', paddingVertical: 6 }}>
      {Icon && <View style={[styles.secIcon, { width: 32, height: 32, backgroundColor: c.surface2 }]}><Icon size={15} color={c.muted} /></View>}
      <View style={{ flex: 1 }}>
        <Text style={{ color: c.text, fontSize: FontSize.sm, fontWeight: FontWeight.semibold }}>{label}</Text>
        {!!description && <Text style={{ color: c.muted, fontSize: FontSize.xs, lineHeight: 17 }}>{description}</Text>}
      </View>
      <Switch value={checked} onValueChange={onChange} trackColor={{ true: GREEN }} accessibilityLabel={label} />
    </View>
  );
}

function SaveStateBadge({ state, dirty, onSave }: { state: string; dirty: boolean; onSave: () => void }) {
  const { colors: c } = useTheme();
  if (state === 'saved') return <View style={[styles.badge, { backgroundColor: 'rgba(16,185,129,0.1)' }]}><CheckCircle2 size={13} color="#0d6349" /><Text style={{ color: '#0d6349', fontSize: 11, fontWeight: FontWeight.bold }}>All changes saved</Text></View>;
  if (state === 'saving') return <View style={[styles.badge, { backgroundColor: c.surface2 }]}><ActivityIndicator size="small" color={c.muted} /><Text style={{ color: c.muted, fontSize: 11, fontWeight: FontWeight.bold }}>Saving…</Text></View>;
  if (dirty) return <TouchableOpacity onPress={onSave} style={[styles.badge, { backgroundColor: '#0f7a58' }]}><Save size={13} color="#fff" /><Text style={{ color: '#fff', fontSize: 11, fontWeight: FontWeight.bold }}>Save Changes</Text></TouchableOpacity>;
  return <View style={[styles.badge, { backgroundColor: c.surface2 }]}><CheckCircle2 size={13} color={c.muted} /><Text style={{ color: c.muted, fontSize: 11, fontWeight: FontWeight.bold }}>Up to date</Text></View>;
}

function Banner({ tone, text }: { tone: 'ok' | 'error'; text: string }) {
  const ok = tone === 'ok';
  return (
    <View style={[styles.banner, { backgroundColor: ok ? 'rgba(16,185,129,0.08)' : 'rgba(239,68,68,0.08)', borderColor: ok ? 'rgba(16,185,129,0.3)' : 'rgba(239,68,68,0.3)' }]} accessibilityRole={ok ? undefined : 'alert'}>
      {ok ? <CheckCircle2 size={15} color="#0d6349" /> : <AlertCircle size={15} color="#7f3829" />}
      <Text style={{ color: ok ? '#0d6349' : '#7f3829', fontSize: FontSize.sm, flex: 1 }}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.lg, paddingBottom: 80, gap: Spacing.lg },
  card: { borderRadius: Radius['2xl'], borderWidth: 1, padding: Spacing.lg, gap: Spacing.md },
  tabs: { flexDirection: 'row', padding: 4, borderRadius: Radius.lg, gap: 4 },
  tabBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, height: 38, borderRadius: Radius.md },
  label: { fontSize: 12, fontWeight: FontWeight.semibold },
  input: { borderWidth: 1, borderRadius: Radius.xl, paddingHorizontal: Spacing.md, minHeight: 44, fontSize: FontSize.sm },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: Radius.xl, paddingHorizontal: Spacing.md },
  readonly: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: Radius.xl, paddingHorizontal: Spacing.md, minHeight: 44 },
  avatar: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  avatarImg: { width: 64, height: 64 },
  ghostBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', borderWidth: 1, borderRadius: Radius.lg, paddingHorizontal: 12, paddingVertical: 7 },
  primaryBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, height: 40, borderRadius: Radius.lg, backgroundColor: '#0f7a58', paddingHorizontal: 14 },
  primaryText: { color: '#fff', fontSize: FontSize.sm, fontWeight: FontWeight.semibold },
  secIcon: { width: 36, height: 36, borderRadius: Radius.lg, alignItems: 'center', justifyContent: 'center' },
  eduSummary: { borderWidth: 1, borderRadius: Radius.xl, padding: Spacing.md, gap: 2 },
  tagBox: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, borderWidth: 1, borderRadius: Radius.xl, padding: 8, minHeight: 44 },
  tag: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(16,185,129,0.12)', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  suggest: { borderWidth: 1, borderRadius: Radius.lg, paddingVertical: 4 },
  suggestRow: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8 },
  choice: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, height: 40, borderRadius: Radius.xl, borderWidth: 1 },
  choiceOn: { borderColor: GREEN, backgroundColor: 'rgba(16,185,129,0.1)' },
  unsaved: { backgroundColor: 'rgba(245,158,11,0.15)', paddingHorizontal: 6, paddingVertical: 1, borderRadius: 999 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999 },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: Spacing.md, borderRadius: Radius.lg, borderWidth: 1 },
  notice: { borderWidth: 1, borderRadius: Radius.xl, padding: Spacing.md, gap: 6 },
});
