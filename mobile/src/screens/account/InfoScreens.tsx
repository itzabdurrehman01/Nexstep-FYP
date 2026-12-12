/**
 * About, Privacy, Terms and Contact us — the mobile versions of the website's
 * tabs/InfoPages.jsx. Same wording; the Contact form posts to /api/contact,
 * which emails the NexStep team.
 */
import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, ActivityIndicator } from 'react-native';
import { Compass, Lock, FileText, Mail, Send, CheckCircle2, GraduationCap } from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import { useTheme } from '../../context/ThemeContext';
import { FontSize, FontWeight, Radius, Spacing, Fonts } from '../../utils/theme';
import { apiClient } from '../../api/client';
import { fetchProfile } from '../../api/careers';
import { emailProblem, nameProblem } from '../../auth/accountRules';

type Nav = { onNavigate?: (route: string) => void };
const GREEN = '#0f7a58';

function Page({ icon: Icon, eyebrow, title, intro, children }: { icon: LucideIcon; eyebrow: string; title: string; intro?: string; children: React.ReactNode }) {
  const { colors: c } = useTheme();
  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.bg }} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={{ gap: 8 }}>
        <View style={styles.row}><Icon size={16} color={GREEN} /><Text style={{ color: GREEN, fontSize: FontSize.sm, fontWeight: FontWeight.semibold }}>{eyebrow}</Text></View>
        <Text style={{ color: c.text, fontFamily: Fonts.display, fontSize: FontSize['2xl'], fontWeight: FontWeight.bold, lineHeight: 32 }}>{title}</Text>
        {!!intro && <Text style={{ color: c.muted, fontSize: FontSize.base, lineHeight: 24 }}>{intro}</Text>}
      </View>
      {children}
    </ScrollView>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  const { colors: c } = useTheme();
  return (
    <View style={{ gap: 8 }}>
      <Text style={{ color: c.text, fontSize: FontSize.lg, fontWeight: FontWeight.semibold }}>{title}</Text>
      {children}
    </View>
  );
}

function P({ children }: { children: React.ReactNode }) {
  const { colors: c } = useTheme();
  return <Text style={{ color: c.muted, fontSize: FontSize.sm, lineHeight: 22 }}>{children}</Text>;
}

function Bullets({ items }: { items: string[] }) {
  const { colors: c } = useTheme();
  return (
    <View style={{ gap: 6 }}>
      {items.map((t) => (
        <View key={t} style={{ flexDirection: 'row', gap: 8 }}>
          <Text style={{ color: c.muted, fontSize: FontSize.sm, lineHeight: 22 }}>•</Text>
          <Text style={{ flex: 1, color: c.muted, fontSize: FontSize.sm, lineHeight: 22 }}>{t}</Text>
        </View>
      ))}
    </View>
  );
}

function LinkBtn({ title, onPress, solid, icon }: { title: string; onPress: () => void; solid?: boolean; icon?: React.ReactNode }) {
  const { colors: c } = useTheme();
  return (
    <TouchableOpacity onPress={onPress} accessibilityRole="button"
      style={[styles.btn, solid ? { backgroundColor: GREEN } : { borderWidth: 1, borderColor: c.border }]}>
      {icon}
      <Text style={{ color: solid ? '#fff' : c.text, fontSize: FontSize.sm, fontWeight: FontWeight.semibold }}>{title}</Text>
    </TouchableOpacity>
  );
}

const FEATURES: [string, string][] = [
  ['Guidance for every class', 'Pages and advice change with your level — Class 8, Matric, Inter, DAE or university.'],
  ['Career AI', 'Careers ranked against your interests, group, skills and marks, with the reasons explained.'],
  ['Skill Gap', 'See which skills a career needs, which you already have and how to learn the rest.'],
  ['Universities & scholarships', 'Explore institutions and funding added and checked by our team.'],
  ['Real mentors', 'An admin assigns you a mentor. Book sessions and get your mock interviews scored.'],
  ['Alerts that matter', 'Set reminders for exams, admissions and deadlines and get notified on time.'],
  ['Voice & Urdu', 'Use the whole portal in English or Urdu and practise speaking with the voice tools.'],
  ['Your data stays yours', 'Sign in securely with Google or email. Voice answers are kept as text only and shared only with your own mentor.'],
];

export function AboutScreen({ onNavigate }: Nav) {
  const { colors: c } = useTheme();
  return (
    <Page icon={Compass} eyebrow="About NexStep" title="Helping Pakistani students choose their next step with confidence"
      intro="NexStep is a career and education guidance platform for students from Class 8 to university, including DAE and technical students. It brings interest assessment, career matching, mentors and planning tools together in one place, in English and Urdu.">
      <Section title="Why we built it">
        <P>Choosing a group after Matric, an Inter stream or a university degree is one of the biggest decisions a student makes, and good guidance is hard to find — especially outside big cities. NexStep gives every student a clear, personal starting point: what suits them, what the path looks like and what to do next.</P>
      </Section>
      <Section title="What you can do">
        {FEATURES.map(([t, d]) => (
          <View key={t} style={[styles.card, { borderColor: c.border, backgroundColor: c.surface }]}>
            <Text style={{ color: c.text, fontSize: FontSize.sm, fontWeight: FontWeight.semibold }}>{t}</Text>
            <Text style={{ color: c.muted, fontSize: FontSize.sm, marginTop: 4, lineHeight: 20 }}>{d}</Text>
          </View>
        ))}
      </Section>
      <Section title="How it works">
        {[['Tell us about you', 'Pick your class, group and interests, and take the interest quiz.'], ['Get your matches', 'Career AI ranks careers for you and Skill Gap shows what to learn.'], ['Plan and act', 'Set alerts, talk to your mentor and track your progress.']].map(([t, d], i) => (
          <View key={t} style={[styles.card, { borderColor: c.border, backgroundColor: c.surface }]}>
            <Text style={{ color: GREEN, fontSize: FontSize.xs, fontWeight: FontWeight.semibold }}>Step {i + 1}</Text>
            <Text style={{ color: c.text, fontSize: FontSize.sm, fontWeight: FontWeight.semibold, marginTop: 2 }}>{t}</Text>
            <Text style={{ color: c.muted, fontSize: FontSize.sm, marginTop: 2 }}>{d}</Text>
          </View>
        ))}
      </Section>
      <View style={[styles.card, { borderColor: c.border, backgroundColor: c.surface, gap: 6 }]}>
        <View style={styles.row}><GraduationCap size={18} color={GREEN} /><Text style={{ color: c.text, fontSize: FontSize.lg, fontWeight: FontWeight.semibold }}>The team</Text></View>
        <P>NexStep is a Final Year Project at Air University, Islamabad, built by Muhammad Abdur Rehman, Areej Fatima and Faria Ahmed.</P>
      </View>
      {onNavigate && (
        <View style={[styles.row, { flexWrap: 'wrap' }]}>
          <LinkBtn solid title="Contact us" onPress={() => onNavigate('contact')} icon={<Mail size={16} color="#fff" />} />
          <LinkBtn title="Help centre" onPress={() => onNavigate('helpCenter')} />
        </View>
      )}
    </Page>
  );
}

export function PrivacyScreen({ onNavigate }: Nav) {
  return (
    <Page icon={Lock} eyebrow="Privacy" title="How NexStep handles your information" intro="This page explains, in plain words, what we store and why. Last updated December 2026.">
      <Section title="Signing in">
        <P>Sign-in is handled by Clerk. If you sign in with Google, we receive your name, email address and profile photo from your Google account so your profile is filled in for you. We never see your Google password.</P>
      </Section>
      <Section title="What we store">
        <Bullets items={[
          'Your profile: name, email, photo, class or level, group, city, marks, skills and goals you enter.',
          'Interest quiz results, saved careers, calendar alerts and your notification and display preferences.',
          'Mentor sessions and mock interviews. When you answer out loud, your speech is turned into text and only the text is saved — no audio is recorded, stored, played back or downloaded.',
          'Payment submissions: plan, amount, transaction ID, the name and number you paid from and the payment slip you upload. We do not store card or bank passwords or PINs.',
          'Messages you send through the Contact us form.',
        ]} />
      </Section>
      <Section title="Who can see it">
        <Bullets items={[
          'Your assigned mentor can see your basic profile, your session requests and the mock interviews you send them.',
          'NexStep administrators can see account and payment details to run the service, verify payments and help with support.',
          "When AI features are switched on, the text of your question is sent to Google's Gemini service to create an answer.",
          'We do not sell your information.',
        ]} />
      </Section>
      <Section title="Cookies and local storage">
        <P>The app keeps your sign-in and small settings, such as theme, language and which notifications you have already seen, on your phone. Signing out removes your sign-in.</P>
      </Section>
      <Section title="Your choices">
        <Bullets items={[
          'Edit your profile and preferences any time in Settings.',
          'Turn email and pop-up notifications on or off in Settings → Preferences.',
          'To delete your account or ask a question about your data, send us a message from the Contact us page.',
        ]} />
      </Section>
      {onNavigate && <LinkBtn title="Contact us" onPress={() => onNavigate('contact')} />}
    </Page>
  );
}

export function TermsScreen({ onNavigate }: Nav) {
  return (
    <Page icon={FileText} eyebrow="Terms of use" title="Using NexStep" intro="By creating an account you agree to these terms. Last updated December 2026.">
      <Section title="Guidance, not guarantees">
        <P>Career matches, skill plans and other suggestions are guidance based on the information you give and the data we hold. They do not guarantee admission, scholarships, jobs or results. Always confirm dates, fees and requirements with the official institution.</P>
      </Section>
      <Section title="Your account">
        <Bullets items={[
          'Give accurate information and keep your sign-in secure.',
          "Be respectful in the community and with mentors. Do not post anything harmful, misleading or someone else's private information.",
          'We may suspend accounts that misuse the platform.',
        ]} />
      </Section>
      <Section title="Premium and payments">
        <Bullets items={[
          'Premium is paid by JazzCash, Easypaisa or bank transfer to the account shown on the Plans page.',
          'Send the transaction ID and the payment slip from the Plans page. Premium starts only after an administrator checks and approves them; if the payment cannot be confirmed, the request is rejected. Submitting a false transaction ID or slip may lead to the account being suspended.',
          'Paying again before your plan ends adds the new period to your remaining time.',
          'For questions about a payment, send us a message from the Contact us page.',
        ]} />
      </Section>
      <Section title="Mentors">
        <P>Mentors are volunteers or professionals assigned by NexStep administrators. Their advice is their own opinion. Sessions can be cancelled by either side.</P>
      </Section>
      <Section title="Changes">
        <P>We may update these terms as NexStep grows. The date at the top shows the latest version.</P>
      </Section>
      {onNavigate && <LinkBtn title="Read the privacy page" onPress={() => onNavigate('privacy')} />}
    </Page>
  );
}

type Field = 'name' | 'email' | 'subject' | 'message';

function FieldError({ text }: { text: string | null }) {
  return text ? <Text accessibilityRole="alert" style={styles.err}>{text}</Text> : null;
}

export function ContactScreen({ onNavigate }: Nav) {
  const { colors: c } = useTheme();
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' });
  const [touched, setTouched] = useState<Partial<Record<Field, boolean>>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const set = (k: Field, v: string) => setForm((f) => ({ ...f, [k]: v }));

  // fill in the signed-in student's name and email
  useEffect(() => {
    fetchProfile().then((p: any) => {
      const name = [p?.firstName, p?.lastName].filter(Boolean).join(' ') || p?.name || '';
      setForm((f) => ({ ...f, name: f.name || name, email: f.email || p?.email || '' }));
    }).catch(() => {});
  }, []);

  const problems: Record<Field, string | null> = {
    name: nameProblem(form.name, 'Name'),
    email: emailProblem(form.email, { anyProvider: true }),
    subject: form.subject.trim().length < 3 ? 'Add a short subject (at least 3 characters).' : null,
    message: form.message.trim().length < 10 ? 'Write your message (at least 10 characters).' : null,
  };
  const show = (k: Field) => (touched[k] ? problems[k] : null);

  const submit = async () => {
    setTouched({ name: true, email: true, subject: true, message: true });
    if (Object.values(problems).some(Boolean)) return;
    setBusy(true); setError('');
    try {
      await apiClient.post('/api/contact', { name: form.name.trim(), email: form.email.trim(), subject: form.subject.trim(), message: form.message.trim() });
      setSent(true);
    } catch (e: any) {
      setError(e?.response?.data?.error || 'Your message could not be sent. Check your connection and try again.');
    } finally { setBusy(false); }
  };

  const input = (k: Field, extra?: object) => [styles.input, { borderColor: show(k) ? '#b9533a' : c.border, backgroundColor: c.surface, color: c.text }, extra];

  return (
    <Page icon={Mail} eyebrow="Contact us" title="Send the NexStep team a message"
      intro="Questions about your account, a payment, a mentor or your data? Write to us here and we will reply to your email.">
      {sent ? (
        <View style={[styles.card, { borderColor: c.border, backgroundColor: c.surface, alignItems: 'center', gap: 8, paddingVertical: Spacing['2xl'] }]}>
          <CheckCircle2 size={40} color={GREEN} />
          <Text style={{ color: c.text, fontSize: FontSize.lg, fontWeight: FontWeight.semibold }}>Message sent</Text>
          <Text style={{ color: c.muted, fontSize: FontSize.sm, textAlign: 'center' }}>Thank you. We will reply to {form.email.trim()}.</Text>
          <View style={[styles.row, { flexWrap: 'wrap', justifyContent: 'center', marginTop: 8 }]}>
            <LinkBtn title="Send another message" onPress={() => { setSent(false); setForm((f) => ({ ...f, subject: '', message: '' })); setTouched({}); }} />
            {onNavigate && <LinkBtn solid title="Help centre" onPress={() => onNavigate('helpCenter')} />}
          </View>
        </View>
      ) : (
        <View style={[styles.card, { borderColor: c.border, backgroundColor: c.surface, gap: Spacing.md }]}>
          <View style={{ gap: 6 }}>
            <Text style={[styles.label, { color: c.muted }]}>Your name</Text>
            <TextInput value={form.name} onChangeText={(v) => set('name', v)} onBlur={() => setTouched((t) => ({ ...t, name: true }))} maxLength={50}
              autoComplete="name" accessibilityLabel="Your name" style={input('name')} placeholderTextColor={c.muted} />
            <FieldError text={show('name')} />
          </View>
          <View style={{ gap: 6 }}>
            <Text style={[styles.label, { color: c.muted }]}>Your email</Text>
            <TextInput value={form.email} onChangeText={(v) => set('email', v)} onBlur={() => setTouched((t) => ({ ...t, email: true }))} maxLength={254}
              keyboardType="email-address" autoCapitalize="none" autoComplete="email" accessibilityLabel="Your email" style={input('email')} placeholderTextColor={c.muted} />
            <FieldError text={show('email')} />
          </View>
          <View style={{ gap: 6 }}>
            <Text style={[styles.label, { color: c.muted }]}>Subject</Text>
            <TextInput value={form.subject} onChangeText={(v) => set('subject', v)} onBlur={() => setTouched((t) => ({ ...t, subject: true }))} maxLength={150}
              placeholder="e.g. Question about my Premium payment" accessibilityLabel="Subject" style={input('subject')} placeholderTextColor={c.muted} />
            <FieldError text={show('subject')} />
          </View>
          <View style={{ gap: 6 }}>
            <Text style={[styles.label, { color: c.muted }]}>Message</Text>
            <TextInput value={form.message} onChangeText={(v) => set('message', v)} onBlur={() => setTouched((t) => ({ ...t, message: true }))} maxLength={5000}
              multiline textAlignVertical="top" accessibilityLabel="Message" style={input('message', { minHeight: 130 })} placeholderTextColor={c.muted} />
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
              <View style={{ flex: 1 }}><FieldError text={show('message')} /></View>
              <Text style={{ color: c.muted, fontSize: 11 }}>{form.message.length}/5000</Text>
            </View>
          </View>
          {!!error && <Text accessibilityRole="alert" style={[styles.err, styles.errBox]}>{error}</Text>}
          <TouchableOpacity onPress={submit} disabled={busy} accessibilityRole="button" style={[styles.btn, { backgroundColor: GREEN, alignSelf: 'flex-start' }, busy && { opacity: 0.6 }]}>
            {busy ? <ActivityIndicator size="small" color="#fff" /> : <Send size={16} color="#fff" />}
            <Text style={{ color: '#fff', fontSize: FontSize.sm, fontWeight: FontWeight.semibold }}>Send message</Text>
          </TouchableOpacity>
        </View>
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.lg, paddingBottom: 60, gap: Spacing.xl },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  card: { borderWidth: 1, borderRadius: Radius['2xl'], padding: Spacing.lg },
  btn: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, height: 44, borderRadius: Radius.xl },
  label: { fontSize: FontSize.xs, fontWeight: FontWeight.semibold },
  input: { borderWidth: 1, borderRadius: Radius.xl, paddingHorizontal: 14, paddingVertical: 11, fontSize: FontSize.sm },
  err: { color: '#9c4430', fontSize: FontSize.xs },
  errBox: { backgroundColor: '#fbf0ec', padding: 10, borderRadius: Radius.lg, overflow: 'hidden' },
});
