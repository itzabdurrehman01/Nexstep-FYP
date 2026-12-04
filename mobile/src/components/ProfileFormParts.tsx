/** Form pieces shared by the Profile and Settings screens (same look as the website's inputs and tag pickers). */
import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, TextInput } from 'react-native';
import { AlertCircle, Plus, X } from 'lucide-react-native';
import { useTheme } from '../context/ThemeContext';
import { FontSize, FontWeight, Radius } from '../utils/theme';

const GREEN = '#10b981';

export function SectionHeader({ Icon, title, subtitle, color = '#059669' }: { Icon: any; title: string; subtitle: string; color?: string }) {
  const { colors: c } = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
      <View style={[styles.secIcon, { backgroundColor: `${color}22` }]}><Icon size={17} color={color} /></View>
      <View style={{ flex: 1 }}>
        <Text style={{ color: c.text, fontSize: FontSize.sm, fontWeight: FontWeight.extrabold }}>{title}</Text>
        <Text style={{ color: c.muted, fontSize: FontSize.xs }}>{subtitle}</Text>
      </View>
    </View>
  );
}

export function Field({ label, value, onChange, error, Icon, placeholder, keyboard, editable = true, help }: { label: string; value: string; onChange?: (v: string) => void; error?: string; Icon?: any; placeholder?: string; keyboard?: 'phone-pad' | 'numeric' | 'url' | 'email-address'; editable?: boolean; help?: string }) {
  const { colors: c } = useTheme();
  return (
    <View style={{ gap: 4 }}>
      <Text style={[styles.label, { color: c.muted }]}>{label}</Text>
      <View style={[styles.inputRow, { borderColor: error ? '#f87171' : c.border, backgroundColor: c.surface2 }]}>
        {Icon && <Icon size={15} color={c.muted} />}
        <TextInput value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={c.muted} keyboardType={keyboard ?? 'default'}
          editable={editable} autoCapitalize={keyboard === 'url' || keyboard === 'email-address' ? 'none' : 'sentences'} style={{ flex: 1, color: c.text, fontSize: FontSize.sm, paddingVertical: 10 }} accessibilityLabel={label} />
      </View>
      {!!help && <Text style={{ color: c.muted, fontSize: 11 }}>{help}</Text>}
      {!!error && <View style={{ flexDirection: 'row', gap: 4, alignItems: 'center' }}><AlertCircle size={12} color="#dc2626" /><Text style={{ color: '#dc2626', fontSize: FontSize.xs, flex: 1 }}>{error}</Text></View>}
    </View>
  );
}

export function TagInput({ label, value, onChange, suggestions = [], maxTags = 12, placeholder = 'Type and press Enter' }: { label: string; value: string[]; onChange: (v: string[]) => void; suggestions?: string[]; maxTags?: number; placeholder?: string }) {
  const { colors: c } = useTheme();
  const [input, setInput] = useState('');
  const filtered = suggestions.filter((s) => s.toLowerCase().includes(input.toLowerCase()) && !value.includes(s)).slice(0, 6);
  const add = (tag: string) => {
    const clean = tag.trim();
    if (!clean || value.includes(clean) || value.length >= maxTags) return;
    onChange([...value, clean]); setInput('');
  };
  return (
    <View style={{ gap: 4 }}>
      <Text style={[styles.label, { color: c.muted }]}>{label} <Text style={{ fontWeight: FontWeight.normal }}>({value.length}/{maxTags})</Text></Text>
      <View style={[styles.tagBox, { borderColor: c.border, backgroundColor: c.surface2 }]}>
        {value.map((tag) => (
          <View key={tag} style={styles.tag}>
            <Text style={{ color: '#047857', fontSize: FontSize.xs, fontWeight: FontWeight.semibold }}>{tag}</Text>
            <TouchableOpacity onPress={() => onChange(value.filter((t) => t !== tag))} accessibilityLabel={`Remove ${tag}`} hitSlop={6}><X size={12} color="#047857" /></TouchableOpacity>
          </View>
        ))}
        {value.length < maxTags && (
          <TextInput value={input} onChangeText={(t) => { if (t.endsWith(',')) add(t.slice(0, -1)); else setInput(t); }} onSubmitEditing={() => add(input)} onBlur={() => { if (input.trim()) add(input); }}
            blurOnSubmit={false} returnKeyType="done" placeholder={value.length === 0 ? placeholder : ''} placeholderTextColor={c.muted}
            style={{ minWidth: 120, flexGrow: 1, color: c.text, fontSize: FontSize.sm, paddingVertical: 6 }} accessibilityLabel={label} />
        )}
      </View>
      {!!input.trim() && filtered.length > 0 && (
        <View style={[styles.suggest, { borderColor: c.border, backgroundColor: c.surface }]}>
          {filtered.map((s) => (
            <TouchableOpacity key={s} onPress={() => add(s)} style={styles.suggestRow}><Plus size={13} color={GREEN} /><Text style={{ color: c.text, fontSize: FontSize.sm }}>{s}</Text></TouchableOpacity>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 12, fontWeight: FontWeight.semibold },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: Radius.xl, paddingHorizontal: 14 },
  secIcon: { width: 36, height: 36, borderRadius: Radius.lg, alignItems: 'center', justifyContent: 'center' },
  tagBox: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, borderWidth: 1, borderRadius: Radius.xl, padding: 8, minHeight: 44 },
  tag: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(16,185,129,0.12)', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  suggest: { borderWidth: 1, borderRadius: Radius.lg, paddingVertical: 4 },
  suggestRow: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8 },
});
