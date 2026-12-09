/**
 * TEVTA & Free IT Skills — the mobile version of the website's tabs/TevtaItTab.jsx,
 * loading the same course list from the API (GET /api/tevta-it), so the app and the site never drift apart.
 */
import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Linking } from 'react-native';
import { Wrench, Laptop, CheckCircle2, ExternalLink, Award, DollarSign, Clock, HardHat, Building2 } from 'lucide-react-native';
import { useTheme } from '../../context/ThemeContext';
import { useLanguage } from '../../context/LanguageContext';
import { FontSize, FontWeight, Radius, Spacing } from '../../utils/theme';
import { SampleDataNotice } from '../../components/SelectField';
import { apiClient } from '../../api/client';

type TevtaCourse = { id: string; title: string; durationMonths: number; institute: string; field: string; minQualification: string; targetCareer: string; monthlyStipendPkr?: number | null; certificationBody?: string; officialUrl?: string; description: string };
type FreeItCourse = { id: string; title: string; provider: string; level: string; description: string; skillFocus: string; durationHrs: number | null; duration?: string; certificateType: string; url: string };

const COPY = {
  en: {
    title: 'TEVTA Trade Diplomas & Free IT Certifications',
    subtitle: 'A-Z technical trade skills and certified online skill programs (DigiSkills, Google, NAVTTC) for rapid employment.',
    tevtaTab: 'TEVTA Vocational Trade Diplomas', itCertTab: 'Free IT & Digital Skills', freeBadge: '100% Free Training',
  },
  ur: {
    title: 'ٹیوٹا فنی کورسز اور مفت آئی ٹی ڈگریز',
    subtitle: 'روزگار کے فوری حصول کے لیے فنی مہارتیں اور بلا معاوضہ آن لائن کورسز (دیگی سکلز، گوگل، نیوٹیک)۔',
    tevtaTab: 'ٹیوٹا ٹیکنیکل ڈپلومے', itCertTab: 'مفت آئی ٹی اور ڈیجیٹل اسکلز', freeBadge: '100% مفت تربیت',
  },
};
const GREEN = '#059669';

export function TevtaItScreen() {
  const { colors: c } = useTheme();
  const { language } = useLanguage();
  const ur = language === 'ur';
  const t = COPY[ur ? 'ur' : 'en'];
  const [tab, setTab] = useState<'tevta' | 'freeIt'>('tevta');
  const [courses, setCourses] = useState<{ tevta: TevtaCourse[]; freeIt: FreeItCourse[] } | null>(null);
  useEffect(() => {
    let alive = true;
    apiClient.get('/api/tevta-it')
      .then(({ data }) => { if (alive) setCourses({ tevta: Array.isArray(data?.tevta) ? data.tevta : [], freeIt: Array.isArray(data?.freeIt) ? data.freeIt : [] }); })
      .catch(() => { if (alive) setCourses({ tevta: [], freeIt: [] }); });
    return () => { alive = false; };
  }, []);
  const TEVTA_COURSES = courses?.tevta ?? [];
  const FREE_IT_COURSES = courses?.freeIt ?? [];
  const card = [styles.card, { backgroundColor: c.surface, borderColor: c.border }];

  const Row = ({ label, value, Icon, strong }: { label: string; value: string; Icon?: any; strong?: boolean }) => (
    <View style={styles.row}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
        {Icon && <Icon size={13} color={c.muted} />}
        <Text style={{ color: c.muted, fontSize: FontSize.xs }}>{label}</Text>
      </View>
      <Text style={{ color: strong ? GREEN : c.text, fontSize: FontSize.xs, fontWeight: FontWeight.semibold, flexShrink: 1, textAlign: 'right' }}>{value}</Text>
    </View>
  );

  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.bg }} contentContainerStyle={styles.content}>
      <SampleDataNotice ur={ur} />
      <View style={card}>
        <View style={{ flexDirection: 'row', gap: Spacing.md, alignItems: 'flex-start' }}>
          <View style={styles.heroIcon}><HardHat size={26} color="#fff" strokeWidth={2.25} /></View>
          <View style={{ flex: 1, gap: 6 }}>
            <View style={styles.pill}><Building2 size={12} color={GREEN} /><Text style={{ color: GREEN, fontSize: 11, fontWeight: FontWeight.bold }}>TEVTA Punjab • NAVTTC • Govt of Pakistan</Text></View>
            <Text style={{ color: c.text, fontSize: FontSize.xl, fontWeight: FontWeight.extrabold }}>{t.title}</Text>
            <Text style={{ color: c.muted, fontSize: FontSize.sm, lineHeight: 20 }}>{t.subtitle}</Text>
          </View>
        </View>
        <View style={[styles.tabs, { backgroundColor: c.surface2 }]} accessibilityRole="tablist">
          {([['tevta', t.tevtaTab, Wrench], ['freeIt', t.itCertTab, Laptop]] as const).map(([id, label, Icon]) => {
            const on = tab === id;
            return (
              <TouchableOpacity key={id} onPress={() => setTab(id)} accessibilityRole="tab" accessibilityState={{ selected: on }} style={[styles.tabBtn, on && { backgroundColor: c.surface }]}>
                <Icon size={14} color={on ? GREEN : c.muted} />
                <Text style={{ color: on ? GREEN : c.muted, fontSize: FontSize.xs, fontWeight: FontWeight.bold, flexShrink: 1 }}>{label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {tab === 'tevta' ? (
        courses === null ? <Text style={{ color: c.muted, fontSize: FontSize.sm }}>Loading courses…</Text> :
        TEVTA_COURSES.length === 0 ? <Empty title="No TEVTA courses yet" message="Technical and vocational courses will appear here once they are added." /> :
        TEVTA_COURSES.map((course) => (
          <View key={course.id} style={card}>
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}>
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={styles.field}>{course.field}</Text>
                <Text style={{ color: c.text, fontSize: FontSize.base, fontWeight: FontWeight.bold }}>{course.title}</Text>
                <View style={{ flexDirection: 'row', gap: 4, alignItems: 'center' }}><Building2 size={13} color={c.muted} /><Text style={{ color: c.muted, fontSize: FontSize.xs, flex: 1 }}>{course.institute}</Text></View>
              </View>
              <View style={[styles.badge, { backgroundColor: c.surface2 }]}><Clock size={12} color={c.text} /><Text style={{ color: c.text, fontSize: 11, fontWeight: FontWeight.bold }}>{course.durationMonths} Months</Text></View>
            </View>
            <Text style={{ color: c.muted, fontSize: FontSize.sm, lineHeight: 20 }}>{course.description}</Text>
            <View style={[styles.box, { backgroundColor: c.surface2 }]}>
              <Row label="Min Entry:" value={course.minQualification} />
              <Row label="Target Profession:" value={course.targetCareer} />
              {!!course.monthlyStipendPkr && <Row label="Govt Stipend:" Icon={DollarSign} value={`PKR ${course.monthlyStipendPkr.toLocaleString()}/mo (FREE)`} strong />}
            </View>
            <View style={styles.footer}>
              <Text style={{ color: c.muted, fontSize: 11, flex: 1 }}>PBTE & TEVTA Institutes Nationwide</Text>
              <View style={{ flexDirection: 'row', gap: 4, alignItems: 'center' }}><Award size={13} color={GREEN} /><Text style={{ color: GREEN, fontSize: 11, fontWeight: FontWeight.bold }}>Govt Certified</Text></View>
            </View>
          </View>
        ))
      ) : (
        courses === null ? <Text style={{ color: c.muted, fontSize: FontSize.sm }}>Loading courses…</Text> :
        FREE_IT_COURSES.length === 0 ? <Empty title="No IT certifications yet" message="Free IT and digital-skills programmes will appear here once they are added." /> :
        FREE_IT_COURSES.map((cert) => (
          <View key={cert.id} style={card}>
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}>
              <View style={{ flex: 1, gap: 4 }}>
                <View style={{ flexDirection: 'row', gap: 4, alignItems: 'center' }}><CheckCircle2 size={12} color={GREEN} /><Text style={styles.field}>{t.freeBadge}</Text></View>
                <Text style={{ color: c.text, fontSize: FontSize.base, fontWeight: FontWeight.bold }}>{cert.title}</Text>
                <View style={{ flexDirection: 'row', gap: 4, alignItems: 'center' }}><Award size={13} color={c.muted} /><Text style={{ color: c.muted, fontSize: FontSize.xs, flex: 1 }}>{cert.provider}</Text></View>
              </View>
              <View style={[styles.badge, { backgroundColor: c.surface2 }]}><Text style={{ color: c.text, fontSize: 11, fontWeight: FontWeight.bold }}>{cert.level}</Text></View>
            </View>
            <Text style={{ color: c.muted, fontSize: FontSize.sm, lineHeight: 20 }}>{cert.description}</Text>
            <View style={[styles.box, { backgroundColor: c.surface2 }]}>
              <Row label="Skills Taught" value={cert.skillFocus} />
              <Row label="Duration:" Icon={Clock} value={cert.durationHrs ? `~${cert.durationHrs} Hours • Self-Paced` : (cert.duration || "Self-paced")} />
              <Row label="Certificate:" value={cert.certificateType} />
            </View>
            <View style={styles.footer}>
              <View style={{ flexDirection: 'row', gap: 4, alignItems: 'center', flex: 1 }}><CheckCircle2 size={13} color={GREEN} /><Text style={{ color: GREEN, fontSize: 11, fontWeight: FontWeight.bold }}>100% Free Access</Text></View>
              <TouchableOpacity onPress={() => { void Linking.openURL(cert.url); }} style={styles.cta} accessibilityRole="link" accessibilityLabel={`Start learning ${cert.title} on the official portal`}>
                <Text style={{ color: '#fff', fontSize: FontSize.xs, fontWeight: FontWeight.bold }}>Start Learning</Text><ExternalLink size={13} color="#fff" />
              </TouchableOpacity>
            </View>
          </View>
        ))
      )}
    </ScrollView>
  );
}

function Empty({ title, message }: { title: string; message: string }) {
  const { colors: c } = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border, alignItems: 'center' }]}>
      <Text style={{ color: c.text, fontWeight: FontWeight.bold }}>{title}</Text>
      <Text style={{ color: c.muted, fontSize: FontSize.sm, textAlign: 'center' }}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.lg, paddingBottom: 60, gap: Spacing.lg },
  card: { borderRadius: Radius['2xl'], borderWidth: 1, padding: Spacing.lg, gap: Spacing.md },
  heroIcon: { width: 52, height: 52, borderRadius: Radius['2xl'], backgroundColor: GREEN, alignItems: 'center', justifyContent: 'center' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999, backgroundColor: 'rgba(16,185,129,0.1)' },
  tabs: { flexDirection: 'row', padding: 4, borderRadius: Radius.xl, gap: 4 },
  tabBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, paddingVertical: 8, paddingHorizontal: 6, borderRadius: Radius.lg },
  field: { color: GREEN, fontSize: 11, fontWeight: FontWeight.extrabold, textTransform: 'uppercase' },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999 },
  box: { borderRadius: Radius.xl, padding: Spacing.md, gap: 8 },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  footer: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cta: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: GREEN, paddingHorizontal: 12, paddingVertical: 8, borderRadius: Radius.lg },
});
