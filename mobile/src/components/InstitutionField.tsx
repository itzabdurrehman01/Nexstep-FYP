/**
 * "School / college / university" field. Suggests only the institutions for the
 * student's class (schools for 8–10, colleges for 11–12, polytechnics for DAE,
 * universities for university), same list as the website; any name can be typed.
 *
 * It opens a search sheet instead of an inline list: with the keyboard open, an
 * inline list lost the first tap (the tap only closed the keyboard and the list
 * vanished), so a choice could not be picked.
 */
import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Modal, Text, TextInput, TouchableOpacity, View, StyleSheet } from 'react-native';
import { Check, ChevronDown, PencilLine, Search, X } from 'lucide-react-native';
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
  const ur = language === 'ur';
  const key = level || '';
  const [data, setData] = useState(() => cache.get(key) || { stage: '', options: [] as Option[] });
  const [loading, setLoading] = useState(!cache.has(key));
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');

  useEffect(() => {
    const cached = cache.get(key);
    if (cached) { setData(cached); setLoading(false); return undefined; }
    let alive = true;
    setLoading(true);
    apiClient.get('/api/institutions', { params: key ? { level: key } : {} })
      .then(({ data: d }) => {
        const next = { stage: String(d?.stage || ''), options: Array.isArray(d?.data) ? d.data as Option[] : [] };
        cache.set(key, next);
        if (alive) setData(next);
      })
      .catch(() => {})
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [key]);

  const [label, placeholder] = (TEXT[data.stage] || TEXT.university)[ur ? 'ur' : 'en'];
  const typed = q.trim();
  const rows = useMemo(() => {
    const s = typed.toLowerCase();
    return s ? data.options.filter((o) => o.name.toLowerCase().includes(s) || (o.hint || '').toLowerCase().includes(s)) : data.options;
  }, [typed, data.options]);
  const exact = rows.some((o) => o.name.toLowerCase() === typed.toLowerCase());

  const choose = (name: string) => { onChange(name); setOpen(false); setQ(''); };
  const show = () => { setQ(''); setOpen(true); };

  return (
    <View style={{ gap: Spacing.sm }}>
      <Text style={[styles.legend, { color: c.text }]}>{label}</Text>
      <TouchableOpacity onPress={show} accessibilityRole="button" accessibilityLabel={label}
        style={[styles.button, { borderColor: c.border, backgroundColor: c.surface }]}>
        <Text numberOfLines={1} style={{ flex: 1, color: value ? c.text : c.muted, fontSize: FontSize.sm }}>{value || placeholder}</Text>
        {value
          ? <TouchableOpacity onPress={() => onChange('')} hitSlop={8} accessibilityLabel={ur ? 'صاف کریں' : 'Clear'}><X size={16} color={c.muted} /></TouchableOpacity>
          : <ChevronDown size={16} color={c.muted} />}
      </TouchableOpacity>

      <Modal visible={open} transparent animationType="slide" statusBarTranslucent onRequestClose={() => setOpen(false)}>
        <View style={styles.backdrop}>
          <View style={[styles.sheet, { backgroundColor: c.surface }]}>
            <View style={styles.head}>
              <Text style={{ color: c.text, fontWeight: FontWeight.bold, fontSize: FontSize.base, flex: 1 }}>{label}</Text>
              <TouchableOpacity onPress={() => setOpen(false)} accessibilityLabel={ur ? 'بند کریں' : 'Close'} style={{ padding: 4 }}><X size={20} color={c.muted} /></TouchableOpacity>
            </View>
            <View style={[styles.search, { borderColor: c.border }]}>
              <Search size={16} color={c.muted} />
              <TextInput value={q} onChangeText={setQ} placeholder={placeholder} placeholderTextColor={c.muted} autoFocus
                returnKeyType="done" onSubmitEditing={() => { if (typed) choose(rows.length === 1 ? rows[0].name : typed); }}
                style={{ flex: 1, color: c.text, paddingVertical: 10, fontSize: FontSize.sm }} />
            </View>
            {loading && <ActivityIndicator color={Colors.primary} style={{ marginVertical: Spacing.md }} />}
            <FlatList
              data={rows}
              keyExtractor={(o, i) => `${o.name}-${i}`}
              keyboardShouldPersistTaps="always"
              initialNumToRender={20}
              ListHeaderComponent={typed && !exact ? (
                <TouchableOpacity onPress={() => choose(typed)} style={[styles.row, { backgroundColor: Colors.primary + '14' }]}>
                  <PencilLine size={16} color="#0d6349" />
                  <Text style={{ color: '#0d6349', fontSize: FontSize.sm, fontWeight: FontWeight.semibold, flex: 1 }}>
                    {ur ? `"${typed}" استعمال کریں` : `Use "${typed}"`}
                  </Text>
                </TouchableOpacity>
              ) : undefined}
              ListEmptyComponent={!loading && !typed ? (
                <Text style={{ color: c.muted, padding: Spacing.md }}>{ur ? 'اپنے ادارے کا نام لکھیں۔' : 'Type the name of your institution.'}</Text>
              ) : undefined}
              renderItem={({ item }) => {
                const on = item.name === value;
                return (
                  <TouchableOpacity onPress={() => choose(item.name)} accessibilityState={{ selected: on }}
                    style={[styles.row, on && { backgroundColor: Colors.primary + '18' }]}>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={{ color: on ? '#0d6349' : c.text, fontSize: FontSize.sm, fontWeight: FontWeight.semibold }}>{item.name}</Text>
                      {!!item.hint && <Text style={{ color: c.muted, fontSize: FontSize.xs }}>{item.hint}</Text>}
                    </View>
                    {on && <Check size={16} color="#0d6349" />}
                  </TouchableOpacity>
                );
              }}
            />
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  legend: { fontSize: FontSize.sm, fontWeight: FontWeight.bold },
  button: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 46, borderWidth: 1, borderRadius: Radius.md, paddingHorizontal: Spacing.md },
  backdrop: { flex: 1, backgroundColor: 'rgba(2,6,23,0.55)', justifyContent: 'flex-end' },
  // Tall sheet so the search box and first results stay above the keyboard.
  sheet: { height: '88%', borderTopLeftRadius: Radius['2xl'], borderTopRightRadius: Radius['2xl'], padding: Spacing.lg, gap: Spacing.sm },
  head: { flexDirection: 'row', alignItems: 'center' },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: Radius.lg, paddingHorizontal: Spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: Spacing.md, paddingVertical: 12, borderRadius: Radius.lg },
});
