/**
 * Community forum — the mobile version of the website's tabs/CommunityTab.jsx:
 * hero with "Start a conversation", search + category chips, the real posts from /api/forum/posts
 * (no made-up sample posts), "helpful" votes and the ask-a-question sheet.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Modal, KeyboardAvoidingView, Platform } from 'react-native';
import { Users, Heart, MessageCircle, Plus, Search, Send, Sparkles, X, CheckCircle2, Trash2 } from 'lucide-react-native';
import { useTheme } from '../../context/ThemeContext';
import { useLanguage } from '../../context/LanguageContext';
import { FontSize, FontWeight, Radius, Spacing, Fonts } from '../../utils/theme';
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
    reply: 'Reply', hideReplies: 'Hide replies', replyPlaceholder: 'Write a reply…', sendReply: 'Send',
    noReplies: 'No replies yet. Be the first to help.', delete: 'Delete',
    confirmDelete: 'Delete this conversation and all its replies?', confirmReply: 'Delete this reply?',
    yesDelete: 'Yes, delete', keep: 'Keep', you: 'You', actionFailed: 'That did not work. Please try again.',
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
    reply: 'جواب دیں', hideReplies: 'جوابات چھپائیں', replyPlaceholder: 'اپنا جواب لکھیں…', sendReply: 'بھیجیں',
    noReplies: 'ابھی کوئی جواب نہیں۔ سب سے پہلے مدد کریں۔', delete: 'حذف کریں',
    confirmDelete: 'یہ گفتگو اور اس کے تمام جوابات حذف کریں؟', confirmReply: 'یہ جواب حذف کریں؟',
    yesDelete: 'ہاں، حذف کریں', keep: 'رہنے دیں', you: 'آپ', actionFailed: 'یہ کام نہیں ہو سکا۔ دوبارہ کوشش کریں۔',
  },
};

type Post = { id: string; author: string; avatar: string; timeAgo: string; category: string; title: string; content: string; likes: number; commentsCount: number; solved: boolean; likedByMe: boolean; isMine: boolean };
type Copy = typeof COPY['en'];
type Reply = { id: string; body: string; author_name?: string; created_at: string; is_mine?: boolean };

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** Same format as the website's toLocaleDateString('en-PK', { month:'short', day:'numeric', year:'2-digit' }), e.g. "4 Dec 26". */
const shortDate = (iso: string) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? '' : `${d.getDate()} ${MONTHS[d.getMonth()]} ${String(d.getFullYear()).slice(-2)}`; };

/** Two-step delete: the first tap asks, the second deletes. */
function ConfirmDelete({ copy, question, onConfirm }: { copy: Copy; question: string; onConfirm: () => Promise<void> }) {
  const { colors: c } = useTheme();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!asking) {
    return (
      <TouchableOpacity onPress={() => setAsking(true)} style={styles.row} accessibilityLabel={copy.delete}>
        <Trash2 size={15} color={c.muted} /><Text style={{ color: c.muted, fontSize: FontSize.xs, fontWeight: FontWeight.extrabold }}>{copy.delete}</Text>
      </TouchableOpacity>
    );
  }
  return (
    <View accessibilityRole="alert" style={{ gap: 6, flexShrink: 1 }}>
      <Text style={{ color: '#7f3829', fontSize: 11, fontWeight: FontWeight.bold }}>{question}</Text>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        <TouchableOpacity disabled={busy} onPress={async () => { setBusy(true); try { await onConfirm(); } finally { setBusy(false); setAsking(false); } }}
          style={[styles.smallBtn, { backgroundColor: '#9c4430' }, busy && { opacity: 0.6 }]}>
          <Text style={{ color: '#fff', fontSize: 11, fontWeight: FontWeight.extrabold }}>{copy.yesDelete}</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => setAsking(false)} style={[styles.smallBtn, { backgroundColor: c.surface2 }]}>
          <Text style={{ color: c.text, fontSize: 11, fontWeight: FontWeight.extrabold }}>{copy.keep}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

/** Replies under one post: read them, add one, delete your own. */
function PostThread({ postId, copy, onCountChange }: { postId: string; copy: Copy; onCountChange: (n: number) => void }) {
  const { colors: c } = useTheme();
  const [replies, setReplies] = useState<Reply[] | null>(null);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const countRef = useRef(onCountChange);
  useEffect(() => { countRef.current = onCountChange; });

  const load = useCallback(async () => {
    try {
      const { data } = await apiClient.get(`/api/forum/posts/${postId}`);
      const list: Reply[] = Array.isArray(data?.data?.replies) ? data.data.replies : [];
      setReplies(list);
      countRef.current(list.length);
    } catch (e: any) {
      setError(e?.response?.data?.error || copy.actionFailed);
      setReplies([]);
    }
  }, [postId, copy.actionFailed]);

  useEffect(() => { void load(); }, [load]);

  const send = async () => {
    if (!text.trim()) return;
    setSending(true); setError('');
    try {
      await apiClient.post(`/api/forum/posts/${postId}/reply`, { body: text.trim() });
      setText('');
      await load();
    } catch (e: any) {
      setError(e?.response?.data?.error || copy.actionFailed);
    } finally { setSending(false); }
  };

  const remove = async (id: string) => {
    setError('');
    try { await apiClient.delete(`/api/forum/replies/${id}`); await load(); } catch { setError(copy.actionFailed); }
  };

  return (
    <View style={[styles.thread, { backgroundColor: c.bg, borderColor: c.border }]}>
      {replies === null ? <Text style={{ color: c.muted, fontSize: FontSize.xs }}>…</Text> : replies.length === 0 ? (
        <Text style={{ color: c.muted, fontSize: FontSize.xs, fontWeight: FontWeight.semibold }}>{copy.noReplies}</Text>
      ) : replies.map((r) => (
        <View key={r.id} style={[styles.reply, { backgroundColor: c.surface, borderColor: c.border }]}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
            <Text style={{ color: c.text, fontSize: 11, fontWeight: FontWeight.extrabold, flexShrink: 1 }}>
              {r.is_mine ? copy.you : (r.author_name || 'NexStep Student')}<Text style={{ color: c.muted, fontWeight: FontWeight.semibold }}>  ·  {shortDate(r.created_at)}</Text>
            </Text>
            {r.is_mine && <ConfirmDelete copy={copy} question={copy.confirmReply} onConfirm={() => remove(r.id)} />}
          </View>
          <Text style={{ color: c.muted, fontSize: FontSize.sm, lineHeight: 20, marginTop: 4 }}>{r.body}</Text>
        </View>
      ))}
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
        <TextInput value={text} onChangeText={setText} placeholder={copy.replyPlaceholder} placeholderTextColor={c.muted} maxLength={3000}
          style={[styles.input, { flex: 1, paddingVertical: 9, borderColor: c.border, backgroundColor: c.surface, color: c.text }]} />
        <TouchableOpacity onPress={send} disabled={sending || !text.trim()} accessibilityLabel={copy.sendReply}
          style={[styles.btn, { backgroundColor: '#179068', paddingHorizontal: 12 }, (sending || !text.trim()) && { opacity: 0.5 }]}>
          <Send size={14} color="#fff" /><Text style={{ color: '#fff', fontSize: FontSize.xs, fontWeight: FontWeight.extrabold }}>{copy.sendReply}</Text>
        </TouchableOpacity>
      </View>
      {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
    </View>
  );
}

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
  const [openThread, setOpenThread] = useState<string | null>(null);
  const [actionError, setActionError] = useState('');

  const loadPosts = useCallback(async (tag: string) => {
    try {
      const { data } = await apiClient.get('/api/forum/posts', { params: { limit: '30', ...(tag && tag !== 'All' ? { category: tag } : {}) } });
      if (Array.isArray(data?.data)) {
        setPosts(data.data.map((p: any) => ({
          id: p.id, author: p.author_name || 'NexStep Student', avatar: (p.author_name || 'N')[0], timeAgo: shortDate(p.created_at),
          category: p.category, title: p.title, content: p.body, likes: p.vote_count || 0, commentsCount: p.reply_count || 0, solved: p.is_solved || false,
          likedByMe: Boolean(p.liked_by_me), isMine: Boolean(p.is_mine),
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

  /** One like per student: tapping again removes the like. The count always comes from the server. */
  const handleLike = async (post: Post) => {
    setActionError('');
    const liked = !post.likedByMe;
    setPosts((cur) => cur.map((p) => (p.id === post.id ? { ...p, likedByMe: liked, likes: Math.max(0, p.likes + (liked ? 1 : -1)) } : p)));
    try {
      const { data } = liked
        ? await apiClient.post(`/api/forum/posts/${post.id}/vote`, { value: 1 })
        : await apiClient.delete(`/api/forum/posts/${post.id}/vote`);
      setPosts((cur) => cur.map((p) => (p.id === post.id ? { ...p, likedByMe: Boolean(data?.likedByMe), likes: Number(data?.voteCount) || 0 } : p)));
    } catch {
      setActionError(copy.actionFailed);
      void loadPosts(selectedTag);
    }
  };

  const handleDeletePost = async (id: string) => {
    setActionError('');
    try {
      await apiClient.delete(`/api/forum/posts/${id}`);
      if (openThread === id) setOpenThread(null);
      setPosts((cur) => cur.filter((p) => p.id !== id));
    } catch { setActionError(copy.actionFailed); }
  };

  const setReplyCount = useCallback((id: string, n: number) => {
    setPosts((cur) => cur.map((p) => (p.id === id && p.commentsCount !== n ? { ...p, commentsCount: n } : p)));
  }, []);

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
                  style={[styles.chip, { backgroundColor: active ? '#179068' : c.surface2 }]}>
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
        {!!actionError && <Text accessibilityRole="alert" style={styles.error}>{actionError}</Text>}
        {visiblePosts.map((post) => (
          <View key={post.id} style={[styles.post, { backgroundColor: c.surface, borderColor: c.border }]}>
            <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                <View style={styles.avatar}><Text style={{ color: '#020617', fontWeight: FontWeight.extrabold }}>{post.avatar}</Text></View>
                <View style={{ flex: 1 }}>
                  <Text numberOfLines={1} style={{ color: c.text, fontSize: FontSize.xs, fontWeight: FontWeight.extrabold }}>{post.isMine ? copy.you : post.author}</Text>
                  <Text style={{ color: c.muted, fontSize: 11, fontWeight: FontWeight.semibold }}>{post.timeAgo}  •  {categoryLabel(post.category, lang)}</Text>
                </View>
              </View>
              {post.solved && (
                <View style={styles.solved}><CheckCircle2 size={14} color="#0e4f3c" /><Text style={{ color: '#0e4f3c', fontSize: 11, fontWeight: FontWeight.extrabold }}>{copy.solved}</Text></View>
              )}
            </View>
            <Text style={{ color: c.text, fontSize: FontSize.base, fontWeight: FontWeight.extrabold, marginTop: Spacing.md }}>{post.title}</Text>
            <Text style={{ color: c.muted, fontSize: FontSize.sm, lineHeight: 22, marginTop: 4 }}>{post.content}</Text>
            <View style={[styles.postFoot, { borderTopColor: c.border }]}>
              <TouchableOpacity onPress={() => { void handleLike(post); }} style={styles.row} accessibilityState={{ selected: post.likedByMe }} accessibilityLabel={`${post.likes} ${copy.helpfulLabel}`}>
                <Heart size={16} color={post.likedByMe ? '#e11d48' : c.muted} fill={post.likedByMe ? '#e11d48' : 'none'} />
                <Text style={{ color: post.likedByMe ? '#e11d48' : c.muted, fontSize: FontSize.xs, fontWeight: FontWeight.extrabold }}>{post.likes} {copy.helpfulLabel}</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => setOpenThread(openThread === post.id ? null : post.id)} style={styles.row} accessibilityState={{ expanded: openThread === post.id }}>
                <MessageCircle size={16} color={c.muted} />
                <Text style={{ color: c.muted, fontSize: FontSize.xs, fontWeight: FontWeight.extrabold }}>{post.commentsCount} {copy.replies} · {openThread === post.id ? copy.hideReplies : copy.reply}</Text>
              </TouchableOpacity>
            </View>
            {post.isMine && (
              <View style={{ marginTop: 10, alignItems: 'flex-end' }}>
                <ConfirmDelete copy={copy} question={copy.confirmDelete} onConfirm={() => handleDeletePost(post.id)} />
              </View>
            )}
            {openThread === post.id && <PostThread postId={post.id} copy={copy} onCountChange={(n) => setReplyCount(post.id, n)} />}
          </View>
        ))}
        {!visiblePosts.length && (
          <View style={[styles.empty, { borderColor: c.border, backgroundColor: c.surface }]}>
            <Sparkles size={24} color="#179068" />
            <Text style={{ color: c.text, fontWeight: FontWeight.bold, marginTop: 8 }}>{copy.noResults}</Text>
            <TouchableOpacity onPress={() => { setSelectedTag('All'); setQuery(''); }} style={{ marginTop: 12 }}>
              <Text style={{ color: '#0f7a58', fontSize: FontSize.xs, fontWeight: FontWeight.extrabold }}>{copy.clear}</Text>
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
                <Text style={{ color: '#0f7a58', fontSize: 11, fontWeight: FontWeight.extrabold, letterSpacing: 1.4 }}>{copy.modalEyebrow.toUpperCase()}</Text>
                <Text style={{ color: c.text, fontFamily: Fonts.display, fontSize: FontSize['2xl'], fontWeight: FontWeight.extrabold, marginTop: 2 }}>{copy.modalTitle}</Text>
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
                style={[styles.btn, { backgroundColor: '#179068' }, (submitting || !newTitle.trim() || !newContent.trim()) && { opacity: 0.6 }]}>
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
  askBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: '#4cc497', borderRadius: Radius.xl, paddingVertical: 12 },
  heroStat: { borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.1)', paddingTop: Spacing.md },
  toolbar: { borderWidth: 1, borderRadius: 28, padding: Spacing.md, gap: Spacing.sm },
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: Radius.xl, paddingHorizontal: 14 },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: Radius.xl },
  post: { borderWidth: 1, borderRadius: Radius['2xl'], padding: Spacing.lg },
  avatar: { width: 40, height: 40, borderRadius: 16, backgroundColor: '#6ee7b7', alignItems: 'center', justifyContent: 'center' },
  solved: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#d1fae5', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  postFoot: { flexDirection: 'row', flexWrap: 'wrap', gap: 20, marginTop: Spacing.md, paddingTop: 12, borderTopWidth: 1 },
  thread: { marginTop: Spacing.md, padding: Spacing.sm, borderRadius: Radius.xl, borderWidth: 1, gap: 8 },
  reply: { borderWidth: 1, borderRadius: Radius.lg, padding: 10 },
  smallBtn: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: Radius.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  empty: { borderWidth: 1, borderStyle: 'dashed', borderRadius: Radius['2xl'], paddingVertical: 48, alignItems: 'center' },
  backdrop: { flex: 1, backgroundColor: 'rgba(2,6,23,0.7)', justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: Radius['2xl'], borderTopRightRadius: Radius['2xl'], padding: Spacing.xl, gap: Spacing.md },
  label: { fontSize: FontSize.xs, fontWeight: FontWeight.extrabold },
  input: { borderWidth: 1, borderRadius: Radius.xl, paddingHorizontal: 14, paddingVertical: 12, fontSize: FontSize.sm },
  error: { backgroundColor: '#fbf0ec', color: '#7f3829', fontSize: FontSize.xs, fontWeight: FontWeight.semibold, padding: 10, borderRadius: Radius.lg, overflow: 'hidden' },
  btn: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 10, borderRadius: Radius.xl },
});
