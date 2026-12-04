/**
 * "School / college / university" field. Suggests only the institutions for the
 * student's class (schools for 8–10, colleges for 11–12, polytechnics for DAE,
 * universities for university), same list as the website; any name can be typed.
 */
import React, { useEffect, useMemo, useState } from 'react';
import { Text, TextInput, TouchableOpacity, View, StyleSheet } from 'react-native';
import { apiClient } from '../api/client';
import { useLanguage } from '../context/LanguageContext';
import { useTheme } from '../context/ThemeContext';
import { Colors, FontSize, FontWeight, Radius, Spacing } from '../utils/theme';

type Option = { name: string; hint?: string };
const cache = new Map<string, { stage: string; options: Option[] }>();

const TEXT: Record<string, { en: [string, string]; ur: [string, string] }> = {
  school: { en: ['Your school', 'Search or type your school'], ur: ['آپ کا اسکول', 'اپنا اسکول تلاش کریں یا لکھیں'] },
  college: { en: ['Your college', 'Search or type your college'], ur: ['آپ کا کالج', 'اپنا کالج تلاش کریں یا لکھیں'] },
  polytechnic: { en: ['Your polytechnic / institute', 'Search or type your institute'], ur: ['آپ کا پولی ٹیکنک / ادارہ', 'اپنا ادارہ تلاش کریں یا لکھیں'] },
  university: { en: ['Your university', 'Search or type your university'], ur: ['آپ کی یونیورسٹی', 'اپنی یونیورسٹی تلاش کریں یا لکھیں'] },
};

export function InstitutionField({ level, value, onChange }: { level?: string | null; value: string; onChange: (v: string) => void }) {
  const { colors: c } = useTheme();
  const { language } = useLanguage();
  const key = level || '';
  const [data, setData] = useState(() => cache.get(key) || { stage: '', options: [] as Option[] });
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    const cached = cache.get(key);
    if (cached) { setData(cached); return undefined; }
    let alive = true;
    apiClient.get('/api/institutions', { params: key ? { level: key } : {} })
      .then(({ data: d }) => {
        const next = { stage: String(d?.stage || ''), options: Array.isArray(d?.data) ? d.data as Option[] : [] };
        cache.set(key, next);
        if (alive) setData(next);
      })
      .catch(() => {});
    return () => { alive = false; };
  }, [key]);

  const [label, placeholder] = (TEXT[data.stage] || TEXT.university)[language === 'ur' ? 'ur' : 'en'];
  const suggestions = useMemo(() => {
    const q = value.trim().toLowerCase();
    if (data.options.some((o) => o.name.toLowerCase() === q)) return [];
    return data.options.filter((o) => !q || o.name.toLowerCase().includes(q)).slice(0, 6);
  }, [value, data.options]);

  return (
    <View style={{ gap: Spacing.sm }}>
      <Text style={[styles.legend, { color: c.text }]}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChange}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        placeholder={placeholder}
        placeholderTextColor={c.muted}
        style={[styles.input, { color: c.text, borderColor: c.border, backgroundColor: c.surface }]}
      />
      {(focused || value.trim().length > 0) && suggestions.length > 0 && (
        <View style={[styles.list, { borderColor: c.border, backgroundColor: c.surface }]}>
          {suggestions.map((o) => (
            <TouchableOpacity key={o.name} onPress={() => { onChange(o.name); setFocused(false); }} style={styles.row}>
              <Text style={{ color: c.text, fontSize: FontSize.sm, fontWeight: FontWeight.semibold }}>{o.name}</Text>
              {!!o.hint && <Text style={{ color: c.muted, fontSize: FontSize.xs }}>{o.hint}</Text>}
            </TouchableOpacity>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  legend: { fontSize: FontSize.sm, fontWeight: FontWeight.bold },
  input: { height: 46, borderWidth: 1, borderRadius: Radius.md, paddingHorizontal: Spacing.md, fontSize: FontSize.sm },
  list: { borderWidth: 1, borderRadius: Radius.md, overflow: 'hidden' },
  row: { paddingHorizontal: Spacing.md, paddingVertical: 10, gap: 2, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: Colors.primary + '22' },
});
