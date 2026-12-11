/**
 * What a CV matches: the skills and role keywords read from it, then jobs (title and skills), careers,
 * degrees to study next, missing skills and courses for them. Used by CV Match and the Resume screen.
 * The mobile version of the website's components/cv/CvResults.jsx.
 */
import React from 'react';
import { Linking, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { BookOpen, Briefcase, CheckCircle2, ExternalLink, GraduationCap, RotateCcw, Search, Sparkles, Target, XCircle } from 'lucide-react-native';
import { useTheme } from '../context/ThemeContext';
import { FontSize, FontWeight, Radius, Spacing } from '../utils/theme';

const open = (url?: string) => { if (url) Linking.openURL(url).catch(() => {}); };

function Chips({ items, tone = 'green' }: { items: string[]; tone?: 'green' | 'amber' | 'plain' }) {
  const { colors: c, dark } = useTheme();
  const look = tone === 'green'
    ? { backgroundColor: dark ? 'rgba(76,196,151,0.16)' : '#d1fae5', color: dark ? '#8fe0bf' : '#0e4f3c' }
    : tone === 'amber'
      ? { backgroundColor: dark ? 'rgba(240,183,90,0.16)' : '#f8e9c9', color: dark ? '#f5cd8a' : '#855413' }
      : { backgroundColor: c.surface2, color: c.text };
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
      {items.map((s) => <Text key={s} style={[styles.chip, look]}>{s}</Text>)}
    </View>
  );
}

export function CvResults({ result, onReset, title = 'What we found in your CV' }: { result: any; onReset?: () => void; title?: string }) {
  const { colors: c } = useTheme();
  const card = [styles.card, { backgroundColor: c.surface, borderColor: c.border }];
  const soft = { backgroundColor: c.surface2, borderRadius: Radius.lg, padding: 12 };
  const G = c.primary;
  const Head = ({ Icon, children }: { Icon: any; children: React.ReactNode }) => (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Icon size={15} color={G} /><Text style={{ color: c.text, fontWeight: FontWeight.bold }}>{children}</Text></View>
  );

  return (
    <View style={{ gap: Spacing.md }}>
      <View style={card}>
        <Text style={[styles.h2, { color: c.text }]}>{title}</Text>
        <Text style={{ color: c.muted, fontSize: FontSize.xs }}>{result.words} words read · {result.method}</Text>
        <Head Icon={Sparkles}>Skills ({result.skills.length})</Head>
        {result.skills.length ? <Chips items={result.skills} /> : <Text style={{ color: c.muted, fontSize: FontSize.sm }}>No known skills found. Add a clear “Skills” section to your CV.</Text>}
        {result.roleKeywords?.length > 0 && (<><Head Icon={Search}>Role keywords</Head><Chips items={result.roleKeywords} tone="plain" /></>)}
        <Head Icon={Briefcase}>Experience</Head>
        <Text style={{ color: c.text, fontSize: FontSize.sm }}>{result.experience.years ? `About ${result.experience.years} year${result.experience.years === 1 ? '' : 's'}` : 'No work years found'}</Text>
        {result.experience.roles.slice(0, 3).map((r: string) => <Text key={r} numberOfLines={1} style={{ color: c.muted, fontSize: FontSize.xs }}>{r}</Text>)}
        <Head Icon={GraduationCap}>Education</Head>
        {result.education.length ? result.education.slice(0, 3).map((e: any) => (
          <Text key={e.line} style={{ color: c.muted, fontSize: FontSize.xs }}>{[e.degree, e.institution, e.year].filter(Boolean).join(' · ') || e.line}</Text>
        )) : <Text style={{ color: c.muted, fontSize: FontSize.sm }}>No education lines found</Text>}
        {onReset && (
          <TouchableOpacity onPress={onReset} style={[styles.btnGhost, { borderColor: c.border }]}>
            <RotateCcw size={14} color={c.text} /><Text style={{ color: c.text, fontWeight: FontWeight.semibold }}>Read another CV</Text>
          </TouchableOpacity>
        )}
      </View>

      <View style={card}>
        <Text style={[styles.h2, { color: c.text }]}>Jobs that match your CV</Text>
        <Text style={{ color: c.muted, fontSize: FontSize.xs }}>Score = Skill 50% + Experience 30% + Education 20%.</Text>
        {result.jobs.length === 0 ? <Text style={{ color: c.muted }}>No job in NexStep matches this CV yet.</Text> : result.jobs.map((j: any) => (
          <View key={j.id} style={[soft, { gap: 4 }]}>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: c.text, fontWeight: FontWeight.bold }}>{j.title}{j.isSample ? '  · SAMPLE' : ''}</Text>
                <Text style={{ color: c.muted, fontSize: FontSize.xs }}>{[j.company, j.city, j.type].filter(Boolean).join(' · ')}</Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={{ color: G, fontSize: 20, fontWeight: FontWeight.extrabold }}>{j.score.overall}%</Text>
                <Text style={{ color: c.muted, fontSize: 10 }}>S{j.score.skill} · E{j.score.experience} · Ed{j.score.education}</Text>
              </View>
            </View>
            {j.titleMatch?.length > 0 && <View style={styles.row}><Target size={13} color={G} style={{ marginTop: 2 }} /><Text style={{ color: c.success, fontSize: FontSize.xs, flex: 1 }}>Title matches your CV: {j.titleMatch.join(', ')}</Text></View>}
            {j.score.matched.length > 0 && <View style={styles.row}><CheckCircle2 size={13} color={G} style={{ marginTop: 2 }} /><Text style={{ color: c.success, fontSize: FontSize.xs, flex: 1 }}>{j.score.matched.join(', ')}</Text></View>}
            {j.score.missing.length > 0 && <View style={styles.row}><XCircle size={13} color={c.warning} style={{ marginTop: 2 }} /><Text style={{ color: c.warning, fontSize: FontSize.xs, flex: 1 }}>Missing: {j.score.missing.join(', ')}</Text></View>}
            <TouchableOpacity onPress={() => open(j.applyUrl)} accessibilityRole="link" style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Text style={{ color: G, fontWeight: FontWeight.bold, fontSize: FontSize.sm }}>Apply</Text><ExternalLink size={13} color={G} />
            </TouchableOpacity>
          </View>
        ))}
      </View>

      <View style={card}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Target size={16} color={G} /><Text style={[styles.h2, { color: c.text }]}>Careers that fit</Text></View>
        {result.careers.length === 0 ? <Text style={{ color: c.muted }}>No career matches yet.</Text> : result.careers.map((cr: any) => (
          <View key={cr.id} style={{ gap: 4 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Text style={{ color: c.text, fontWeight: FontWeight.semibold, flex: 1 }}>{cr.title}</Text><Text style={{ color: c.muted }}>{cr.fit}%</Text></View>
            <View style={[styles.bar, { backgroundColor: c.surface2 }]}><View style={{ width: `${cr.fit}%`, height: '100%', backgroundColor: G, borderRadius: 4 }} /></View>
            <Text style={{ color: c.muted, fontSize: FontSize.xs }}>{[cr.titleMatch?.length ? `Your roles: ${cr.titleMatch.join(', ')}` : '', cr.matched.length ? `You have: ${cr.matched.join(', ')}` : ''].filter(Boolean).join(' · ')}</Text>
          </View>
        ))}
      </View>

      {result.degrees?.length > 0 && (
        <View style={card}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><GraduationCap size={16} color={G} /><Text style={[styles.h2, { color: c.text, flex: 1 }]}>Degrees that build on your CV</Text></View>
          <Text style={{ color: c.muted, fontSize: FontSize.xs }}>From the words, subjects and roles in your CV.</Text>
          {result.degrees.map((d: any) => (
            <View key={d.id} style={[soft, { gap: 2 }]}>
              <Text style={{ color: c.text, fontWeight: FontWeight.bold }}>{d.name}</Text>
              <Text style={{ color: c.muted, fontSize: FontSize.xs }}>{d.field}</Text>
              {d.reasons.map((r: string) => <Text key={r} style={{ color: c.text, fontSize: FontSize.xs }}>• {r}</Text>)}
            </View>
          ))}
        </View>
      )}

      <View style={card}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><BookOpen size={16} color={G} /><Text style={[styles.h2, { color: c.text, flex: 1 }]}>Skills to add, and courses for them</Text></View>
        {result.missingSkills.length > 0 ? <Chips items={result.missingSkills} tone="amber" /> : <Text style={{ color: c.muted }}>No missing skills for your best matches.</Text>}
        {result.courses.map((co: any) => (
          <TouchableOpacity key={co.id} onPress={() => open(co.url)} accessibilityRole="link" style={soft}>
            <Text style={{ color: c.text, fontWeight: FontWeight.bold, fontSize: FontSize.sm }}>{co.title}</Text>
            <Text style={{ color: c.muted, fontSize: FontSize.xs }}>{[co.provider, co.price].filter(Boolean).join(' · ')} · Teaches {co.teaches.join(', ')}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: Radius.xl, borderWidth: 1, padding: Spacing.md, gap: Spacing.sm },
  h2: { fontSize: FontSize.lg, fontWeight: FontWeight.bold },
  row: { flexDirection: 'row', gap: 4, alignItems: 'flex-start' },
  chip: { fontSize: 12, fontWeight: FontWeight.bold, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, overflow: 'hidden' },
  bar: { height: 8, borderRadius: 4, overflow: 'hidden' },
  btnGhost: { flexDirection: 'row', gap: 6, borderWidth: 1, borderRadius: Radius.lg, paddingVertical: 10, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
});

export default CvResults;
