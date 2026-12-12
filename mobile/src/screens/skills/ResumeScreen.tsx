/**
 * Resume Builder — the mobile version of the website's tabs/ResumeTab.jsx: the same seven
 * sections (personal, summary, education, experience, skills, projects, certifications),
 * auto-save on the device, Import From Profile, Reset, an Edit / Preview switch and a PDF export.
 */
import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TextInput, TouchableOpacity, ActivityIndicator, Alert } from 'react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { File, Paths } from 'expo-file-system';
import {
  FileText, Edit3, Eye, User, RotateCcw, Printer, AlertTriangle, ChevronDown, AlignLeft, GraduationCap, Briefcase, Code2,
  FolderKanban, Award, Plus, Trash2, X, Check, Loader2, ScanSearch,
} from 'lucide-react-native';
import { apiClient } from '../../api/client';
import { CvResults } from '../../components/CvResults';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { FontSize, FontWeight, Radius, Spacing } from '../../utils/theme';
import { fetchProfile } from '../../api/careers';
import { parseEmail, phoneProblem } from '../../auth/accountRules';

const GREEN = '#0f7a58';
const STORE = new File(Paths.document, 'nexstep_resume_data.json');

type Edu = { id: string; institution: string; degree: string; yearRange: string; cgpa: string; description: string };
type Exp = { id: string; company: string; role: string; dateRange: string; bullets: string[] };
type Proj = { id: string; title: string; techStack: string[]; link: string; description: string };
type Cert = { id: string; name: string; issuer: string; year: string; link: string };
type Resume = {
  personal: { fullName: string; jobTitle: string; email: string; phone: string; city: string; linkedin: string; portfolio: string };
  objective: string; education: Edu[]; experience: Exp[]; skills: string[]; projects: Proj[]; certifications: Cert[];
};
type SectionKey = 'personal' | 'objective' | 'education' | 'experience' | 'skills' | 'projects' | 'certifications';

const EMPTY: Resume = {
  personal: { fullName: '', jobTitle: '', email: '', phone: '', city: '', linkedin: '', portfolio: '' },
  objective: '', education: [], experience: [], skills: [], projects: [], certifications: [],
};
const genId = (p: string) => `${p}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
const skillName = (v: any) => (typeof v === 'string' ? v.trim() : String(v?.name ?? v?.skill ?? v?.title ?? '').trim());
const uniqueSkills = (list: any[]) => [...new Set(list.map(skillName).filter(Boolean))];
const esc = (s: string) => String(s || '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch] as string));

function normalize(v: any): Resume | null {
  if (!v || typeof v !== 'object') return null;
  return {
    ...EMPTY, ...v,
    personal: { ...EMPTY.personal, ...(v.personal ?? {}) },
    education: Array.isArray(v.education) ? v.education : [],
    experience: (Array.isArray(v.experience) ? v.experience : []).map((e: any) => ({ ...e, bullets: Array.isArray(e?.bullets) ? e.bullets : [] })),
    skills: uniqueSkills(Array.isArray(v.skills) ? v.skills : []),
    projects: (Array.isArray(v.projects) ? v.projects : []).map((p: any) => ({ ...p, techStack: Array.isArray(p?.techStack) ? p.techStack : [] })),
    certifications: Array.isArray(v.certifications) ? v.certifications : [],
  };
}

function resumeHtml(r: Resume) {
  const p = r.personal;
  const contact = [p.email, p.phone, p.city, p.linkedin, p.portfolio].filter(Boolean).map(esc).join(' &nbsp;·&nbsp; ');
  const h2 = (t: string) => `<h2>${t}</h2>`;
  return `<html><head><meta name="viewport" content="width=device-width, initial-scale=1" /><style>
    @page{size:A4;margin:16mm}body{font-family:Helvetica,Arial,sans-serif;color:#12201a;font-size:12px}
    h1{margin:0;font-size:28px;text-transform:uppercase;letter-spacing:-0.5px}.sub{color:#0f7a58;font-weight:700;margin-top:4px}
    .contact{color:#475569;margin:8px 0 14px;font-size:11px}h2{font-size:11px;letter-spacing:2px;text-transform:uppercase;border-bottom:1px solid #e4dccd;padding-bottom:4px;margin:18px 0 8px}
    .row{display:flex;justify-content:space-between;gap:12px}.b{font-weight:700}.m{color:#5d6a63}ul{margin:4px 0;padding-left:16px}
    .tag{display:inline-block;background:#efe8db;border-radius:4px;padding:2px 6px;margin:2px;font-size:10px}.item{margin-bottom:10px}</style></head><body>
    <h1>${esc(p.fullName || 'Your Name Here')}</h1>${p.jobTitle ? `<div class="sub">${esc(p.jobTitle)}</div>` : ''}<div class="contact">${contact}</div>
    ${r.objective ? h2('Professional Summary') + `<p>${esc(r.objective)}</p>` : ''}
    ${r.education.length ? h2('Education') + r.education.map((e) => `<div class="item"><div class="row"><div><div class="b">${esc(e.degree)}</div><div>${esc(e.institution)}</div></div><div class="m" style="text-align:right">${e.cgpa ? `<div>${esc(e.cgpa)}</div>` : ''}<div>${esc(e.yearRange)}</div></div></div>${e.description ? `<div class="m">${esc(e.description)}</div>` : ''}</div>`).join('') : ''}
    ${r.experience.length ? h2('Experience') + r.experience.map((e) => `<div class="item"><div class="row"><div><div class="b">${esc(e.role)}</div><div>${esc(e.company)}</div></div><div class="m">${esc(e.dateRange)}</div></div>${e.bullets.filter(Boolean).length ? `<ul>${e.bullets.filter(Boolean).map((b) => `<li>${esc(b)}</li>`).join('')}</ul>` : ''}</div>`).join('') : ''}
    ${r.projects.length ? h2('Projects') + r.projects.map((pr) => `<div class="item"><div class="row"><div class="b">${esc(pr.title)}</div>${pr.link ? `<div class="m">${esc(pr.link)}</div>` : ''}</div>${pr.techStack.map((t) => `<span class="tag">${esc(t)}</span>`).join('')}${pr.description ? `<div>${esc(pr.description)}</div>` : ''}</div>`).join('') : ''}
    ${r.certifications.length ? h2('Certifications') + r.certifications.map((c) => `<div class="item row"><div><span class="b">${esc(c.name)}</span> — ${esc(c.issuer)}</div><div class="m">${esc(c.year)}</div></div>`).join('') : ''}
    ${r.skills.length ? h2('Core Skills') + r.skills.map((s) => `<span class="tag">${esc(s)}</span>`).join('') : ''}
    </body></html>`;
}

/** The CV being built as plain text, one line per entry, the way an uploaded CV reads. */
export function resumeToText(r: Resume): string {
  const lines: string[] = [];
  if (r.personal.jobTitle) lines.push(r.personal.jobTitle);
  if (r.objective) lines.push(r.objective);
  if (r.education.length) { lines.push('Education'); r.education.forEach((e) => { lines.push([e.degree, e.institution, e.yearRange, e.cgpa].filter(Boolean).join(' · ')); if (e.description) lines.push(e.description); }); }
  if (r.experience.length) { lines.push('Experience'); r.experience.forEach((e) => { lines.push([e.role, e.company, e.dateRange].filter(Boolean).join(' · ')); lines.push(...e.bullets.filter(Boolean)); }); }
  if (r.projects.length) { lines.push('Projects'); r.projects.forEach((p) => { lines.push([p.title, p.techStack.join(', ')].filter(Boolean).join(' · ')); if (p.description) lines.push(p.description); }); }
  if (r.certifications.length) { lines.push('Certifications'); r.certifications.forEach((x) => lines.push([x.name, x.issuer, x.year].filter(Boolean).join(' · '))); }
  if (r.skills.length) lines.push(`Skills: ${r.skills.join(', ')}`);
  return lines.join('\n');
}

/** Reads the keywords of the CV being built and shows what they match (jobs, careers, degrees, courses). */
function ResumeMatches({ resume }: { resume: Resume }) {
  const { colors: c } = useTheme();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<any>(null);
  const text = resumeToText(resume);
  const enough = text.replace(/\s/g, '').length >= 40;
  const run = async () => {
    setBusy(true); setError('');
    try {
      const { data } = await apiClient.post('/api/cv/analyze', { text, targetTitle: resume.personal.jobTitle || '' }, { timeout: 60000 });
      setResult(data.data);
    } catch (e: any) {
      setError(e?.response?.data?.error || e?.message || 'Could not read this CV. Please try again.');
    } finally { setBusy(false); }
  };
  return (
    <View style={{ gap: Spacing.md }}>
      <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border, gap: Spacing.sm }]}>
        <Text style={{ color: c.text, fontWeight: FontWeight.extrabold, fontSize: FontSize.lg }}>What this CV matches</Text>
        <Text style={{ color: c.muted, fontSize: FontSize.sm, lineHeight: 20 }}>NexStep reads the skills, roles and subjects in your CV and finds related jobs, careers, degrees and courses.</Text>
        <TouchableOpacity onPress={run} disabled={!enough || busy} accessibilityRole="button"
          style={{ flexDirection: 'row', gap: 8, backgroundColor: c.primary, borderRadius: Radius.lg, paddingVertical: 12, alignItems: 'center', justifyContent: 'center', opacity: !enough || busy ? 0.5 : 1 }}>
          {busy ? <ActivityIndicator color={c.onPrimary} size="small" /> : <ScanSearch size={16} color={c.onPrimary} />}
          <Text style={{ color: c.onPrimary, fontWeight: FontWeight.bold, fontSize: FontSize.sm }}>{busy ? 'Reading your CV…' : result ? 'Check again' : 'Find matches'}</Text>
        </TouchableOpacity>
        {!enough && <Text style={{ color: c.muted, fontSize: FontSize.xs }}>Add your education, experience or skills first.</Text>}
        {!!error && <Text style={{ color: c.danger, fontSize: FontSize.sm }} accessibilityRole="alert">{error}</Text>}
      </View>
      {result && <CvResults result={result} title="Keywords in your CV" />}
    </View>
  );
}

export function ResumeScreen() {
  const { colors: c } = useTheme();
  const { user } = useAuth();
  const [data, setData] = useState<Resume>(EMPTY);
  const [profile, setProfile] = useState<any>(null);
  const [loaded, setLoaded] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [view, setView] = useState<'edit' | 'preview'>('edit');
  const [open, setOpen] = useState<Record<SectionKey, boolean>>({ personal: true, objective: false, education: true, experience: false, skills: true, projects: false, certifications: false });
  const [confirmReset, setConfirmReset] = useState(false);
  const [printError, setPrintError] = useState('');
  const [exporting, setExporting] = useState(false);
  const [skillInput, setSkillInput] = useState('');
  const first = useRef(true);

  const profileName = profile?.name || [user?.firstName, user?.lastName].filter(Boolean).join(' ');
  const profileEmail = profile?.email || user?.email || '';

  // Load the saved resume, or start from the profile like the website does.
  useEffect(() => {
    (async () => {
      const p = await fetchProfile().catch(() => null);
      setProfile(p);
      let saved: Resume | null = null;
      try { if (STORE.exists) saved = normalize(JSON.parse(await STORE.text())); } catch { /* start fresh */ }
      setData(saved || {
        ...EMPTY,
        personal: { ...EMPTY.personal, fullName: p?.name || [user?.firstName, user?.lastName].filter(Boolean).join(' '), email: p?.email || user?.email || '', city: p?.city ? `${p.city}, Pakistan` : '' },
        skills: uniqueSkills(Array.isArray(p?.skills) ? p.skills : []),
      });
      setLoaded(true);
    })();
  }, [user?.firstName, user?.lastName, user?.email]);

  // Auto-save shortly after each change.
  useEffect(() => {
    if (!loaded) return;
    if (first.current) { first.current = false; return; }
    setSaveStatus('saving');
    const t = setTimeout(() => {
      try { STORE.write(JSON.stringify(data)); setSaveStatus('saved'); setTimeout(() => setSaveStatus('idle'), 1500); } catch { setSaveStatus('idle'); }
    }, 400);
    return () => clearTimeout(t);
  }, [data, loaded]);

  const set = (fn: (r: Resume) => Resume) => setData((r) => fn(r));
  const setPersonal = (k: keyof Resume['personal'], v: string) => set((r) => ({ ...r, personal: { ...r.personal, [k]: v } }));
  const upd = <K extends 'education' | 'experience' | 'projects' | 'certifications'>(key: K, id: string, patch: Partial<Resume[K][number]>) =>
    set((r) => ({ ...r, [key]: (r[key] as any[]).map((x) => (x.id === id ? { ...x, ...patch } : x)) }));
  const del = (key: 'education' | 'experience' | 'projects' | 'certifications', id: string) => set((r) => ({ ...r, [key]: (r[key] as any[]).filter((x) => x.id !== id) }));
  const add = (key: 'education' | 'experience' | 'projects' | 'certifications', item: any) => {
    set((r) => ({ ...r, [key]: [...(r[key] as any[]), item] }));
    setOpen((o) => ({ ...o, [key]: true }));
  };
  const addSkills = (raw: string) => {
    const parts = raw.split(',').map((s) => s.trim()).filter(Boolean);
    if (parts.length) set((r) => ({ ...r, skills: uniqueSkills([...r.skills, ...parts]) }));
    setSkillInput('');
  };

  const importFromProfile = () => set((prev) => {
    const next = { ...prev, personal: { ...prev.personal } };
    if (profileName) next.personal.fullName = profileName;
    if (profile?.city) next.personal.city = `${profile.city}, Pakistan`;
    if (profileEmail) next.personal.email = profileEmail;
    if (profile?.phone) next.personal.phone = profile.phone;
    if (Array.isArray(profile?.skills) && profile.skills.length) next.skills = uniqueSkills([...profile.skills, ...prev.skills]);
    if (profile?.goals && !prev.objective) next.objective = `${profile.goals}.`;
    return next;
  });
  const reset = () => {
    setData({ ...EMPTY, personal: { ...EMPTY.personal, fullName: profileName, city: profile?.city ? `${profile.city}, Pakistan` : '' } });
    setConfirmReset(false);
  };
  const exportPdf = async () => {
    const p = data.personal;
    const problem = (p.email && !parseEmail(p.email, { anyProvider: true }).ok ? parseEmail(p.email, { anyProvider: true }).error : null) || phoneProblem(p.phone);
    if (problem) { setPrintError(`Fix your contact details first: ${problem}`); return; }
    setPrintError(''); setExporting(true);
    try {
      const { uri } = await Print.printToFileAsync({ html: resumeHtml(data) });
      if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: 'Save or share your resume', UTI: 'com.adobe.pdf' });
      else Alert.alert('Resume ready', `Your PDF was saved to ${uri}`);
    } catch (e: any) { Alert.alert('Could not create the PDF', e?.message || 'Please try again.'); }
    finally { setExporting(false); }
  };

  if (!loaded) return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: c.bg }}><ActivityIndicator color={GREEN} /></View>;

  const { personal, objective, education, experience, skills, projects, certifications } = data;
  const emailError = personal.email && !parseEmail(personal.email, { anyProvider: true }).ok ? parseEmail(personal.email, { anyProvider: true }).error : null;
  const phoneError = phoneProblem(personal.phone);
  const input = [styles.input, { color: c.text, borderColor: c.border, backgroundColor: c.bg }];
  const card = [styles.card, { backgroundColor: c.surface, borderColor: c.border }];

  const field = (label: string, value: string, onChange: (v: string) => void, opts: { placeholder?: string; multiline?: boolean; error?: string | null; keyboard?: any; half?: boolean } = {}) => (
    <View style={{ gap: 4, width: opts.half ? '48%' : '100%' }}>
      <Text style={styles.label}>{label}</Text>
      <TextInput value={value} onChangeText={onChange} placeholder={opts.placeholder} placeholderTextColor={c.muted} multiline={opts.multiline}
        keyboardType={opts.keyboard} autoCapitalize={opts.keyboard ? 'none' : 'sentences'} accessibilityLabel={label}
        style={[...input, opts.multiline && { minHeight: 70, textAlignVertical: 'top' }, !!opts.error && { borderColor: '#9c4430' }]} />
      {!!opts.error && <Text style={{ color: '#9c4430', fontSize: 11 }}>{opts.error}</Text>}
    </View>
  );
  const empty = (Icon: any, title: string, description: string) => (
    <View style={[styles.empty, { borderColor: c.border }]}><Icon size={20} color={c.muted} /><Text style={{ color: c.text, fontWeight: FontWeight.bold, fontSize: FontSize.xs }}>{title}</Text><Text style={{ color: c.muted, fontSize: 11, textAlign: 'center' }}>{description}</Text></View>
  );
  const entry = (onRemove: () => void, label: string, children: React.ReactNode, key: string) => (
    <View key={key} style={[styles.entry, { borderColor: c.border, backgroundColor: c.surface2 }]}>
      <TouchableOpacity onPress={onRemove} accessibilityLabel={label} style={styles.remove}><Trash2 size={14} color="#9c4430" /><Text style={{ color: '#9c4430', fontSize: 11, fontWeight: FontWeight.bold }}>Remove</Text></TouchableOpacity>
      <View style={styles.wrap}>{children}</View>
    </View>
  );
  const addBtn = (label: string, onPress: () => void) => (
    <TouchableOpacity onPress={onPress} accessibilityLabel={label} style={[styles.addBtn, { borderColor: c.border }]}><Plus size={14} color={GREEN} /><Text style={{ color: GREEN, fontWeight: FontWeight.bold, fontSize: FontSize.xs }}>{label}</Text></TouchableOpacity>
  );

  const sections: { key: SectionKey; title: string; Icon: any; count?: number; body: React.ReactNode }[] = [
    { key: 'personal', title: 'Personal Information', Icon: User, body: (
      <View style={styles.wrap}>
        {field('Full Name', personal.fullName, (v) => setPersonal('fullName', v))}
        {field('Job Title / Subtitle', personal.jobTitle, (v) => setPersonal('jobTitle', v))}
        {field('Email', personal.email, (v) => setPersonal('email', v), { keyboard: 'email-address', error: emailError })}
        {field('Phone', personal.phone, (v) => setPersonal('phone', v), { placeholder: 'e.g. 0300 1234567', keyboard: 'phone-pad', error: phoneError })}
        {field('City / Location', personal.city, (v) => setPersonal('city', v))}
        {field('LinkedIn', personal.linkedin, (v) => setPersonal('linkedin', v), { placeholder: 'linkedin.com/in/your-profile', keyboard: 'url' })}
        {field('Portfolio / Website', personal.portfolio, (v) => setPersonal('portfolio', v), { placeholder: 'yourdomain.dev or github.com/username', keyboard: 'url' })}
      </View>
    ) },
    { key: 'objective', title: 'Professional Objective / Summary', Icon: AlignLeft, body: (
      <View style={{ gap: 4 }}>
        <TextInput value={objective} onChangeText={(v) => set((r) => ({ ...r, objective: v }))} multiline accessibilityLabel="Professional objective"
          placeholder="A concise 2-3 sentence summary about your background, goals, and key strengths..." placeholderTextColor={c.muted} style={[...input, { minHeight: 100, textAlignVertical: 'top' }]} />
        <Text style={{ color: c.muted, fontSize: 11 }}>Keep it focused and professional</Text>
      </View>
    ) },
    { key: 'education', title: 'Education', Icon: GraduationCap, count: education.length, body: (
      <View style={{ gap: Spacing.sm }}>
        {education.length === 0 && empty(GraduationCap, 'No education entries yet', 'Add your academic qualifications below')}
        {education.map((e) => entry(() => del('education', e.id), 'Remove education entry', <>
          {field('Degree / Qualification', e.degree, (v) => upd('education', e.id, { degree: v }))}
          {field('Institution', e.institution, (v) => upd('education', e.id, { institution: v }))}
          {field('Year Range', e.yearRange, (v) => upd('education', e.id, { yearRange: v }), { placeholder: 'e.g. 2022 – 2024', half: true })}
          {field('CGPA / Percentage / Marks', e.cgpa, (v) => upd('education', e.id, { cgpa: v }), { placeholder: 'e.g. 3.8 CGPA or 85%', half: true })}
          {field('Description (optional)', e.description, (v) => upd('education', e.id, { description: v }), { multiline: true })}
        </>, e.id))}
        {addBtn('Add Education Entry', () => add('education', { id: genId('edu'), institution: 'New Institution Name', degree: 'Degree / Diploma', yearRange: '2024 - 2026', cgpa: '', description: '' }))}
      </View>
    ) },
    { key: 'experience', title: 'Experience', Icon: Briefcase, count: experience.length, body: (
      <View style={{ gap: Spacing.sm }}>
        {experience.length === 0 && empty(Briefcase, 'No work experience yet', 'Add internships, part-time jobs, or freelance work')}
        {experience.map((e) => entry(() => del('experience', e.id), 'Remove experience entry', <>
          {field('Role / Position', e.role, (v) => upd('experience', e.id, { role: v }))}
          {field('Company / Organization', e.company, (v) => upd('experience', e.id, { company: v }))}
          {field('Date Range', e.dateRange, (v) => upd('experience', e.id, { dateRange: v }), { placeholder: 'e.g. Jan 2026 – Present' })}
          <Text style={styles.label}>Key Achievements / Responsibilities</Text>
          {e.bullets.map((b, i) => (
            <View key={i} style={{ flexDirection: 'row', gap: 6, alignItems: 'center', width: '100%' }}>
              <TextInput value={b} onChangeText={(v) => upd('experience', e.id, { bullets: e.bullets.map((x, j) => (j === i ? v : x)) })} multiline style={[...input, { flex: 1 }]} />
              {e.bullets.length > 1 && <TouchableOpacity onPress={() => upd('experience', e.id, { bullets: e.bullets.filter((_, j) => j !== i) })} accessibilityLabel={`Remove bullet ${i + 1}`}><X size={16} color={c.muted} /></TouchableOpacity>}
            </View>
          ))}
          <TouchableOpacity onPress={() => upd('experience', e.id, { bullets: [...e.bullets, 'New achievement or responsibility'] })} accessibilityLabel="Add bullet point" style={styles.inline}><Plus size={13} color={GREEN} /><Text style={{ color: GREEN, fontSize: FontSize.xs, fontWeight: FontWeight.bold }}>Add Bullet</Text></TouchableOpacity>
        </>, e.id))}
        {addBtn('Add Experience Entry', () => add('experience', { id: genId('exp'), company: 'Company Name', role: 'Job Title / Role', dateRange: 'Jan 2026 - Present', bullets: ['Describe your key responsibilities and achievements'] }))}
      </View>
    ) },
    { key: 'skills', title: 'Core Skills', Icon: Code2, count: skills.length, body: (
      <View style={{ gap: Spacing.sm }}>
        {skills.length === 0 && empty(Code2, 'No skills added yet', 'Add your technical and soft skills below')}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {skills.map((s) => (
            <TouchableOpacity key={s} onPress={() => set((r) => ({ ...r, skills: r.skills.filter((x) => x !== s) }))} accessibilityLabel={`Remove skill: ${s}`} style={[styles.tag, { backgroundColor: 'rgba(16,185,129,0.1)' }]}>
              <Text style={{ color: GREEN, fontSize: FontSize.xs, fontWeight: FontWeight.semibold }}>{s}</Text><X size={12} color={GREEN} />
            </TouchableOpacity>
          ))}
        </View>
        <TextInput value={skillInput} accessibilityLabel="Add a skill"
          onChangeText={(v) => (v.includes(',') ? addSkills(v) : setSkillInput(v))} onSubmitEditing={() => addSkills(skillInput)} submitBehavior="submit"
          placeholder={skills.length === 0 ? 'Type a skill, press Enter or comma...' : 'Add more...'} placeholderTextColor={c.muted} style={input} />
        <Text style={{ color: c.muted, fontSize: 11 }}>Press Enter or comma to add · Tap a skill to remove it</Text>
      </View>
    ) },
    { key: 'projects', title: 'Projects', Icon: FolderKanban, count: projects.length, body: (
      <View style={{ gap: Spacing.sm }}>
        {projects.length === 0 && empty(FolderKanban, 'No projects yet', 'Showcase personal projects, classwork, or hackathons')}
        {projects.map((pr) => entry(() => del('projects', pr.id), 'Remove project', <>
          {field('Project Title', pr.title, (v) => upd('projects', pr.id, { title: v }))}
          {field('Tech Stack (comma-separated)', pr.techStack.join(', '), (v) => upd('projects', pr.id, { techStack: v.split(',').map((x) => x.trimStart()).filter((x, i, a) => x || i === a.length - 1) }), { placeholder: 'e.g. React, Node.js, PostgreSQL' })}
          {field('Link (optional)', pr.link, (v) => upd('projects', pr.id, { link: v }), { placeholder: 'github.com/your/project', keyboard: 'url' })}
          {field('Description', pr.description, (v) => upd('projects', pr.id, { description: v }), { multiline: true })}
        </>, pr.id))}
        {addBtn('Add Project', () => add('projects', { id: genId('proj'), title: 'Project Title', techStack: [], link: '', description: 'Brief description of the project, your role, and key outcomes.' }))}
      </View>
    ) },
    { key: 'certifications', title: 'Certifications', Icon: Award, count: certifications.length, body: (
      <View style={{ gap: Spacing.sm }}>
        {certifications.length === 0 && empty(Award, 'No certifications yet', 'Add Coursera, freeCodeCamp, or professional certifications')}
        {certifications.map((ct) => entry(() => del('certifications', ct.id), 'Remove certification', <>
          {field('Certification Name', ct.name, (v) => upd('certifications', ct.id, { name: v }))}
          {field('Issuer / Platform', ct.issuer, (v) => upd('certifications', ct.id, { issuer: v }), { half: true })}
          {field('Year', ct.year, (v) => upd('certifications', ct.id, { year: v }), { half: true, keyboard: 'numeric' })}
          {field('Credential URL (optional)', ct.link, (v) => upd('certifications', ct.id, { link: v }), { keyboard: 'url' })}
        </>, ct.id))}
        {addBtn('Add Certification', () => add('certifications', { id: genId('cert'), name: 'Certification Name', issuer: 'Issuing Organization', year: '2026', link: '' }))}
      </View>
    ) },
  ];

  const preview = (
    <View style={[styles.paper]}>
      <Text style={styles.pName}>{personal.fullName || 'Your Name Here'}</Text>
      {!!personal.jobTitle && <Text style={{ color: GREEN, fontWeight: FontWeight.bold, fontSize: FontSize.sm }}>{personal.jobTitle}</Text>}
      <Text style={styles.pMuted}>{[personal.email, personal.phone, personal.city, personal.linkedin, personal.portfolio].filter(Boolean).join('  ·  ')}</Text>
      {!!objective && <><Text style={styles.pH2}>Professional Summary</Text><Text style={styles.pText}>{objective}</Text></>}
      {education.length > 0 && <><Text style={styles.pH2}>Education</Text>{education.map((e) => (
        <View key={e.id} style={{ marginBottom: 6 }}>
          <View style={styles.pRow}><Text style={[styles.pText, styles.pBold, { flex: 1 }]}>{e.degree}</Text><Text style={styles.pMuted}>{e.yearRange}</Text></View>
          <View style={styles.pRow}><Text style={[styles.pText, { flex: 1 }]}>{e.institution}</Text>{!!e.cgpa && <Text style={styles.pMuted}>{e.cgpa}</Text>}</View>
          {!!e.description && <Text style={styles.pMuted}>{e.description}</Text>}
        </View>))}</>}
      {experience.length > 0 && <><Text style={styles.pH2}>Experience</Text>{experience.map((e) => (
        <View key={e.id} style={{ marginBottom: 6 }}>
          <View style={styles.pRow}><Text style={[styles.pText, styles.pBold, { flex: 1 }]}>{e.role}</Text><Text style={styles.pMuted}>{e.dateRange}</Text></View>
          <Text style={styles.pText}>{e.company}</Text>
          {e.bullets.filter(Boolean).map((b, i) => <Text key={i} style={styles.pText}>•  {b}</Text>)}
        </View>))}</>}
      {projects.length > 0 && <><Text style={styles.pH2}>Projects</Text>{projects.map((pr) => (
        <View key={pr.id} style={{ marginBottom: 6 }}>
          <View style={styles.pRow}><Text style={[styles.pText, styles.pBold, { flex: 1 }]}>{pr.title}</Text>{!!pr.link && <Text style={styles.pMuted}>{pr.link}</Text>}</View>
          {pr.techStack.length > 0 && <Text style={styles.pMuted}>{pr.techStack.join(' · ')}</Text>}
          {!!pr.description && <Text style={styles.pText}>{pr.description}</Text>}
        </View>))}</>}
      {certifications.length > 0 && <><Text style={styles.pH2}>Certifications</Text>{certifications.map((ct) => (
        <View key={ct.id} style={styles.pRow}><Text style={[styles.pText, { flex: 1 }]}><Text style={styles.pBold}>{ct.name}</Text> — {ct.issuer}</Text><Text style={styles.pMuted}>{ct.year}</Text></View>))}</>}
      {skills.length > 0 && <><Text style={styles.pH2}>Core Skills</Text><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>{skills.map((s) => <Text key={s} style={styles.pTag}>{s}</Text>)}</View></>}
    </View>
  );

  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.bg }} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={styles.hero}>
        <View style={{ flexDirection: 'row', gap: Spacing.md, alignItems: 'center' }}>
          <View style={styles.heroIcon}><FileText size={22} color="#fff" strokeWidth={2.2} /></View>
          <View style={{ flex: 1, gap: 2 }}>
            <View style={styles.inline}>
              <Text style={{ color: '#fff', fontSize: FontSize.lg, fontWeight: FontWeight.extrabold }}>Resume Builder</Text>
              <View style={styles.inline}>
                {saveStatus === 'saving' ? <Loader2 size={11} color="#94a3b8" /> : <Check size={11} color={saveStatus === 'saved' ? '#4cc497' : '#94a3b8'} />}
                <Text style={{ color: saveStatus === 'saved' ? '#4cc497' : '#94a3b8', fontSize: 10, fontWeight: FontWeight.bold }}>{saveStatus === 'saving' ? 'Saving...' : saveStatus === 'saved' ? 'Saved' : 'Auto-save enabled'}</Text>
              </View>
            </View>
            <Text style={{ color: '#cbd5e1', fontSize: FontSize.xs }}>Professional A4 resumes tailored for admissions, internships &amp; jobs</Text>
          </View>
        </View>
        <View style={styles.segment}>
          {([['edit', 'Edit', Edit3], ['preview', 'Preview', Eye]] as const).map(([id, label, Icon]) => (
            <TouchableOpacity key={id} onPress={() => setView(id)} accessibilityLabel={`Switch to ${id} view`} accessibilityState={{ selected: view === id }}
              style={[styles.segBtn, view === id && { backgroundColor: 'rgba(255,255,255,0.15)' }]}>
              <Icon size={13} color={view === id ? '#fff' : '#94a3b8'} /><Text style={{ color: view === id ? '#fff' : '#94a3b8', fontSize: FontSize.xs, fontWeight: FontWeight.bold }}>{label}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          <TouchableOpacity onPress={importFromProfile} accessibilityLabel="Import from profile" style={styles.heroBtn}><User size={13} color="#fff" /><Text style={styles.heroBtnText}>Import From Profile</Text></TouchableOpacity>
          <TouchableOpacity onPress={() => setConfirmReset(true)} accessibilityLabel="Reset template" style={styles.heroBtn}><RotateCcw size={13} color="#fff" /><Text style={styles.heroBtnText}>Reset</Text></TouchableOpacity>
          <TouchableOpacity onPress={exportPdf} disabled={exporting} accessibilityLabel="Print or save as PDF" style={[styles.heroBtn, { backgroundColor: GREEN }]}>
            {exporting ? <ActivityIndicator size="small" color="#fff" /> : <Printer size={13} color="#fff" />}<Text style={styles.heroBtnText}>Print / Save PDF</Text>
          </TouchableOpacity>
        </View>
        {!!printError && <Text style={{ color: '#fca5a5', fontSize: FontSize.xs }}>{printError}</Text>}
        {confirmReset && (
          <View style={styles.confirm}>
            <View style={styles.inline}><AlertTriangle size={16} color="#f0b75a" /><Text style={{ color: '#fff', fontWeight: FontWeight.bold }}>Reset Resume Template?</Text></View>
            <Text style={{ color: '#cbd5e1', fontSize: FontSize.xs }}>This will clear all your edits and restore the default template content.</Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TouchableOpacity onPress={() => setConfirmReset(false)} style={styles.heroBtn}><Text style={styles.heroBtnText}>Cancel</Text></TouchableOpacity>
              <TouchableOpacity onPress={reset} style={[styles.heroBtn, { backgroundColor: '#9c4430' }]}><Text style={styles.heroBtnText}>Yes, Reset</Text></TouchableOpacity>
            </View>
          </View>
        )}
      </View>

      {view === 'preview' ? preview : sections.map(({ key, title, Icon, count, body }) => (
        <View key={key} style={card}>
          <TouchableOpacity onPress={() => setOpen((o) => ({ ...o, [key]: !o[key] }))} accessibilityState={{ expanded: open[key] }} style={[styles.inline, { gap: 8 }]}>
            <View style={styles.secIcon}><Icon size={15} color={GREEN} /></View>
            <Text style={{ color: c.text, fontWeight: FontWeight.extrabold, fontSize: FontSize.sm, flex: 1 }}>{title}</Text>
            {!!count && <View style={styles.count}><Text style={{ color: GREEN, fontSize: 11, fontWeight: FontWeight.bold }}>{count}</Text></View>}
            <ChevronDown size={16} color={c.muted} style={{ transform: [{ rotate: open[key] ? '180deg' : '0deg' }] }} />
          </TouchableOpacity>
          {open[key] && body}
        </View>
      ))}

      <ResumeMatches resume={data} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.lg, paddingBottom: 80, gap: Spacing.md },
  hero: { backgroundColor: '#12201a', borderRadius: Radius['2xl'], padding: Spacing.lg, gap: Spacing.md },
  heroIcon: { width: 44, height: 44, borderRadius: Radius.xl, backgroundColor: GREEN, alignItems: 'center', justifyContent: 'center' },
  segment: { flexDirection: 'row', backgroundColor: 'rgba(255,255,255,0.06)', borderRadius: Radius.lg, padding: 3, alignSelf: 'flex-start' },
  segBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, paddingVertical: 6, borderRadius: Radius.md },
  heroBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 7, borderRadius: Radius.lg, backgroundColor: 'rgba(255,255,255,0.1)' },
  heroBtnText: { color: '#fff', fontSize: FontSize.xs, fontWeight: FontWeight.bold },
  confirm: { gap: 8, padding: Spacing.md, borderRadius: Radius.xl, backgroundColor: 'rgba(245,158,11,0.12)', borderWidth: 1, borderColor: 'rgba(245,158,11,0.4)' },
  card: { borderRadius: Radius['2xl'], borderWidth: 1, padding: Spacing.md, gap: Spacing.md },
  secIcon: { width: 30, height: 30, borderRadius: Radius.md, backgroundColor: 'rgba(16,185,129,0.1)', alignItems: 'center', justifyContent: 'center' },
  count: { paddingHorizontal: 7, paddingVertical: 1, borderRadius: 999, backgroundColor: 'rgba(16,185,129,0.12)' },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, justifyContent: 'space-between' },
  label: { color: '#5d6a63', fontSize: 11, fontWeight: FontWeight.bold },
  input: { borderWidth: 1, borderRadius: Radius.lg, paddingHorizontal: Spacing.md, paddingVertical: 9, fontSize: FontSize.sm },
  empty: { alignItems: 'center', gap: 4, padding: Spacing.md, borderRadius: Radius.xl, borderWidth: 1, borderStyle: 'dashed' },
  entry: { borderWidth: 1, borderRadius: Radius.xl, padding: Spacing.md, gap: Spacing.sm },
  remove: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-end' },
  addBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderWidth: 1, borderStyle: 'dashed', borderRadius: Radius.xl, paddingVertical: 10 },
  tag: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 },
  paper: { backgroundColor: '#fff', borderRadius: Radius.lg, padding: Spacing.xl, gap: 4, borderWidth: 1, borderColor: '#e4dccd' },
  pName: { color: '#12201a', fontSize: 24, fontWeight: FontWeight.extrabold, textTransform: 'uppercase' },
  pH2: { color: '#12201a', fontSize: 11, fontWeight: FontWeight.extrabold, letterSpacing: 1.6, textTransform: 'uppercase', borderBottomWidth: 1, borderBottomColor: '#e4dccd', paddingBottom: 4, marginTop: 12, marginBottom: 4 },
  pText: { color: '#1e293b', fontSize: 12, lineHeight: 17 },
  pBold: { fontWeight: FontWeight.bold },
  pMuted: { color: '#5d6a63', fontSize: 11 },
  pRow: { flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
  pTag: { color: '#334155', fontSize: 11, backgroundColor: '#efe8db', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
});
