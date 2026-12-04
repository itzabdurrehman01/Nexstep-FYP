/**
 * "Previous classes": work saved while the student was in an earlier class.
 * Everything else in the app shows the current class only.
 */
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { fetchClassHistory, fetchClassItems } from '../api/features';
import { LEVEL_BY_ID } from '../config/access';
import { useTheme } from '../context/ThemeContext';
import { Colors, FontSize, FontWeight, Radius, Spacing } from '../utils/theme';
import { Card } from './Card';

type History = { level: string; current: boolean; counts: Record<string, number> };
type Items = Awaited<ReturnType<typeof fetchClassItems>>;

const labelOf = (level: string, language: string) => {
  const l = LEVEL_BY_ID[level];
  return l ? (language === 'ur' ? l.labelUr : l.label) : level;
};

export function ClassHistory({ language = 'en', refreshKey }: { language?: string; refreshKey?: unknown }) {
  const { dark, colors: c } = useTheme();
  const [history, setHistory] = useState<History[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [items, setItems] = useState<Items | null>(null);
  const ur = language === 'ur';

  useEffect(() => {
    fetchClassHistory().then((rows) => setHistory(rows.filter((h) => !h.current))).catch(() => setHistory([]));
  }, [refreshKey]);

  useEffect(() => {
    if (!selected) return;
    setItems(null);
    fetchClassItems(selected).then(setItems).catch(() => setItems({ quiz: [], applications: [], bookmarks: [], skills: [] }));
  }, [selected]);

  if (!history.length) return null;

  const row = (key: string, title: string, sub?: string, url?: string) => (
    <TouchableOpacity key={key} disabled={!url} onPress={() => url && Linking.openURL(url)} style={styles.row}>
      <Text style={{ color: c.text, fontSize: FontSize.sm, flex: 1 }} numberOfLines={1}>{title}</Text>
      {!!sub && <Text style={{ color: c.muted, fontSize: FontSize.xs }}>{sub}</Text>}
      {!!url && <Text style={{ color: Colors.primary, fontSize: FontSize.xs }}> ↗</Text>}
    </TouchableOpacity>
  );

  return (
    <Card dark={dark} elevated style={styles.card}>
      <Text style={[styles.title, { color: c.text }]}>{ur ? 'پچھلی جماعتیں' : 'Previous classes'}</Text>
      <Text style={{ color: c.muted, fontSize: FontSize.xs }}>
        {ur ? 'پچھلی جماعت میں محفوظ کیا گیا کام یہاں محفوظ ہے۔' : 'Work you saved in an earlier class is kept here.'}
      </Text>
      <View style={styles.chips}>
        {history.map((h) => {
          const on = selected === h.level;
          const total = Object.values(h.counts).reduce((a, b) => a + b, 0);
          return (
            <TouchableOpacity key={h.level} onPress={() => setSelected(on ? null : h.level)} style={[styles.chip, { backgroundColor: on ? Colors.primary : c.surface2 }]}>
              <Text style={{ color: on ? '#06110d' : c.text, fontWeight: FontWeight.bold, fontSize: FontSize.xs }}>{labelOf(h.level, language)} · {total}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {selected && !items && <ActivityIndicator color={Colors.primary} />}
      {selected && items && (
        <View style={{ gap: Spacing.sm }}>
          {items.quiz.length > 0 && (
            <View>
              <Text style={[styles.section, { color: c.text }]}>{ur ? 'دلچسپی ٹیسٹ' : 'Interest test results'}</Text>
              {items.quiz.map((q: any) => row(`q-${q.id}`, q.code, q.date))}
            </View>
          )}
          {items.skills.length > 0 && (
            <View>
              <Text style={[styles.section, { color: c.text }]}>{ur ? 'مہارتیں' : 'Skills'}</Text>
              <Text style={{ color: c.muted, fontSize: FontSize.sm }}>{items.skills.map((s: any) => s.name).join(', ')}</Text>
            </View>
          )}
          {items.applications.length > 0 && (
            <View>
              <Text style={[styles.section, { color: c.text }]}>{ur ? 'درخواستیں' : 'Applications'}</Text>
              {items.applications.map((a: any) => row(`a-${a.id}`, a.title, a.status, a.officialUrl))}
            </View>
          )}
          {items.bookmarks.length > 0 && (
            <View>
              <Text style={[styles.section, { color: c.text }]}>{ur ? 'محفوظ' : 'Saved items'}</Text>
              {items.bookmarks.map((b: any) => row(`b-${b.id}`, b.title, b.type, b.officialUrl))}
            </View>
          )}
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { padding: Spacing.lg, marginTop: Spacing.md, gap: Spacing.sm },
  title: { fontSize: FontSize.lg, fontWeight: FontWeight.bold },
  section: { fontWeight: FontWeight.bold, marginBottom: 2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.xs },
  chip: { paddingHorizontal: Spacing.md, paddingVertical: 8, borderRadius: Radius.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs, paddingVertical: 3 },
});
