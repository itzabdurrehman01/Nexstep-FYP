/**
 * Searchable dropdown — the mobile version of the website's common/SearchableSelect.jsx:
 * a button showing the current choice that opens a searchable list (with counts as hints).
 * Also exports SampleDataNotice, the same amber note the website shows for demo rows.
 */
import React, { useMemo, useState } from 'react';
import { FlatList, Modal, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Check, ChevronDown, Search, X } from 'lucide-react-native';
import { useTheme } from '../context/ThemeContext';
import { Colors, FontSize, FontWeight, Radius, Spacing } from '../utils/theme';

export type SelectOption = { value: string; label: string; hint?: string };

export function SelectField({ label, value, onChange, options, allLabel, placeholder, searchPlaceholder = 'Search…' }: {
  label?: string; value: string; onChange: (v: string) => void; options: SelectOption[];
  /** When set, an "All" row (value 'All') is listed first with this text. */
  allLabel?: string; placeholder?: string; searchPlaceholder?: string;
}) {
  const { colors: c } = useTheme();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const rows = useMemo(() => {
    const seen = new Set<string>();
    // Drop repeated values so the list shows each choice once (and React keys stay unique).
    const unique = options.filter((o) => (seen.has(o.value) ? false : (seen.add(o.value), true)));
    const all = allLabel ? [{ value: 'All', label: allLabel }, ...unique] : unique;
    const s = q.trim().toLowerCase();
    return s ? all.filter((o) => o.label.toLowerCase().includes(s) || (o.hint || '').toLowerCase().includes(s)) : all;
  }, [options, allLabel, q]);
  const current = value === 'All' && allLabel ? allLabel : options.find((o) => o.value === value)?.label;

  return (
    <View style={{ gap: 4 }}>
      {!!label && <Text style={{ color: c.muted, fontSize: FontSize.xs, fontWeight: FontWeight.semibold }}>{label}</Text>}
      <TouchableOpacity onPress={() => setOpen(true)} accessibilityRole="button" accessibilityLabel={label || placeholder}
        style={[styles.button, { borderColor: c.border, backgroundColor: c.surface }]}>
        <Text numberOfLines={1} style={{ flex: 1, color: current ? c.text : c.muted, fontSize: FontSize.sm }}>{current || placeholder || 'Select…'}</Text>
        <ChevronDown size={16} color={c.muted} />
      </TouchableOpacity>
      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <View style={styles.backdrop}>
          <View style={[styles.sheet, { backgroundColor: c.surface }]}>
            <View style={styles.head}>
              <Text style={{ color: c.text, fontWeight: FontWeight.bold, flex: 1 }}>{label || placeholder || 'Select'}</Text>
              <TouchableOpacity onPress={() => setOpen(false)} accessibilityLabel="Close" style={{ padding: 4 }}><X size={18} color={c.muted} /></TouchableOpacity>
            </View>
            <View style={[styles.search, { borderColor: c.border }]}>
              <Search size={15} color={c.muted} />
              <TextInput value={q} onChangeText={setQ} placeholder={searchPlaceholder} placeholderTextColor={c.muted} style={{ flex: 1, color: c.text, paddingVertical: 8 }} />
            </View>
            <FlatList
              data={rows}
              keyExtractor={(o) => o.value}
              keyboardShouldPersistTaps="handled"
              ListEmptyComponent={<Text style={{ color: c.muted, padding: Spacing.md }}>No matches.</Text>}
              renderItem={({ item }) => {
                const on = item.value === value;
                return (
                  <TouchableOpacity onPress={() => { onChange(item.value); setOpen(false); setQ(''); }} accessibilityState={{ selected: on }}
                    style={[styles.row, on && { backgroundColor: Colors.primary + '18' }]}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: on ? '#047857' : c.text, fontSize: FontSize.sm, fontWeight: on ? FontWeight.semibold : FontWeight.normal }}>{item.label}</Text>
                      {!!item.hint && <Text style={{ color: c.muted, fontSize: FontSize.xs }}>{item.hint}</Text>}
                    </View>
                    {on && <Check size={15} color="#047857" />}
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

export function SampleDataNotice({ show = true, ur = false }: { show?: boolean; ur?: boolean }) {
  if (!show) return null;
  return (
    <View style={styles.notice} accessibilityRole="text">
      <Text style={{ color: '#92400e', fontSize: FontSize.xs, lineHeight: 17 }}>
        <Text style={{ fontWeight: FontWeight.semibold }}>{ur ? 'نمونہ ڈیٹا: ' : 'Sample data: '}</Text>
        {ur ? 'یہ معلومات ڈیمو کے لیے ہیں۔ فیس، میرٹ اور آخری تاریخیں سرکاری ویب سائٹ پر ضرور چیک کریں۔' : 'some items are demo content. Check fees, cut-offs and deadlines on the official website before applying.'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  button:   { flexDirection: 'row', alignItems: 'center', gap: 8, height: 44, borderWidth: 1, borderRadius: Radius.lg, paddingHorizontal: Spacing.md },
  backdrop: { flex: 1, backgroundColor: 'rgba(2,6,23,0.55)', justifyContent: 'flex-end' },
  sheet:    { maxHeight: '75%', borderTopLeftRadius: Radius['2xl'], borderTopRightRadius: Radius['2xl'], padding: Spacing.lg, gap: Spacing.sm },
  head:     { flexDirection: 'row', alignItems: 'center' },
  search:   { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: Radius.lg, paddingHorizontal: Spacing.md },
  row:      { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: Spacing.md, paddingVertical: 10, borderRadius: Radius.lg },
  notice:   { borderRadius: Radius.lg, paddingHorizontal: Spacing.md, paddingVertical: 8, backgroundColor: '#fffbeb' },
});
