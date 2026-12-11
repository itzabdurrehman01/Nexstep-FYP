/**
 * Class → university journey, milestones and deadline reminders.
 * Same content as the website's dashboard/JourneyPanel.jsx; used on Dashboard and Progress.
 */
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { CalendarDays, CheckCircle2, Circle, Check } from 'lucide-react-native';
import { Card } from './Card';
import { useTheme } from '../context/ThemeContext';
import { Colors, FontSize, FontWeight, Radius, Spacing } from '../utils/theme';
import { academicJourney, deadlineReminders, journeyMilestones, DEADLINE_KIND_LABEL } from '../utils/academicJourney';

export function JourneyPanel({ profile, onNavigate }: { profile: any; onNavigate?: (route: string) => void }) {
  const { dark, colors: c } = useTheme();
  const level: string | null = profile?.education?.level || null;
  const stages = academicJourney(level);
  const saved: string[] = profile?.guidance?.recommendations || [];
  const milestones = journeyMilestones(profile);
  const deadlines = deadlineReminders(profile);
  const done = milestones.filter((m) => m.done).length;

  return (
    <Card dark={dark} elevated style={styles.card}>
      <Text style={[styles.title, { color: c.text }]}>From your class to university</Text>
      <Text style={{ color: c.muted, fontSize: FontSize.xs }}>{done} of {milestones.length} milestones done</Text>

      <View style={styles.stageRow}>
        {stages.map((stage, i) => (
          <View key={stage.id} style={styles.stage}>
            <View style={[styles.dot,
              stage.state === 'done' ? { backgroundColor: Colors.primary, borderColor: Colors.primary }
                : stage.state === 'current' ? { backgroundColor: c.surface, borderColor: Colors.primary, borderWidth: 2 }
                  : { backgroundColor: c.surface2, borderColor: c.border }]}>
              {stage.state === 'done' ? <Check size={14} color="#fff" strokeWidth={3} accessibilityLabel="Done" /> : (
                <Text style={{ fontSize: FontSize.xs, fontWeight: FontWeight.bold, color: stage.state === 'current' ? Colors.primary : c.muted }}>{i + 1}</Text>
              )}
            </View>
            <Text numberOfLines={2} style={{ fontSize: 10, textAlign: 'center', color: stage.state === 'upcoming' ? c.muted : c.text }}>{stage.label}</Text>
          </View>
        ))}
      </View>

      {saved.length > 0 && (
        <Text style={{ color: c.muted, fontSize: FontSize.xs, marginTop: Spacing.sm }}>
          Saved on your profile: {saved.join(' · ')}{profile?.topRiasecCluster ? ` · Quiz ${profile.topRiasecCluster}` : ''}
        </Text>
      )}

      <Text style={[styles.overline, { color: c.muted }]}>MILESTONES</Text>
      {milestones.map((m) => (
        <TouchableOpacity key={m.label} style={styles.row} onPress={() => onNavigate?.(m.tab)} disabled={!onNavigate}>
          {m.done ? <CheckCircle2 size={16} color={Colors.primary} /> : <Circle size={16} color={c.border} />}
          <Text style={{ color: m.done ? c.text : c.muted, fontSize: FontSize.sm }}>{m.label}</Text>
        </TouchableOpacity>
      ))}

      <Text style={[styles.overline, { color: c.muted }]}>DEADLINE REMINDERS</Text>
      {deadlines.map((d) => (
        <View key={d.title} style={[styles.deadline, { backgroundColor: c.surface2 }]}>
          <CalendarDays size={16} color="#f43f5e" />
          <View style={{ flex: 1 }}>
            <Text style={{ color: c.text, fontSize: FontSize.sm, fontWeight: FontWeight.semibold }}>{d.title}</Text>
            <Text style={{ color: c.muted, fontSize: FontSize.xs }}>{d.date} · {d.days === 0 ? 'today' : `${d.days} days`} · {DEADLINE_KIND_LABEL[d.kind] || 'Reminder'}</Text>
          </View>
        </View>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  card:     { marginBottom: Spacing.lg },
  title:    { fontSize: FontSize.base, fontWeight: FontWeight.bold },
  overline: { fontSize: 11, fontWeight: FontWeight.bold, letterSpacing: 0.6, marginTop: Spacing.md, marginBottom: 4 },
  stageRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: Spacing.md },
  stage:    { alignItems: 'center', gap: 4, flex: 1 },
  dot:      { width: 30, height: 30, borderRadius: 15, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  row:      { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 3 },
  deadline: { flexDirection: 'row', gap: 8, padding: Spacing.sm, borderRadius: Radius.md, marginBottom: 6 },
});
