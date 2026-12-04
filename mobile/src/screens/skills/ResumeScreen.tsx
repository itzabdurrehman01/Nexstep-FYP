import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TextInput, Alert } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { Colors, FontSize, FontWeight, Radius, Spacing } from '../../utils/theme';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { fetchProfile } from '../../api/careers';
import { nameProblem, parseEmail, phoneProblem } from '../../auth/accountRules';

/** Resume checks, each worth points; the score is the share of points earned. */
function resumeChecks(r: { fullName: string; email: string; phone: string; summary: string; skills: string[] }) {
  const words = r.summary.trim().split(/\s+/).filter(Boolean).length;
  return [
    { ok: !nameProblem(r.fullName), points: 15, tip: 'Add your full name.' },
    { ok: parseEmail(r.email).ok, points: 15, tip: 'Add a valid email address so employers can reach you.' },
    { ok: !!r.phone.trim() && !phoneProblem(r.phone), points: 10, tip: 'Add a phone number, e.g. 0300 1234567.' },
    { ok: words >= 25, points: 20, tip: 'Write a summary of at least 25 words about your strengths and goals.' },
    { ok: words <= 80, points: 5, tip: 'Keep the summary under 80 words so it is quick to read.' },
    { ok: /\d/.test(r.summary), points: 10, tip: 'Add a number to your summary (a result, a grade or a project size).' },
    { ok: r.skills.length >= 5, points: 15, tip: 'List at least 5 skills, separated by commas.' },
    { ok: r.skills.length <= 15, points: 10, tip: 'Keep to your 15 strongest skills.' },
  ];
}

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch] as string));

export function ResumeScreen() {
  const { dark, colors: c } = useTheme();
  const { user } = useAuth();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [summary, setSummary] = useState('');
  const [skillsText, setSkillsText] = useState('');
  const [exporting, setExporting] = useState(false);

  // Start from the student's own account and profile; every field stays editable.
  useEffect(() => {
    setFullName((v) => v || [user?.firstName, user?.lastName].filter(Boolean).join(' '));
    setEmail((v) => v || user?.email || '');
    fetchProfile().then((p) => {
      if (!p) return;
      setPhone((v) => v || p.phone || '');
      setSummary((v) => v || p.goals || p.bio || '');
      const skills = (p.skills ?? []).map((s: any) => (typeof s === 'string' ? s : s?.name)).filter(Boolean);
      setSkillsText((v) => v || skills.join(', '));
    }).catch(() => {});
  }, [user?.firstName, user?.lastName, user?.email]);

  const skills = skillsText.split(',').map((s) => s.trim()).filter(Boolean);
  const checks = resumeChecks({ fullName, email, phone, summary, skills });
  const total = checks.reduce((sum, ch) => sum + ch.points, 0);
  const score = Math.round((checks.filter((ch) => ch.ok).reduce((sum, ch) => sum + ch.points, 0) / total) * 100);
  const tips = checks.filter((ch) => !ch.ok).map((ch) => ch.tip);

  const emailError = email.trim() && !parseEmail(email).ok ? 'That is not a valid email address.' : null;
  const phoneError = phoneProblem(phone);
  const nameError = fullName.trim() ? nameProblem(fullName, 'Full name') : null;

  const exportPdf = async () => {
    const problem = nameProblem(fullName, 'Full name')
      || (parseEmail(email).ok ? null : 'Enter a valid email address.')
      || phoneError;
    if (problem) { Alert.alert('Check your details', problem); return; }
    setExporting(true);
    try {
      const html = `<html><head><meta name="viewport" content="width=device-width, initial-scale=1" />
        <style>body{font-family:Helvetica,Arial,sans-serif;color:#0f172a;padding:32px}h1{margin:0;font-size:26px}
        .contact{color:#475569;margin:6px 0 20px}h2{font-size:14px;letter-spacing:1px;color:#0f766e;border-bottom:1px solid #cbd5e1;padding-bottom:4px;margin-top:22px}
        p{line-height:1.5}ul{padding-left:18px}</style></head><body>
        <h1>${escapeHtml(fullName.trim())}</h1>
        <div class="contact">${escapeHtml(email.trim())}${phone.trim() ? ` · ${escapeHtml(phone.trim())}` : ''}</div>
        ${summary.trim() ? `<h2>SUMMARY</h2><p>${escapeHtml(summary.trim())}</p>` : ''}
        ${skills.length ? `<h2>SKILLS</h2><ul>${skills.map((s) => `<li>${escapeHtml(s)}</li>`).join('')}</ul>` : ''}
        </body></html>`;
      const { uri } = await Print.printToFileAsync({ html });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: 'Save or share your resume', UTI: 'com.adobe.pdf' });
      } else {
        Alert.alert('Resume ready', `Your PDF was saved to ${uri}`);
      }
    } catch (error: any) {
      Alert.alert('Could not create the PDF', error?.message || 'Please try again.');
    } finally { setExporting(false); }
  };

  const inputStyle = [styles.input, { backgroundColor: c.surface2, color: c.text, borderColor: c.border }];

  return (
    <ScrollView style={[styles.container, { backgroundColor: c.bg }]} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Animated.View entering={FadeInDown.duration(350)} style={styles.header}>
        <Text style={styles.eyebrow}>RESUME BUILDER</Text>
        <Text style={[styles.title, { color: c.text }]}>Resume Builder</Text>
        <Text style={[styles.subtitle, { color: c.muted }]}>
          Fill in your details, follow the checklist, then export a PDF to share with employers.
        </Text>
      </Animated.View>

      <Card dark={dark} elevated style={styles.card}>
        <View style={styles.scoreRow}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.cardTitle, { color: c.text }]}>Resume checklist score</Text>
            <Text style={[styles.scoreDesc, { color: c.muted }]}>Based on what you have filled in below</Text>
          </View>
          <View style={[styles.scoreBadge, { backgroundColor: Colors.primary + '25' }]}>
            <Text style={[styles.scoreText, { color: Colors.primary }]}>{score}%</Text>
          </View>
        </View>
        {tips.length === 0
          ? <Text style={[styles.tip, { color: Colors.primary }]}>Everything on the checklist is done.</Text>
          : tips.map((tip) => <Text key={tip} style={[styles.tip, { color: c.muted }]}>• {tip}</Text>)}
      </Card>

      <Card dark={dark} elevated style={styles.card}>
        <Text style={[styles.cardTitle, { color: c.text }]}>1. Personal information</Text>

        <Text style={[styles.label, { color: c.text }]}>Full name</Text>
        <TextInput value={fullName} onChangeText={setFullName} placeholder="e.g. Ayesha Khan" placeholderTextColor={c.muted} style={inputStyle} />
        {!!nameError && <Text style={styles.error}>{nameError}</Text>}

        <Text style={[styles.label, { color: c.text }]}>Email address</Text>
        <TextInput value={email} onChangeText={setEmail} placeholder="you@gmail.com" placeholderTextColor={c.muted}
          keyboardType="email-address" autoCapitalize="none" autoCorrect={false} style={inputStyle} />
        {!!emailError && <Text style={styles.error}>{emailError}</Text>}

        <Text style={[styles.label, { color: c.text }]}>Phone</Text>
        <TextInput value={phone} onChangeText={setPhone} placeholder="e.g. 0300 1234567" placeholderTextColor={c.muted}
          keyboardType="phone-pad" style={inputStyle} />
        {!!phoneError && <Text style={styles.error}>{phoneError}</Text>}
      </Card>

      <Card dark={dark} elevated style={styles.card}>
        <Text style={[styles.cardTitle, { color: c.text }]}>2. Summary</Text>
        <TextInput
          value={summary}
          onChangeText={setSummary}
          placeholder="Two or three sentences about your strengths, results and goals."
          placeholderTextColor={c.muted}
          multiline
          numberOfLines={4}
          style={[...inputStyle, styles.textarea]}
        />
      </Card>

      <Card dark={dark} elevated style={styles.card}>
        <Text style={[styles.cardTitle, { color: c.text }]}>3. Skills</Text>
        <TextInput
          value={skillsText}
          onChangeText={setSkillsText}
          placeholder="Separate skills with commas, e.g. Excel, Python, Public speaking"
          placeholderTextColor={c.muted}
          multiline
          numberOfLines={3}
          style={[...inputStyle, styles.textarea]}
        />
      </Card>

      <Button title={exporting ? 'Creating PDF…' : 'Export PDF resume'} onPress={exportPdf} disabled={exporting} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: Spacing['2xl'], paddingBottom: 60, gap: Spacing.lg },
  header: { gap: Spacing.xs },
  eyebrow: { color: Colors.primary, fontSize: FontSize.xs, letterSpacing: 1.2, fontWeight: FontWeight.extrabold },
  title: { fontSize: FontSize['3xl'], fontWeight: FontWeight.extrabold },
  subtitle: { fontSize: FontSize.sm, lineHeight: 20 },
  card: { padding: Spacing.xl, borderRadius: Radius['2xl'], gap: Spacing.xs },
  cardTitle: { fontSize: FontSize.base, fontWeight: FontWeight.bold },
  scoreRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: Spacing.xs },
  scoreDesc: { fontSize: FontSize.xs },
  scoreBadge: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  scoreText: { fontSize: FontSize.base, fontWeight: FontWeight.extrabold },
  tip: { fontSize: FontSize.xs, lineHeight: 18 },
  label: { fontSize: FontSize.xs, fontWeight: FontWeight.bold, marginTop: Spacing.xs },
  input: { borderWidth: 1, borderRadius: Radius.lg, paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm, fontSize: FontSize.sm, marginTop: 4 },
  textarea: { minHeight: 80, textAlignVertical: 'top' },
  error: { color: Colors.danger, fontSize: FontSize.xs },
});
