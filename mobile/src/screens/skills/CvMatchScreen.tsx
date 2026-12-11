/**
 * CV Match — the mobile version of the website's tabs/CvMatchTab.jsx.
 * Pick a CV (PDF, Word or text) or paste it; the server reads it with the keyword and pattern logic
 * from our ADBMS "AI Resume Screening" project and returns related jobs, careers and courses.
 */
import React, { useState } from 'react';
import { ActivityIndicator, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { AlertCircle, FileUp, ScanSearch } from 'lucide-react-native';
import { CvResults } from '../../components/CvResults';
import { useTheme } from '../../context/ThemeContext';
import { FontSize, FontWeight, Radius, Spacing } from '../../utils/theme';
import { apiClient } from '../../api/client';

const GREEN = '#0f7a58';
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

export function CvMatchScreen() {
  const { colors: c } = useTheme();
  const [mode, setMode] = useState<'file' | 'text'>('file');
  const [file, setFile] = useState<Picked | null>(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<any>(null);
  const card = [styles.card, { backgroundColor: c.surface, borderColor: c.border }];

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
          Upload your CV. NexStep finds your skills, education and experience from its keywords, then shows jobs, careers, degrees and courses related to them. Your file is read once and not saved.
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
          {!!error && <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }} accessibilityRole="alert"><AlertCircle size={14} color="#9c4430" /><Text style={{ color: '#9c4430', flex: 1, fontSize: FontSize.sm }}>{error}</Text></View>}
        </View>
      )}

      {result && <CvResults result={result} onReset={reset} />}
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
  chip: { fontSize: 12, fontWeight: FontWeight.bold, color: '#0e4f3c', backgroundColor: '#d1fae5', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, overflow: 'hidden' },
  bar: { height: 8, borderRadius: 4, overflow: 'hidden' },
  btnSolid: { flexDirection: 'row', gap: 8, backgroundColor: GREEN, borderRadius: Radius.lg, paddingVertical: 12, alignItems: 'center', justifyContent: 'center' },
  btnSolidText: { color: '#fff', fontWeight: FontWeight.bold, fontSize: FontSize.sm },
  btnGhost: { flexDirection: 'row', gap: 6, borderWidth: 1, borderRadius: Radius.lg, paddingVertical: 10, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
});
