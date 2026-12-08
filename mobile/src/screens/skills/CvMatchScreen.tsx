/**
 * CV Match — the mobile version of the website's tabs/CvMatchTab.jsx.
 * Pick a CV (PDF, Word or text) or paste it; the server reads it with the keyword and pattern logic
 * from our ADBMS "AI Resume Screening" project and returns related jobs, careers and courses.
 */
import React, { useState } from 'react';
import { ActivityIndicator, Linking, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { AlertCircle, BookOpen, Briefcase, CheckCircle2, ExternalLink, FileUp, GraduationCap, RotateCcw, ScanSearch, Sparkles, Target, XCircle } from 'lucide-react-native';
import { useTheme } from '../../context/ThemeContext';
import { FontSize, FontWeight, Radius, Spacing } from '../../utils/theme';
import { apiClient } from '../../api/client';

const GREEN = '#059669';
const MAX_BYTES = 1_400_000;
const TYPES = ['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'text/plain'];

type Picked = { name: string; uri: string; size?: number; file?: Blob };

async function toBase64(p: Picked): Promise<string> {
  if (Platform.OS === 'web' && p.file) {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result).split(',')[1] || '');
      r.onerror = () => reject(new Error('Could not read the file.'));
      r.readAsDataURL(p.file as Blob);
    });
  }
  return new File(p.uri).base64();
}

function Chips({ items, amber }: { items: string[]; amber?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
      {items.map((s) => <Text key={s} style={[styles.chip, amber && { backgroundColor: '#fef3c7', color: '#92400e' }]}>{s}</Text>)}
    </View>
  );
}

const open = (url?: string) => { if (url) Linking.openURL(url).catch(() => {}); };

export function CvMatchScreen() {
  const { colors: c } = useTheme();
  const [mode, setMode] = useState<'file' | 'text'>('file');
  const [file, setFile] = useState<Picked | null>(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<any>(null);
  const card = [styles.card, { backgroundColor: c.surface, borderColor: c.border }];
  const soft = { backgroundColor: c.surface2, borderRadius: Radius.lg, padding: 12 };

  const pick = async () => {
    setError('');
    const r = await DocumentPicker.getDocumentAsync({ type: TYPES, copyToCacheDirectory: true, multiple: false });
    if (r.canceled || !r.assets?.[0]) return;
    const a: any = r.assets[0];
    const ext = String(a.name || '').split('.').pop()?.toLowerCase();
    if (!['pdf', 'docx', 'txt'].includes(ext || '')) { setError('Please choose a PDF, Word (.docx) or text (.txt) file.'); return; }
    if (a.size && a.size > MAX_BYTES) { setError('The file is too big. Please choose a CV under 1.4 MB.'); return; }
    setFile({ name: a.name, uri: a.uri, size: a.size, file: a.file });
  };

  const analyze = async () => {
    setBusy(true); setError('');
    try {
      const body = mode === 'file' && file ? { fileName: file.name, data: await toBase64(file) } : { text };
      const { data } = await apiClient.post('/api/cv/analyze', body, { timeout: 60000 });
      setResult(data.data);
    } catch (e: any) {
      setError(e?.response?.data?.error || e?.message || 'Could not read this CV. Please try again.');
    } finally { setBusy(false); }
  };

  const reset = () => { setResult(null); setFile(null); setText(''); setError(''); };
  const ready = mode === 'file' ? !!file : text.trim().length >= 40;

  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.bg }} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={card}>
        <Text style={styles.kicker}>CV READER</Text>
        <Text style={{ color: c.text, fontSize: FontSize.xl, fontWeight: FontWeight.extrabold }}>CV Match</Text>
        <Text style={{ color: c.muted, fontSize: FontSize.sm, lineHeight: 20 }}>
          Upload your CV. NexStep finds your skills, education and experience from its keywords, then shows jobs, careers and courses related to them. Your file is read once and not saved.
        </Text>
      </View>

      {!result && (
        <View style={card}>
          <View style={[styles.tabs, { backgroundColor: c.surface2 }]} accessibilityRole="tablist">
            {([['file', 'Upload file'], ['text', 'Paste text']] as const).map(([id, label]) => (
              <TouchableOpacity key={id} onPress={() => { setMode(id); setError(''); }} accessibilityRole="tab" accessibilityState={{ selected: mode === id }}
                style={[styles.tabBtn, mode === id && { backgroundColor: c.surface }]}>
                <Text style={{ color: mode === id ? c.text : c.muted, fontWeight: mode === id ? FontWeight.bold : FontWeight.medium, fontSize: FontSize.sm }}>{label}</Text>
              </TouchableOpacity>
            ))}
          </View>
          {mode === 'file' ? (
            <TouchableOpacity onPress={pick} accessibilityLabel="Choose your CV file" style={[styles.drop, { borderColor: c.border }]}>
              <FileUp size={30} color={GREEN} />
              <Text style={{ color: c.text, fontWeight: FontWeight.bold, textAlign: 'center' }}>{file ? file.name : 'Choose your CV'}</Text>
              <Text style={{ color: c.muted, fontSize: FontSize.xs }}>PDF, Word (.docx) or text (.txt), up to 1.4 MB</Text>
            </TouchableOpacity>
          ) : (
            <TextInput value={text} onChangeText={setText} multiline maxLength={60000} placeholder="Paste the text of your CV here…" placeholderTextColor={c.muted}
              accessibilityLabel="CV text" style={[styles.input, { color: c.text, borderColor: c.border, backgroundColor: c.surface }]} />
          )}
          <TouchableOpacity onPress={analyze} disabled={!ready || busy} style={[styles.btnSolid, (!ready || busy) && { opacity: 0.5 }]}>
            {busy ? <ActivityIndicator color="#fff" size="small" /> : <ScanSearch size={16} color="#fff" />}
            <Text style={styles.btnSolidText}>{busy ? 'Reading your CV…' : 'Read my CV'}</Text>
          </TouchableOpacity>
          {!!error && <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }} accessibilityRole="alert"><AlertCircle size={14} color="#dc2626" /><Text style={{ color: '#dc2626', flex: 1, fontSize: FontSize.sm }}>{error}</Text></View>}
        </View>
      )}

      {result && (
        <>
          <View style={card}>
            <Text style={[styles.h2, { color: c.text }]}>What we found in your CV</Text>
            <Text style={{ color: c.muted, fontSize: FontSize.xs }}>{result.words} words read · {result.method}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Sparkles size={15} color={GREEN} /><Text style={{ color: c.text, fontWeight: FontWeight.bold }}>Skills ({result.skills.length})</Text></View>
            {result.skills.length ? <Chips items={result.skills} /> : <Text style={{ color: c.muted, fontSize: FontSize.sm }}>No known skills found. Add a clear “Skills” section to your CV.</Text>}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Briefcase size={15} color={GREEN} /><Text style={{ color: c.text, fontWeight: FontWeight.bold }}>Experience</Text></View>
            <Text style={{ color: c.text, fontSize: FontSize.sm }}>{result.experience.years ? `About ${result.experience.years} year${result.experience.years === 1 ? '' : 's'}` : 'No work years found'}</Text>
            {result.experience.roles.slice(0, 3).map((r: string) => <Text key={r} numberOfLines={1} style={{ color: c.muted, fontSize: FontSize.xs }}>{r}</Text>)}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><GraduationCap size={15} color={GREEN} /><Text style={{ color: c.text, fontWeight: FontWeight.bold }}>Education</Text></View>
            {result.education.length ? result.education.slice(0, 3).map((e: any) => (
              <Text key={e.line} style={{ color: c.muted, fontSize: FontSize.xs }}>{[e.degree, e.institution, e.year].filter(Boolean).join(' · ') || e.line}</Text>
            )) : <Text style={{ color: c.muted, fontSize: FontSize.sm }}>No education lines found</Text>}
            <TouchableOpacity onPress={reset} style={[styles.btnGhost, { borderColor: c.border }]}>
              <RotateCcw size={14} color={c.text} /><Text style={{ color: c.text, fontWeight: FontWeight.semibold }}>Read another CV</Text>
            </TouchableOpacity>
          </View>

          <View style={card}>
            <Text style={[styles.h2, { color: c.text }]}>Jobs that match your CV</Text>
            <Text style={{ color: c.muted, fontSize: FontSize.xs }}>Score = Skill 50% + Experience 30% + Education 20%.</Text>
            {result.jobs.length === 0 ? <Text style={{ color: c.muted }}>No job in NexStep matches these skills yet.</Text> : result.jobs.map((j: any) => (
              <View key={j.id} style={[soft, { gap: 4 }]}>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: c.text, fontWeight: FontWeight.bold }}>{j.title}{j.isSample ? '  · SAMPLE' : ''}</Text>
                    <Text style={{ color: c.muted, fontSize: FontSize.xs }}>{[j.company, j.city, j.type].filter(Boolean).join(' · ')}</Text>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={{ color: GREEN, fontSize: 20, fontWeight: FontWeight.extrabold }}>{j.score.overall}%</Text>
                    <Text style={{ color: c.muted, fontSize: 10 }}>S{j.score.skill} · E{j.score.experience} · Ed{j.score.education}</Text>
                  </View>
                </View>
                <View style={{ flexDirection: 'row', gap: 4, alignItems: 'flex-start' }}><CheckCircle2 size={13} color={GREEN} style={{ marginTop: 2 }} /><Text style={{ color: '#047857', fontSize: FontSize.xs, flex: 1 }}>{j.score.matched.join(', ')}</Text></View>
                {j.score.missing.length > 0 && <View style={{ flexDirection: 'row', gap: 4, alignItems: 'flex-start' }}><XCircle size={13} color="#b45309" style={{ marginTop: 2 }} /><Text style={{ color: '#b45309', fontSize: FontSize.xs, flex: 1 }}>Missing: {j.score.missing.join(', ')}</Text></View>}
                <TouchableOpacity onPress={() => open(j.applyUrl)} accessibilityRole="link" style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <Text style={{ color: GREEN, fontWeight: FontWeight.bold, fontSize: FontSize.sm }}>Apply</Text><ExternalLink size={13} color={GREEN} />
                </TouchableOpacity>
              </View>
            ))}
          </View>

          <View style={card}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Target size={16} color={GREEN} /><Text style={[styles.h2, { color: c.text }]}>Careers that fit</Text></View>
            {result.careers.length === 0 ? <Text style={{ color: c.muted }}>No career matches yet.</Text> : result.careers.map((cr: any) => (
              <View key={cr.id} style={{ gap: 4 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Text style={{ color: c.text, fontWeight: FontWeight.semibold, flex: 1 }}>{cr.title}</Text><Text style={{ color: c.muted }}>{cr.fit}%</Text></View>
                <View style={[styles.bar, { backgroundColor: c.surface2 }]}><View style={{ width: `${cr.fit}%`, height: '100%', backgroundColor: '#10b981', borderRadius: 4 }} /></View>
                <Text style={{ color: c.muted, fontSize: FontSize.xs }}>You have: {cr.matched.join(', ')}</Text>
              </View>
            ))}
          </View>

          <View style={card}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><BookOpen size={16} color={GREEN} /><Text style={[styles.h2, { color: c.text, flex: 1 }]}>Skills to add, and courses for them</Text></View>
            {result.missingSkills.length > 0 ? <Chips items={result.missingSkills} amber /> : <Text style={{ color: c.muted }}>No missing skills for your best matches.</Text>}
            {result.courses.map((co: any) => (
              <TouchableOpacity key={co.id} onPress={() => open(co.url)} accessibilityRole="link" style={soft}>
                <Text style={{ color: c.text, fontWeight: FontWeight.bold, fontSize: FontSize.sm }}>{co.title}</Text>
                <Text style={{ color: c.muted, fontSize: FontSize.xs }}>{[co.provider, co.price].filter(Boolean).join(' · ')} · Teaches {co.teaches.join(', ')}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.md, gap: Spacing.md, paddingBottom: 120 },
  card: { borderRadius: Radius.xl, borderWidth: 1, padding: Spacing.md, gap: Spacing.sm },
  kicker: { color: GREEN, fontSize: 11, fontWeight: FontWeight.bold, letterSpacing: 0.6 },
  h2: { fontSize: FontSize.lg, fontWeight: FontWeight.bold },
  tabs: { flexDirection: 'row', gap: 4, padding: 4, borderRadius: Radius.xl, alignSelf: 'flex-start' },
  tabBtn: { paddingHorizontal: 14, height: 34, borderRadius: Radius.lg, justifyContent: 'center' },
  drop: { borderWidth: 2, borderStyle: 'dashed', borderRadius: Radius.xl, padding: 24, alignItems: 'center', gap: 6 },
  input: { minHeight: 180, borderWidth: 1, borderRadius: Radius.lg, padding: 12, textAlignVertical: 'top', fontSize: FontSize.sm },
  chip: { fontSize: 12, fontWeight: FontWeight.bold, color: '#065f46', backgroundColor: '#d1fae5', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, overflow: 'hidden' },
  bar: { height: 8, borderRadius: 4, overflow: 'hidden' },
  btnSolid: { flexDirection: 'row', gap: 8, backgroundColor: GREEN, borderRadius: Radius.lg, paddingVertical: 12, alignItems: 'center', justifyContent: 'center' },
  btnSolidText: { color: '#fff', fontWeight: FontWeight.bold, fontSize: FontSize.sm },
  btnGhost: { flexDirection: 'row', gap: 6, borderWidth: 1, borderRadius: Radius.lg, paddingVertical: 10, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
});
