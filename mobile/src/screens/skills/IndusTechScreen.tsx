/**
 * INDUS Tech Connect — the mobile version of the website's tabs/IndusTechTab.jsx:
 * an introduction to PSEB's national IT talent platform, with links to it.
 * Facts are taken from industechconnect.pk (home, About and "For IT Students" pages).
 */
import React from 'react';
import { Linking, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import {
  Award, BookOpen, Briefcase, ExternalLink, FlaskConical, GraduationCap, Handshake, Landmark,
  Network, ShieldCheck, UserPlus, Users, Wrench,
} from 'lucide-react-native';
import { useTheme } from '../../context/ThemeContext';
import { FontSize, FontWeight, Radius, Spacing } from '../../utils/theme';

export const INDUS_URL = 'https://industechconnect.pk/';
const PORTAL = 'https://portal.industechconnect.pk';
const GREEN = '#0f7a58';

const SECTIONS = [
  { label: 'Jobs', desc: 'Open IT jobs and internships you can apply for.', url: `${PORTAL}/guest/jobs`, Icon: Briefcase },
  { label: 'Trainings', desc: 'Courses and bootcamps to build job-ready skills.', url: `${PORTAL}/guest/courses`, Icon: BookOpen },
  { label: 'Projects', desc: 'Real projects to gain work experience.', url: `${PORTAL}/guest/projects`, Icon: Wrench },
  { label: 'Scholarships', desc: 'IT-related scholarships in one list.', url: `${PORTAL}/guest/scholarships`, Icon: GraduationCap },
  { label: 'Mentorships', desc: 'Learn from working IT professionals.', url: `${PORTAL}/guest/mentorships`, Icon: Handshake },
  { label: 'TalentHub', desc: 'Profiles employers can find and hire from.', url: `${PORTAL}/guest/talenthub`, Icon: Users },
  { label: 'Research Hub', desc: 'Research repositories from academia.', url: `${PORTAL}/guest/research-repositories`, Icon: FlaskConical },
];

const FOR_STUDENTS = [
  { Icon: ShieldCheck, title: 'Verified profile', desc: 'Your degree, skills and trainings in one profile, checked through your university or government institutions.' },
  { Icon: Award, title: 'Trusted credentials', desc: 'Earn certificates that employers can trust.' },
  { Icon: Network, title: 'One connected system', desc: 'Universities, mentors and employers are on the same platform, so moving from study to work is clearer.' },
];

const STAKEHOLDERS = ['IT students', 'IT professionals', 'IT companies', 'Academia', 'International companies'];

const openUrl = (url: string) => { Linking.openURL(url).catch(() => {}); };

export function IndusTechScreen() {
  const { colors: c } = useTheme();
  const card = [styles.card, { backgroundColor: c.surface, borderColor: c.border }];
  const soft = { backgroundColor: c.surface2, borderRadius: Radius.lg, padding: 12 };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.bg }} contentContainerStyle={styles.content}>
      <View style={card}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Landmark size={14} color={GREEN} />
          <Text style={styles.kicker}>AN INITIATIVE OF PSEB · MINISTRY OF IT & TELECOM</Text>
        </View>
        <Text style={{ color: c.text, fontSize: FontSize.xl, fontWeight: FontWeight.extrabold }}>INDUS Tech Connect</Text>
        <Text style={{ color: c.text, fontSize: FontSize.sm, fontWeight: FontWeight.semibold }}>Integrated Network For Digital Upskilling & Success</Text>
        <Text style={{ color: c.muted, fontSize: FontSize.sm, lineHeight: 20 }}>
          Pakistan&apos;s national IT talent platform. It brings jobs, trainings, projects, scholarships, mentorships and verified
          credentials together in one place, and connects students with universities, professionals and employers. It is free for students.
        </Text>
        <TouchableOpacity onPress={() => openUrl(INDUS_URL)} accessibilityRole="link" style={styles.btnSolid}>
          <Text style={styles.btnSolidText}>Visit industechconnect.pk</Text><ExternalLink size={14} color="#fff" />
        </TouchableOpacity>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <TouchableOpacity onPress={() => openUrl(`${PORTAL}/create-account`)} accessibilityRole="link" style={[styles.btnGhost, { borderColor: c.border }]}>
            <UserPlus size={14} color={c.text} /><Text style={{ color: c.text, fontWeight: FontWeight.semibold, fontSize: FontSize.xs }}>Create profile</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => openUrl(`${PORTAL}/guest/`)} accessibilityRole="link" style={[styles.btnGhost, { borderColor: c.border }]}>
            <Text style={{ color: c.text, fontWeight: FontWeight.semibold, fontSize: FontSize.xs }}>Explore as guest</Text><ExternalLink size={13} color={c.text} />
          </TouchableOpacity>
        </View>
      </View>

      <View style={card}>
        <Text style={[styles.h2, { color: c.text }]}>What you can find there</Text>
        <Text style={{ color: c.muted, fontSize: FontSize.xs }}>Each link opens the section on INDUS Tech Connect. You can browse as a guest without an account.</Text>
        {SECTIONS.map(({ label, desc, url, Icon }) => (
          <TouchableOpacity key={label} onPress={() => openUrl(url)} accessibilityRole="link" accessibilityLabel={`${label}: ${desc}`} style={[soft, { flexDirection: 'row', gap: 10, alignItems: 'center' }]}>
            <View style={styles.iconBox}><Icon size={16} color="#0d6349" /></View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: c.text, fontSize: FontSize.sm, fontWeight: FontWeight.bold }}>{label}</Text>
              <Text style={{ color: c.muted, fontSize: FontSize.xs }}>{desc}</Text>
            </View>
            <ExternalLink size={14} color={c.muted} />
          </TouchableOpacity>
        ))}
      </View>

      <View style={card}>
        <Text style={[styles.h2, { color: c.text }]}>Why it helps IT students</Text>
        {FOR_STUDENTS.map(({ Icon, title, desc }) => (
          <View key={title} style={soft}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Icon size={15} color={GREEN} /><Text style={{ color: c.text, fontSize: FontSize.sm, fontWeight: FontWeight.bold }}>{title}</Text></View>
            <Text style={{ color: c.muted, fontSize: FontSize.sm, lineHeight: 20, marginTop: 2 }}>{desc}</Text>
          </View>
        ))}
        <Text style={{ color: c.text, fontSize: FontSize.sm, lineHeight: 20 }}>
          <Text style={{ fontWeight: FontWeight.bold }}>Good with NSCT: </Text>after your NSCT, use INDUS Tech Connect to fill skill gaps with trainings and to apply for internships and jobs.
        </Text>
      </View>

      <View style={card}>
        <Text style={[styles.h2, { color: c.text }]}>Who it is for</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {STAKEHOLDERS.map((s) => <Text key={s} style={styles.chip}>{s}</Text>)}
        </View>
        <Text style={{ color: c.muted, fontSize: FontSize.xs }}>INDUS Tech Connect is run by the Pakistan Software Export Board (PSEB), not by NexStep. Source: industechconnect.pk.</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.md, gap: Spacing.md, paddingBottom: 120 },
  card: { borderRadius: Radius.xl, borderWidth: 1, padding: Spacing.md, gap: Spacing.sm },
  kicker: { color: GREEN, fontSize: 10, fontWeight: FontWeight.bold, letterSpacing: 0.5, flexShrink: 1 },
  h2: { fontSize: FontSize.lg, fontWeight: FontWeight.bold },
  iconBox: { width: 34, height: 34, borderRadius: 10, backgroundColor: '#d1fae5', alignItems: 'center', justifyContent: 'center' },
  chip: { fontSize: 12, fontWeight: FontWeight.bold, color: '#0e4f3c', backgroundColor: '#d1fae5', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, overflow: 'hidden' },
  btnSolid: { flexDirection: 'row', gap: 6, backgroundColor: GREEN, borderRadius: Radius.lg, paddingVertical: 12, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  btnSolidText: { color: '#fff', fontWeight: FontWeight.bold, fontSize: FontSize.sm },
  btnGhost: { flex: 1, flexDirection: 'row', gap: 6, borderWidth: 1, borderRadius: Radius.lg, paddingVertical: 10, alignItems: 'center', justifyContent: 'center' },
});
