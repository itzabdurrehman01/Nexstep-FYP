/**
 * Help Center — the mobile version of the website's tabs/HelpCenterTab.jsx and faq/FaqAccordion.jsx:
 * an FAQ / Report Bug switch, the searchable FAQ accordion and the bug report form.
 */
import React, { useMemo, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput } from 'react-native';
import {
  HelpCircle, Search, ChevronDown, ChevronUp, Sparkles, GraduationCap, Award, DollarSign, Briefcase, Layers,
  MessageSquare, ThumbsUp, ThumbsDown, Check, ArrowRight, Zap, CheckCircle2,
} from 'lucide-react-native';
import { useTheme } from '../../context/ThemeContext';
import { FontSize, FontWeight, Radius, Spacing, Fonts } from '../../utils/theme';
import { apiClient } from '../../api/client';
import { FAQS, FAQ_CATEGORIES, type FaqCategoryId } from '../../config/faqData';

const ICONS: Record<string, any> = { Layers, Sparkles, GraduationCap, Award, DollarSign, Briefcase };
const GREEN = '#179068';

type Props = { onNavigate?: (route: string) => void };

export function HelpCenterScreen({ onNavigate }: Props) {
  const { colors: c } = useTheme();
  const [tab, setTab] = useState<'faq' | 'bug'>('faq');

  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.bg }} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={styles.header}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: Spacing.md }}>
          <View style={styles.headerIcon}><HelpCircle size={24} color="#fff" /></View>
          <View style={{ flex: 1 }}>
            <Text style={styles.headerTitle}>Help Center & Support Desk</Text>
            <Text style={styles.headerSub}>NexStep AI platform assistance and technical support</Text>
          </View>
        </View>
        <View style={styles.switch}>
          {(['faq', 'bug'] as const).map((id) => (
            <TouchableOpacity key={id} onPress={() => setTab(id)} style={[styles.switchBtn, tab === id && { backgroundColor: GREEN }]} accessibilityRole="button" accessibilityState={{ selected: tab === id }}>
              <Text style={{ color: tab === id ? '#fff' : '#cbd5e1', fontWeight: tab === id ? FontWeight.bold : FontWeight.medium, fontSize: FontSize.sm }}>{id === 'faq' ? 'FAQ' : 'Report Bug'}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
      {tab === 'faq' ? <FaqAccordion onNavigate={onNavigate} /> : <BugForm />}

      {onNavigate && (
        <View style={{ borderWidth: 1, borderColor: c.border, backgroundColor: c.surface, borderRadius: Radius['2xl'], padding: Spacing.lg, gap: 8 }}>
          <Text style={{ color: c.text, fontSize: FontSize.sm, fontWeight: FontWeight.semibold }}>Didn't find your answer?</Text>
          <Text style={{ color: c.muted, fontSize: FontSize.xs }}>Send our team a message and we will reply to your email.</Text>
          <TouchableOpacity onPress={() => onNavigate('contact')} accessibilityRole="button"
            style={{ alignSelf: 'flex-start', backgroundColor: GREEN, paddingHorizontal: 16, paddingVertical: 10, borderRadius: Radius.xl }}>
            <Text style={{ color: '#fff', fontSize: FontSize.sm, fontWeight: FontWeight.semibold }}>Contact us</Text>
          </TouchableOpacity>
        </View>
      )}
    </ScrollView>
  );
}

function FaqAccordion({ onNavigate }: Props) {
  const { colors: c } = useTheme();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<FaqCategoryId>('all');
  const [open, setOpen] = useState<number[]>([0]);
  const [feedback, setFeedback] = useState<Record<number, 'yes' | 'no'>>({});

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return FAQS.filter((f) => (category === 'all' || f.category === category)
      && (!q || f.question.toLowerCase().includes(q) || f.answer.toLowerCase().includes(q)));
  }, [query, category]);

  const toggle = (i: number) => setOpen((o) => (o.includes(i) ? o.filter((x) => x !== i) : [...o, i]));
  const allOpen = open.length === filtered.length;

  return (
    <View style={{ gap: Spacing.lg }}>
      <View style={styles.hero}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
          <View style={styles.heroPill}><HelpCircle size={12} color="#4cc497" /><Text style={{ color: '#4cc497', fontSize: 11, fontWeight: FontWeight.bold }}>Knowledge Base & Support</Text></View>
          <Text style={{ color: '#94a3b8', fontSize: 11 }}>| Instant Platform Guidance</Text>
        </View>
        <Text style={styles.heroTitle}>Frequently Asked Questions</Text>
        <Text style={{ color: '#cbd5e1', fontSize: FontSize.sm, lineHeight: 20 }}>
          Find instant, comprehensive answers about NexStep AI career guidance, university merit calculations, scholarships, and subscription features.
        </Text>
        <View style={styles.countBox}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: '#94a3b8', fontSize: 11, fontWeight: FontWeight.extrabold, textTransform: 'uppercase' }}>Total FAQs Available</Text>
            <Text style={{ color: '#4cc497', fontSize: FontSize.xl, fontWeight: FontWeight.extrabold }}>{FAQS.length} Guides</Text>
          </View>
          <View style={styles.zap}><Zap size={20} color="#4cc497" /></View>
        </View>
        <View style={styles.search}>
          <Search size={16} color="#94a3b8" />
          <TextInput value={query} onChangeText={setQuery} placeholder="Search questions, e.g. scholarship, merit, admission" placeholderTextColor="#94a3b8" style={{ flex: 1, color: '#fff', fontSize: FontSize.sm, paddingVertical: 10 }} accessibilityLabel="Search questions" />
          {!!query && <TouchableOpacity onPress={() => setQuery('')}><Text style={{ color: '#94a3b8', fontSize: 12, fontWeight: FontWeight.bold }}>Clear</Text></TouchableOpacity>}
        </View>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {FAQ_CATEGORIES.map((cat) => {
          const Icon = ICONS[cat.icon] ?? Layers;
          const active = category === cat.id;
          return (
            <TouchableOpacity key={cat.id} onPress={() => setCategory(cat.id)} style={[styles.chip, active ? { backgroundColor: '#0f7a58', borderColor: '#0f7a58' } : { backgroundColor: c.surface, borderColor: c.border }]} accessibilityState={{ selected: active }}>
              <Icon size={14} color={active ? '#fff' : GREEN} />
              <Text style={{ color: active ? '#fff' : c.text, fontSize: 12, fontWeight: FontWeight.extrabold }}>{cat.label}</Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
      <TouchableOpacity onPress={() => setOpen(allOpen ? [] : filtered.map((_, i) => i))} style={[styles.expandBtn, { borderColor: c.border, backgroundColor: c.surface }]}>
        <Text style={{ color: c.text, fontSize: 12, fontWeight: FontWeight.extrabold }}>{allOpen ? 'Collapse All' : 'Expand All'}</Text>
      </TouchableOpacity>

      {filtered.length === 0 ? (
        <View style={[styles.empty, { backgroundColor: c.surface, borderColor: c.border }]}>
          <HelpCircle size={36} color={c.muted} />
          <Text style={{ color: c.text, fontSize: FontSize.lg, fontWeight: FontWeight.bold }}>No matching questions found</Text>
          <Text style={{ color: c.muted, fontSize: FontSize.sm, textAlign: 'center' }}>We couldn't find any FAQs matching "{query}". Try searching with different keywords or browse by category.</Text>
          <TouchableOpacity onPress={() => { setQuery(''); setCategory('all'); }} style={styles.resetBtn}><Text style={{ color: '#fff', fontWeight: FontWeight.bold, fontSize: 12 }}>Reset Filters</Text></TouchableOpacity>
        </View>
      ) : filtered.map((faq, i) => {
        const isOpen = open.includes(i);
        const fb = feedback[faq.id];
        return (
          <View key={faq.id} style={[styles.item, { backgroundColor: c.surface, borderColor: isOpen ? 'rgba(16,185,129,0.5)' : c.border }]}>
            <TouchableOpacity onPress={() => toggle(i)} style={styles.itemHead} accessibilityRole="button" accessibilityState={{ expanded: isOpen }}>
              <View style={[styles.qNum, { backgroundColor: isOpen ? GREEN : c.bg }]}><Text style={{ color: isOpen ? '#fff' : c.muted, fontSize: 12, fontWeight: FontWeight.extrabold }}>Q{i + 1}</Text></View>
              <Text style={{ flex: 1, color: c.text, fontSize: FontSize.sm, fontWeight: FontWeight.bold, lineHeight: 20 }}>{faq.question}</Text>
              {isOpen ? <ChevronUp size={18} color={GREEN} /> : <ChevronDown size={18} color={c.muted} />}
            </TouchableOpacity>
            {isOpen && (
              <View style={{ paddingHorizontal: Spacing.md, paddingBottom: Spacing.md, gap: Spacing.md }}>
                <Text style={{ color: c.muted, fontSize: FontSize.sm, lineHeight: 21 }}>{faq.answer}</Text>
                <View style={[styles.feedback, { borderColor: c.border }]}>
                  <Text style={{ color: c.muted, fontSize: 12, fontWeight: FontWeight.bold }}>Was this answer helpful to you?</Text>
                  {fb ? (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><Check size={14} color={GREEN} /><Text style={{ color: GREEN, fontSize: 12, fontWeight: FontWeight.bold }}>Thank you for your feedback!</Text></View>
                  ) : (
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      <TouchableOpacity onPress={() => setFeedback((p) => ({ ...p, [faq.id]: 'yes' }))} style={[styles.fbBtn, { borderColor: c.border }]}><ThumbsUp size={13} color={c.text} /><Text style={{ color: c.text, fontSize: 12, fontWeight: FontWeight.bold }}>Yes</Text></TouchableOpacity>
                      <TouchableOpacity onPress={() => setFeedback((p) => ({ ...p, [faq.id]: 'no' }))} style={[styles.fbBtn, { borderColor: c.border }]}><ThumbsDown size={13} color={c.text} /><Text style={{ color: c.text, fontSize: 12, fontWeight: FontWeight.bold }}>No</Text></TouchableOpacity>
                    </View>
                  )}
                </View>
              </View>
            )}
          </View>
        );
      })}

      <View style={styles.cta}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <MessageSquare size={18} color="#4cc497" />
          <Text style={{ color: '#fff', fontSize: FontSize.base, fontWeight: FontWeight.bold, flex: 1 }}>Have a specific question not listed here?</Text>
        </View>
        <Text style={{ color: '#cbd5e1', fontSize: FontSize.sm, lineHeight: 20 }}>Chat with the 24/7 NexStep AI Student Assistant or submit a inquiry directly to our counseling team.</Text>
        <TouchableOpacity onPress={() => onNavigate?.('chatbot')} style={styles.ctaBtn} accessibilityRole="button">
          <Text style={{ color: '#fff', fontWeight: FontWeight.bold, fontSize: FontSize.sm }}>Ask AI Assistant</Text>
          <ArrowRight size={16} color="#fff" />
        </TouchableOpacity>
      </View>
    </View>
  );
}

function BugForm() {
  const { colors: c } = useTheme();
  const [desc, setDesc] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);

  // Saved on the server (support_tickets) so the team can reply by email — same as the website.
  const submit = async () => {
    const message = desc.trim();
    setSent(false);
    if (message.length < 10) { setError('Describe the problem in at least 10 characters.'); return; }
    setError('');
    setSending(true);
    try {
      await apiClient.post('/api/support-tickets', { message, category: 'bug' });
      setSent(true);
      setDesc('');
    } catch (err: any) {
      setError(err?.response?.data?.error || err?.message || 'Could not send your report.');
    } finally {
      setSending(false);
    }
  };

  return (
    <View style={[styles.bugCard, { backgroundColor: c.surface, borderColor: c.border }]}>
      <Text style={{ color: c.text, fontSize: FontSize.lg, fontWeight: FontWeight.bold }}>Report a Bug or Suggest Feature</Text>
      {sent && (
        <View style={styles.success}><CheckCircle2 size={16} color={GREEN} /><Text style={{ color: GREEN, fontSize: FontSize.sm, flex: 1 }}>Report sent. We saved it and will reply to your account email.</Text></View>
      )}
      <Text style={{ color: c.muted, fontSize: 12, fontWeight: FontWeight.bold }}>Issue Description</Text>
      <TextInput
        value={desc}
        onChangeText={setDesc}
        multiline
        maxLength={2000}
        placeholder="Describe what went wrong or suggest an improvement..."
        placeholderTextColor={c.muted}
        style={[styles.textarea, { color: c.text, borderColor: error ? '#f43f5e' : c.border, backgroundColor: c.bg }]}
        accessibilityLabel="Issue Description"
      />
      {!!error && <Text accessibilityRole="alert" style={{ color: '#f43f5e', fontSize: 12 }}>{error}</Text>}
      <TouchableOpacity onPress={submit} disabled={sending} style={[styles.submit, sending && { opacity: 0.6 }]} accessibilityRole="button">
        <Text style={{ color: '#fff', fontWeight: FontWeight.bold, fontSize: FontSize.sm }}>{sending ? 'Sending…' : 'Submit Feedback'}</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.lg, paddingBottom: 60, gap: Spacing.lg },
  header: { backgroundColor: '#12201a', borderRadius: Radius['2xl'], padding: Spacing.lg, gap: Spacing.md },
  headerIcon: { width: 44, height: 44, borderRadius: Radius.xl, backgroundColor: GREEN, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { color: '#fff', fontSize: FontSize.lg, fontWeight: FontWeight.extrabold },
  headerSub: { color: '#94a3b8', fontSize: 12 },
  switch: { flexDirection: 'row', alignSelf: 'flex-start', backgroundColor: '#1e293b', borderRadius: Radius.lg, padding: 4, gap: 4 },
  switchBtn: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: Radius.md },
  hero: { backgroundColor: '#12201a', borderRadius: Radius['2xl'], padding: Spacing.lg, gap: Spacing.md },
  heroPill: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: 'rgba(16,185,129,0.12)', borderWidth: 1, borderColor: 'rgba(16,185,129,0.3)' },
  heroTitle: { color: '#fff', fontFamily: Fonts.display, fontSize: FontSize['2xl'], fontWeight: FontWeight.extrabold },
  countBox: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(30,41,59,0.9)', borderRadius: Radius.xl, padding: Spacing.md, borderWidth: 1, borderColor: '#334155' },
  zap: { width: 40, height: 40, borderRadius: Radius.lg, backgroundColor: 'rgba(16,185,129,0.12)', alignItems: 'center', justifyContent: 'center' },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: 'rgba(30,41,59,0.9)', borderRadius: Radius.xl, paddingHorizontal: 14, borderWidth: 1, borderColor: '#334155' },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: Radius.lg, borderWidth: 1 },
  expandBtn: { alignSelf: 'flex-end', paddingHorizontal: 12, paddingVertical: 7, borderRadius: Radius.lg, borderWidth: 1 },
  empty: { alignItems: 'center', gap: 8, padding: Spacing.xl, borderRadius: Radius['2xl'], borderWidth: 1 },
  resetBtn: { backgroundColor: '#0f7a58', paddingHorizontal: 14, paddingVertical: 8, borderRadius: Radius.lg, marginTop: 4 },
  item: { borderRadius: Radius['2xl'], borderWidth: 1, overflow: 'hidden' },
  itemHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, padding: Spacing.md },
  qNum: { width: 28, height: 28, borderRadius: Radius.lg, alignItems: 'center', justifyContent: 'center' },
  feedback: { borderTopWidth: 1, paddingTop: Spacing.sm, gap: 8 },
  fbBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 5, borderRadius: Radius.md, borderWidth: 1 },
  cta: { backgroundColor: '#12201a', borderRadius: Radius['2xl'], padding: Spacing.lg, gap: Spacing.md },
  ctaBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: '#0f7a58', borderRadius: Radius.xl, paddingVertical: 12 },
  bugCard: { borderRadius: Radius['2xl'], borderWidth: 1, padding: Spacing.lg, gap: Spacing.sm },
  success: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: Spacing.md, borderRadius: Radius.lg, backgroundColor: 'rgba(16,185,129,0.1)', borderWidth: 1, borderColor: 'rgba(16,185,129,0.3)' },
  textarea: { minHeight: 110, borderWidth: 1, borderRadius: Radius.lg, padding: Spacing.md, textAlignVertical: 'top', fontSize: FontSize.sm },
  submit: { backgroundColor: '#0f7a58', borderRadius: Radius.xl, paddingVertical: 12, alignItems: 'center', marginTop: 4 },
});
