/**
 * Community forum — the mobile version of the website's tabs/CommunityTab.jsx:
 * hero with "Start a conversation", search + category chips, the real posts from /api/forum/posts
 * (no made-up sample posts), "helpful" votes and the ask-a-question sheet.
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Modal, KeyboardAvoidingView, Platform } from 'react-native';
import { Users, Heart, MessageCircle, Plus, Search, Send, Sparkles, X, CheckCircle2 } from 'lucide-react-native';
import { useTheme } from '../../context/ThemeContext';
import { useLanguage } from '../../context/LanguageContext';
import { FontSize, FontWeight, Radius, Spacing } from '../../utils/theme';
import { SelectField } from '../../components/SelectField';
import { apiClient } from '../../api/client';

const CATEGORIES: [string, string, string][] = [
  ['All', 'All conversations', 'تمام گفتگو'],
  ['ECAT & Entry Tests', 'Entry tests', 'داخلہ ٹیسٹ'],
  ['Grade 8 & Matric', 'Matric & secondary school', 'میٹرک اور ثانوی تعلیم'],
  ['Scholarships', 'Scholarships', 'اسکالرشپس'],
  ['Transnational / O-A Levels', 'O & A Levels', 'او اور اے لیولز'],
  ['University Life', 'University life', 'یونیورسٹی کی زندگی'],
  ['Career Guidance', 'Career guidance', 'کیریئر رہنمائی'],
];
const categoryLabel = (key: string, lang: string) => {
  const m = CATEGORIES.find(([k]) => k === key);
  return m ? (lang === 'ur' ? m[2] : m[1]) : key;
};

const COPY = {
  en: {
    eyebrow: 'People who are figuring it out together', title: 'The NexStep community',
    description: 'Honest advice, real university experiences, and practical answers from students and alumni across Pakistan.',
    ask: 'Start a conversation', search: 'Search conversations, universities, or topics', discussions: 'active discussions',
    recent: 'Latest conversations', noResults: 'Nothing matched that search yet.', clear: 'Clear filters', solved: 'Answer found',
    helpfulLabel: 'helpful', replies: 'replies', modalEyebrow: 'Share the context', modalTitle: 'Start a conversation',
    topic: 'What would you like to ask?', topicPlaceholder: 'For example: Which CS universities fit my marks?', category: 'Choose a category',
    details: 'Add the details', detailsPlaceholder: 'Share your marks, goals, or anything the community should know…', cancel: 'Cancel',
    publish: 'Publish question', publishFailed: 'Could not publish your question. Please check your connection and try again.',
  },
  ur: {
    eyebrow: 'وہ لوگ جو مل کر اپنا راستہ تلاش کر رہے ہیں', title: 'نیکسٹ اسٹیپ کمیونٹی',
    description: 'پاکستان بھر کے طلبہ اور سابق طلبہ سے سچا مشورہ، حقیقی یونیورسٹی تجربات اور مفید جواب حاصل کریں۔',
    ask: 'گفتگو شروع کریں', search: 'گفتگو، یونیورسٹی یا موضوع تلاش کریں', discussions: 'فعال گفتگوئیں',
    recent: 'تازہ گفتگوئیں', noResults: 'اس تلاش سے کوئی گفتگو نہیں ملی۔', clear: 'فلٹر ختم کریں', solved: 'جواب مل گیا',
    helpfulLabel: 'مددگار', replies: 'جوابات', modalEyebrow: 'اپنی صورتحال بتائیں', modalTitle: 'گفتگو شروع کریں',
    topic: 'آپ کیا پوچھنا چاہتے ہیں؟', topicPlaceholder: 'مثال: میرے نمبروں کے مطابق سی ایس کی کون سی یونیورسٹیاں بہتر ہیں؟', category: 'زمرہ منتخب کریں',
    details: 'مزید تفصیل لکھیں', detailsPlaceholder: 'اپنے نمبر، مقصد اور متعلقہ معلومات شیئر کریں…', cancel: 'منسوخ کریں',
    publish: 'سوال شائع کریں', publishFailed: 'آپ کا سوال شائع نہیں ہو سکا۔ کنکشن چیک کر کے دوبارہ کوشش کریں۔',
  },
};

type Post = { id: string; author: string; avatar: string; timeAgo: string; category: string; title: string; content: string; likes: number; commentsCount: number; solved: boolean };

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** Same format as the website's toLocaleDateString('en-PK', { month:'short', day:'numeric', year:'2-digit' }), e.g. "4 Dec 26". */
const shortDate = (iso: string) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? '' : `${d.getDate()} ${MONTHS[d.getMonth()]} ${String(d.getFullYear()).slice(-2)}`; };

export function CommunityScreen() {
  const { colors: c } = useTheme();
  const { language } = useLanguage();
  const lang = language === 'ur' ? 'ur' : 'en';
  const copy = COPY[lang];
  const [posts, setPosts] = useState<Post[]>([]);
  const [selectedTag, setSelectedTag] = useState('All');
  const [query, setQuery] = useState('');
  const [showAskModal, setShowAskModal] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newContent, setNewContent] = useState('');
  const [newTag, setNewTag] = useState('ECAT & Entry Tests');
  const [submitting, setSubmitting] = useState(false);
  const [publishError, setPublishError] = useState('');

  const loadPosts = useCallback(async (tag: string) => {
    try {
      const { data } = await apiClient.get('/api/forum/posts', { params: { limit: '30', ...(tag && tag !== 'All' ? { category: tag } : {}) } });
      if (Array.isArray(data?.data)) {
        setPosts(data.data.map((p: any) => ({
          id: p.id, author: p.author_name || 'NexStep Student', avatar: (p.author_name || 'N')[0], timeAgo: shortDate(p.created_at),
          category: p.category, title: p.title, content: p.body, likes: p.vote_count || 0, commentsCount: p.reply_count || 0, solved: p.is_solved || false,
        })));
      }
    } catch { /* keep the posts already shown */ }
  }, []);

  useEffect(() => { loadPosts(selectedTag); }, [selectedTag, loadPosts]);

  const visiblePosts = useMemo(() => {
    const term = query.trim().toLowerCase();
    return posts.filter((post) => (selectedTag === 'All' || post.category === selectedTag)
      && (!term || [post.title, post.content, post.author, post.category].join(' ').toLowerCase().includes(term)));
  }, [posts, query, selectedTag]);

  const handleLike = (id: string) => {
    setPosts((cur) => cur.map((p) => (p.id === id ? { ...p, likes: p.likes + 1 } : p)));
    apiClient.post(`/api/forum/posts/${id}/vote`, { value: 1 }).catch(() => {});
  };

  const handleCreatePost = async () => {
    if (!newTitle.trim() || !newContent.trim()) return;
    setSubmitting(true);
    setPublishError('');
    try {
      await apiClient.post('/api/forum/posts', { title: newTitle.trim(), body: newContent.trim(), category: newTag });
      await loadPosts(selectedTag);
      setShowAskModal(false);
      setNewTitle(''); setNewContent('');
    } catch (e: any) {
      setPublishError(e?.response?.data?.error || copy.publishFailed);
    } finally { setSubmitting(false); }
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {/* Hero */}
        <View style={styles.hero}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View style={styles.heroIcon}><Users size={16} color="#6ee7b7" /></View>
            <Text style={styles.eyebrow}>{copy.eyebrow.toUpperCase()}</Text>
          </View>
          <Text style={styles.heroTitle}>{copy.title}</Text>
          <Text style={{ color: '#cbd5e1', fontSize: FontSize.sm, lineHeight: 22 }}>{copy.description}</Text>
          <TouchableOpacity onPress={() => setShowAskModal(true)} style={styles.askBtn} accessibilityRole="button">
            <Plus size={16} color="#020617" /><Text style={{ color: '#020617', fontWeight: FontWeight.extrabold, fontSize: FontSize.sm }}>{copy.ask}</Text>
          </TouchableOpacity>
          <View style={styles.heroStat}>
            <Text style={{ color: '#fff', fontSize: FontSize.xl, fontWeight: FontWeight.extrabold }}>{posts.length}</Text>
            <Text style={{ color: '#94a3b8', fontSize: 11, fontWeight: FontWeight.bold }}>{copy.discussions.toUpperCase()}</Text>
          </View>
        </View>

        {/* Toolbar */}
        <View style={[styles.toolbar, { backgroundColor: c.surface, borderColor: c.border }]}>
          <View style={[styles.search, { borderColor: c.border, backgroundColor: c.bg }]}>
            <Search size={16} color={c.muted} />
            <TextInput value={query} onChangeText={setQuery} placeholder={copy.search} placeholderTextColor={c.muted} style={{ flex: 1, color: c.text, paddingVertical: 10, fontSize: FontSize.sm }} />
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {CATEGORIES.map(([key, en, ur]) => {
              const active = selectedTag === key;
              return (
                <TouchableOpacity key={key} onPress={() => setSelectedTag(key)} accessibilityState={{ selected: active }}
                  style={[styles.chip, { backgroundColor: active ? '#10b981' : c.surface2 }]}>
                  <Text style={{ color: active ? '#fff' : c.muted, fontSize: FontSize.xs, fontWeight: FontWeight.extrabold }}>{lang === 'ur' ? ur : en}</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        {/* Posts */}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={{ color: c.text, fontSize: FontSize.lg, fontWeight: FontWeight.extrabold }}>{copy.recent}</Text>
          <Text style={{ color: c.muted, fontSize: FontSize.xs, fontWeight: FontWeight.bold }}>{visiblePosts.length} {copy.discussions}</Text>
        </View>
        {visiblePosts.map((post) => (
          <View key={post.id} style={[styles.post, { backgroundColor: c.surface, borderColor: c.border }]}>
            <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                <View style={styles.avatar}><Text style={{ color: '#020617', fontWeight: FontWeight.extrabold }}>{post.avatar}</Text></View>
                <View style={{ flex: 1 }}>
                  <Text numberOfLines={1} style={{ color: c.text, fontSize: FontSize.xs, fontWeight: FontWeight.extrabold }}>{post.author}</Text>
                  <Text style={{ color: c.muted, fontSize: 11, fontWeight: FontWeight.semibold }}>{post.timeAgo}  •  {categoryLabel(post.category, lang)}</Text>
                </View>
              </View>
              {post.solved && (
                <View style={styles.solved}><CheckCircle2 size={14} color="#065f46" /><Text style={{ color: '#065f46', fontSize: 11, fontWeight: FontWeight.extrabold }}>{copy.solved}</Text></View>
              )}
            </View>
            <Text style={{ color: c.text, fontSize: FontSize.base, fontWeight: FontWeight.extrabold, marginTop: Spacing.md }}>{post.title}</Text>
            <Text style={{ color: c.muted, fontSize: FontSize.sm, lineHeight: 22, marginTop: 4 }}>{post.content}</Text>
            <View style={[styles.postFoot, { borderTopColor: c.border }]}>
              <TouchableOpacity onPress={() => handleLike(post.id)} style={styles.row} accessibilityLabel={`${post.likes} ${copy.helpfulLabel}`}>
                <Heart size={16} color={c.muted} /><Text style={{ color: c.muted, fontSize: FontSize.xs, fontWeight: FontWeight.extrabold }}>{post.likes} {copy.helpfulLabel}</Text>
              </TouchableOpacity>
              <View style={styles.row}><MessageCircle size={16} color={c.muted} /><Text style={{ color: c.muted, fontSize: FontSize.xs, fontWeight: FontWeight.extrabold }}>{post.commentsCount} {copy.replies}</Text></View>
            </View>
          </View>
        ))}
        {!visiblePosts.length && (
          <View style={[styles.empty, { borderColor: c.border, backgroundColor: c.surface }]}>
            <Sparkles size={24} color="#10b981" />
            <Text style={{ color: c.text, fontWeight: FontWeight.bold, marginTop: 8 }}>{copy.noResults}</Text>
            <TouchableOpacity onPress={() => { setSelectedTag('All'); setQuery(''); }} style={{ marginTop: 12 }}>
              <Text style={{ color: '#059669', fontSize: FontSize.xs, fontWeight: FontWeight.extrabold }}>{copy.clear}</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>

      {/* Ask sheet */}
      <Modal visible={showAskModal} transparent animationType="slide" onRequestClose={() => setShowAskModal(false)}>
        <KeyboardAvoidingView style={styles.backdrop} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={[styles.sheet, { backgroundColor: c.surface }]}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <View>
                <Text style={{ color: '#059669', fontSize: 11, fontWeight: FontWeight.extrabold, letterSpacing: 1.4 }}>{copy.modalEyebrow.toUpperCase()}</Text>
                <Text style={{ color: c.text, fontSize: FontSize['2xl'], fontWeight: FontWeight.extrabold, marginTop: 2 }}>{copy.modalTitle}</Text>
              </View>
              <TouchableOpacity onPress={() => setShowAskModal(false)} accessibilityLabel={copy.cancel} style={{ padding: 6 }}><X size={20} color={c.muted} /></TouchableOpacity>
            </View>
            <View style={{ gap: 6 }}>
              <Text style={[styles.label, { color: c.text }]}>{copy.topic}</Text>
              <TextInput value={newTitle} onChangeText={setNewTitle} placeholder={copy.topicPlaceholder} placeholderTextColor={c.muted}
                style={[styles.input, { borderColor: c.border, backgroundColor: c.bg, color: c.text }]} />
            </View>
            <SelectField label={copy.category} value={newTag} onChange={setNewTag} options={CATEGORIES.slice(1).map(([k]) => ({ value: k, label: categoryLabel(k, lang) }))} />
            <View style={{ gap: 6 }}>
              <Text style={[styles.label, { color: c.text }]}>{copy.details}</Text>
              <TextInput value={newContent} onChangeText={setNewContent} multiline textAlignVertical="top" placeholder={copy.detailsPlaceholder} placeholderTextColor={c.muted}
                style={[styles.input, { minHeight: 110, borderColor: c.border, backgroundColor: c.bg, color: c.text }]} />
            </View>
            {!!publishError && <Text accessibilityRole="alert" style={styles.error}>{publishError}</Text>}
            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8 }}>
              <TouchableOpacity onPress={() => setShowAskModal(false)} style={[styles.btn, { backgroundColor: c.surface2 }]}>
                <Text style={{ color: c.text, fontSize: FontSize.xs, fontWeight: FontWeight.extrabold }}>{copy.cancel}</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={handleCreatePost} disabled={submitting || !newTitle.trim() || !newContent.trim()}
                style={[styles.btn, { backgroundColor: '#10b981' }, (submitting || !newTitle.trim() || !newContent.trim()) && { opacity: 0.6 }]}>
                <Send size={14} color="#fff" /><Text style={{ color: '#fff', fontSize: FontSize.xs, fontWeight: FontWeight.extrabold }}>{copy.publish}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.lg, paddingBottom: 60, gap: Spacing.lg },
  hero: { backgroundColor: '#0b1220', borderRadius: Radius['2xl'], borderWidth: 1, borderColor: 'rgba(52,211,153,0.2)', padding: Spacing.xl, gap: Spacing.md },
  heroIcon: { width: 28, height: 28, borderRadius: 8, backgroundColor: 'rgba(52,211,153,0.15)', alignItems: 'center', justifyContent: 'center' },
  eyebrow: { flex: 1, color: '#6ee7b7', fontSize: 11, fontWeight: FontWeight.extrabold, letterSpacing: 1.6 },
  heroTitle: { color: '#fff', fontSize: 30, fontWeight: FontWeight.extrabold, letterSpacing: -1 },
  askBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: '#34d399', borderRadius: Radius.xl, paddingVertical: 12 },
  heroStat: { borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.1)', paddingTop: Spacing.md },
  toolbar: { borderWidth: 1, borderRadius: 28, padding: Spacing.md, gap: Spacing.sm },
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: Radius.xl, paddingHorizontal: 14 },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: Radius.xl },
  post: { borderWidth: 1, borderRadius: Radius['2xl'], padding: Spacing.lg },
  avatar: { width: 40, height: 40, borderRadius: 16, backgroundColor: '#6ee7b7', alignItems: 'center', justifyContent: 'center' },
  solved: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#d1fae5', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  postFoot: { flexDirection: 'row', gap: 20, marginTop: Spacing.md, paddingTop: 12, borderTopWidth: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  empty: { borderWidth: 1, borderStyle: 'dashed', borderRadius: Radius['2xl'], paddingVertical: 48, alignItems: 'center' },
  backdrop: { flex: 1, backgroundColor: 'rgba(2,6,23,0.7)', justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: Radius['2xl'], borderTopRightRadius: Radius['2xl'], padding: Spacing.xl, gap: Spacing.md },
  label: { fontSize: FontSize.xs, fontWeight: FontWeight.extrabold },
  input: { borderWidth: 1, borderRadius: Radius.xl, paddingHorizontal: 14, paddingVertical: 12, fontSize: FontSize.sm },
  error: { backgroundColor: '#fef2f2', color: '#b91c1c', fontSize: FontSize.xs, fontWeight: FontWeight.semibold, padding: 10, borderRadius: Radius.lg, overflow: 'hidden' },
  btn: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 10, borderRadius: Radius.xl },
});
