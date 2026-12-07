/**
 * AI Career Counselor — the mobile version of the website's tabs/ChatbotTab.jsx:
 * hero bar (Voice, EN/اردو, clear), suggested prompts, offline / rate-limit banner, the starter card,
 * the saved conversation from /api/conversations, POST /api/chat, and the voice mode.
 * No canned answers: when the AI can't be reached the real server error (or an "unreachable" note) is shown.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, KeyboardAvoidingView, Platform } from 'react-native';
import type { ScrollViewInstance } from 'react-native';
import { Bot, Send, Sparkles, User, RefreshCw, Mic, WifiOff, AlertTriangle, MessageCircleQuestion } from 'lucide-react-native';
import { useTheme } from '../../context/ThemeContext';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import { FontSize, FontWeight, Radius, Spacing } from '../../utils/theme';
import { fetchProfile } from '../../api/careers';
import { fetchAiAllowance, fetchAiStatus, fetchConversationMessages, fetchConversations, sendChat } from '../../api/features';
import { chatPromptsForLevel } from '../../config/classSuggestions';
import { ChatText } from '../../components/ChatText';
import { VoiceAssistant } from '../../components/VoiceAssistant';

type Msg = { id: number; sender: 'ai' | 'user'; text: string; timestamp: string; isOffline?: boolean; isRateLimited?: boolean };
const now = () => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
const GREEN = '#10b981';

function offlineFallback(lang: string) {
  return lang === 'ur'
    ? 'AI فی الحال دستیاب نہیں ہے۔ براہ کرم انٹرنیٹ کنکشن چیک کریں یا چند لمحوں میں دوبارہ کوشش کریں۔'
    : 'The AI is currently unreachable. Please check your internet connection or try again in a few moments.';
}

export function ChatbotScreen() {
  const { colors: c } = useTheme();
  const { language: lang, setLanguage } = useLanguage();
  const { user } = useAuth();
  const [profile, setProfile] = useState<any>(null);
  const [showVoiceAssistant, setShowVoiceAssistant] = useState(false);
  const [conversationId, setConversationId] = useState<string | undefined>();
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [isOffline, setIsOffline] = useState(false);
  const [isRateLimited, setIsRateLimited] = useState(false);
  // Today's AI allowance, as on the website.
  const [aiLeft, setAiLeft] = useState<{ remaining: number; limit: number } | null>(null);
  const scrollRef = useRef<ScrollViewInstance>(null);

  const displayName = profile?.name?.trim() || user?.name?.trim() || `${user?.firstName || ''} ${user?.lastName || ''}`.trim() || 'Student';
  const makeWelcome = useCallback((): Msg => ({
    id: 1, sender: 'ai', timestamp: now(),
    text: lang === 'ur'
      ? `السلام علیکم ${displayName}! میں آپ کا NexStep AI کیریئر کونسلر ہوں۔ MDCAT کٹ آف، یونیورسٹی فیس، TEVTA کورسز، اسکالرشپس یا کسی بھی کیریئر کے بارے میں پوچھیں۔`
      : `Assalam-o-Alaikum ${displayName}! I'm your NexStep AI Counselor powered by Gemini. Ask me anything — MDCAT cutoffs, university admissions, scholarship eligibility, career paths, TEVTA trades, or job market advice for Pakistan.`,
  }), [displayName, lang]);
  const [messages, setMessages] = useState<Msg[]>(() => [makeWelcome()]);
  useEffect(() => { setMessages((prev) => (prev.length ? prev.map((m) => (m.id === 1 ? makeWelcome() : m)) : [makeWelcome()])); }, [makeWelcome]);

  useEffect(() => {
    fetchProfile().then(setProfile).catch(() => {});
    fetchAiAllowance().then((a) => { if (a) setAiLeft(a); }).catch(() => {});
    // Is Gemini actually connected?
    fetchAiStatus().then((j) => { if (j?.data) setIsOffline(['offline', 'no-key'].includes(j.data.state)); }).catch(() => {});
    // Load the latest saved conversation.
    fetchConversations().then(async (convs) => {
      if (!convs[0]?.id) return;
      setConversationId(convs[0].id);
      const rows = await fetchConversationMessages(convs[0].id);
      if (!rows.length) return;
      setMessages((prev) => [prev[0], ...rows.map((m: any, i: number) => ({
        id: i + 10, sender: (m.role === 'user' ? 'user' : 'ai') as Msg['sender'], text: m.content,
        timestamp: (m.createdAt || m.created_at) ? new Date(m.createdAt || m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '',
      }))]);
    }).catch(() => {});
  }, []);

  const suggestedPrompts = chatPromptsForLevel(profile?.education?.level, lang);
  const addMsg = (msg: Omit<Msg, 'id'>) => setMessages((prev) => [...prev, { id: Date.now() + Math.random(), ...msg }]);

  const handleSend = async (textToSend?: string) => {
    const query = (textToSend ?? input).trim();
    if (!query || loading) return;
    addMsg({ sender: 'user', text: query, timestamp: now() });
    if (!textToSend) setInput('');
    setLoading(true);
    setIsOffline(false);
    setIsRateLimited(false);
    const history = messages.filter((m) => m.id !== 1).slice(-8).map((m) => ({ role: m.sender === 'user' ? 'user' : 'assistant', content: m.text }));
    try {
      const data = await sendChat({ message: query, conversationId, language: lang, profile, history });
      if (data?.aiLeft) setAiLeft(data.aiLeft);
      if (data?.reply) {
        if (data.conversationId) setConversationId(data.conversationId);
        // 'nexstep-counselor-engine' = saved offline answers (Gemini was not reachable)
        const fromOffline = data.source === 'nexstep-counselor-engine';
        setIsOffline(fromOffline);
        addMsg({ sender: 'ai', text: String(data.reply).trim(), timestamp: now(), isOffline: fromOffline });
      } else {
        addMsg({ sender: 'ai', text: offlineFallback(lang), timestamp: now(), isOffline: true });
        setIsOffline(true);
      }
    } catch (err: any) {
      const res = err?.response;
      if (!res) {
        // True network error — server unreachable
        setIsOffline(true);
        addMsg({ sender: 'ai', isOffline: true, text: offlineFallback(lang), timestamp: now() });
      } else {
        const serverError = typeof res.data?.error === 'string' ? res.data.error.trim() : '';
        const code = res.data?.code;
        const offline = code === 'AI_UNAVAILABLE' || code === 'AI_TEMPORARILY_UNAVAILABLE' || res.status >= 500;
        const rateLimited = code === 'RATE_LIMITED' || res.status === 429;
        if (code === 'AI_DAILY_LIMIT' && res.data?.usage) setAiLeft({ remaining: 0, limit: Number(res.data.usage.limit) });
        if (rateLimited) setIsRateLimited(true);
        if (offline) setIsOffline(true);
        addMsg({
          sender: 'ai', timestamp: now(), isOffline: offline, isRateLimited: rateLimited,
          text: serverError || (res.status === 400 ? (lang === 'ur' ? 'براہ کرم اپنا سوال درج کریں۔' : 'Please enter a question.') : offlineFallback(lang)),
        });
      }
    } finally {
      setLoading(false);
    }
  };

  const clearChat = () => {
    setMessages([makeWelcome()]);
    setConversationId(undefined);
    setIsOffline(false);
    setIsRateLimited(false);
  };

  const onlyWelcome = messages.length === 1;

  if (showVoiceAssistant) {
    return (
      <ScrollView style={{ flex: 1, backgroundColor: c.bg }} contentContainerStyle={{ padding: Spacing.md, gap: Spacing.sm, paddingBottom: 40 }}>
        <View style={[styles.voiceBar, { backgroundColor: c.surface, borderColor: c.border }]}>
          <Mic size={16} color={GREEN} />
          <Text numberOfLines={1} style={{ flex: 1, color: c.text, fontSize: FontSize.xs, fontWeight: FontWeight.bold }}>NexStep AI Voice Assistant Active</Text>
          <TouchableOpacity onPress={() => setShowVoiceAssistant(false)} accessibilityLabel="Switch back to text chat" style={[styles.smallBtn, { borderColor: c.border }]}>
            <Text style={{ color: c.text, fontSize: FontSize.xs, fontWeight: FontWeight.bold }}>Switch to Text Chat</Text>
          </TouchableOpacity>
        </View>
        <VoiceAssistant profile={profile ?? {}} name={displayName} lang={lang === 'ur' ? 'ur' : 'en'} onClose={() => setShowVoiceAssistant(false)} />
      </ScrollView>
    );
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={{ padding: Spacing.md, gap: Spacing.sm }}>
        {/* Hero bar */}
        <View style={[styles.hero, { backgroundColor: c.surface, borderColor: c.border }]}>
          <View style={styles.botIcon}><Bot size={22} color="#020617" strokeWidth={2.25} /></View>
          <View style={{ flex: 1, gap: 2 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <Text style={{ color: c.text, fontWeight: FontWeight.extrabold, fontSize: FontSize.base }}>{lang === 'ur' ? 'اے آئی کیریئر مشیر' : 'AI Career Counselor'}</Text>
              <View style={styles.aiBadge}><Sparkles size={11} color="#7c3aed" /><Text style={{ color: '#7c3aed', fontSize: 11, fontWeight: FontWeight.bold }}>Gemini Powered</Text></View>
              {(isOffline || isRateLimited) && (
                <View style={[styles.aiBadge, { backgroundColor: isRateLimited ? '#fef3c7' : '#fee2e2' }]}>
                  {!isRateLimited && <WifiOff size={11} color="#b91c1c" />}
                  <Text style={{ color: isRateLimited ? '#92400e' : '#b91c1c', fontSize: 11, fontWeight: FontWeight.bold }}>{isRateLimited ? 'Rate limited' : 'Offline'}</Text>
                </View>
              )}
            </View>
            <Text style={{ color: c.muted, fontSize: 11 }}>{lang === 'ur' ? 'اپنے کیریئر کے بارے میں فوری رہنمائی حاصل کریں' : 'Get immediate guidance for your academic and career journey.'}</Text>
            {aiLeft && (
              <Text style={{ color: aiLeft.remaining === 0 ? '#d97706' : c.muted, fontSize: 11, fontWeight: FontWeight.medium }}>
                {lang === 'ur' ? `آج کی AI درخواستیں باقی: ${aiLeft.remaining} / ${aiLeft.limit}` : `AI requests left today: ${aiLeft.remaining} of ${aiLeft.limit}`}
              </Text>
            )}
            <Text style={{ color: c.muted, fontSize: 11 }}>{lang === 'ur' ? 'جواب منتخب زبان میں آتا ہے، اور یہ گفتگو یاد رکھی جاتی ہے۔' : 'Replies follow Urdu or English, and this chat remembers the conversation.'}</Text>
          </View>
          <View style={{ gap: 6, alignItems: 'flex-end' }}>
            <TouchableOpacity onPress={() => setShowVoiceAssistant(true)} accessibilityLabel="Open voice assistant mode" style={[styles.smallBtn, { backgroundColor: '#059669', borderColor: '#059669' }]}>
              <Mic size={15} color="#fff" /><Text style={{ color: '#fff', fontSize: FontSize.xs, fontWeight: FontWeight.bold }}>Voice</Text>
            </TouchableOpacity>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              <TouchableOpacity onPress={() => setLanguage(lang === 'ur' ? 'en' : 'ur')} accessibilityLabel="Switch language" style={[styles.smallBtn, { borderColor: c.border }]}>
                <Text style={{ color: c.text, fontSize: FontSize.xs, fontWeight: FontWeight.bold }}>{lang === 'ur' ? 'EN' : 'اردو'}</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={clearChat} accessibilityLabel="Clear chat history and start new conversation" style={{ padding: 6 }}>
                <RefreshCw size={16} color={c.muted} />
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* Suggested prompts */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }} accessibilityLabel="Suggested conversation starter prompts">
          {suggestedPrompts.map((p) => (
            <TouchableOpacity key={p} onPress={() => handleSend(p)} disabled={loading} accessibilityLabel={`Ask: ${p}`}
              style={[styles.promptChip, { borderColor: c.border, backgroundColor: c.surface2 }, loading && { opacity: 0.5 }]}>
              <Text style={{ color: c.text, fontSize: FontSize.xs, fontWeight: FontWeight.semibold }}>{p}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {isOffline && (
          <View style={styles.offline} accessibilityRole="alert">
            <AlertTriangle size={20} color="#b45309" />
            <View style={{ flex: 1 }}>
              <Text style={{ color: '#78350f', fontWeight: FontWeight.bold, fontSize: FontSize.sm }}>NexStep AI Counselor temporarily unavailable</Text>
              <Text style={{ color: '#334155', fontSize: FontSize.xs, marginTop: 2 }}>Gemini services are experiencing high demand or a temporary outage. Your questions are saved — please retry shortly.</Text>
            </View>
            <TouchableOpacity onPress={clearChat} accessibilityLabel="Retry and start a fresh conversation" style={[styles.smallBtn, { borderColor: '#fcd34d' }]}>
              <RefreshCw size={13} color="#78350f" /><Text style={{ color: '#78350f', fontSize: FontSize.xs, fontWeight: FontWeight.bold }}>Retry</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      {/* Messages */}
      <ScrollView ref={scrollRef} style={[styles.log, { backgroundColor: c.surface, borderColor: c.border }]} contentContainerStyle={{ padding: Spacing.md, gap: Spacing.md }}
        onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })} accessibilityLabel="AI counselor conversation messages">
        {onlyWelcome && !loading && (
          <View style={styles.cta}>
            <View style={styles.ctaIcon}><Sparkles size={40} color="#fff" strokeWidth={2} /></View>
            <Text style={{ color: c.text, fontSize: FontSize.xl, fontWeight: FontWeight.extrabold, textAlign: 'center' }}>Start Your NexStep AI Conversation</Text>
            <Text style={{ color: c.muted, fontSize: FontSize.sm, textAlign: 'center', lineHeight: 20 }}>
              Ask anything about MDCAT / ECAT merit, university shortlisting, scholarship eligibility, TEVTA trades, FSc stream choice, or job market outlook in Pakistan.
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6 }}>
              {suggestedPrompts.slice(0, 4).map((p) => (
                <TouchableOpacity key={`cta-${p}`} onPress={() => handleSend(p)} disabled={loading} style={[styles.aiBadge, { paddingVertical: 5 }]}>
                  <MessageCircleQuestion size={12} color="#7c3aed" /><Text style={{ color: '#7c3aed', fontSize: FontSize.xs, fontWeight: FontWeight.bold }}>{p}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}

        {messages.map((msg) => {
          const isAi = msg.sender === 'ai';
          const warn = msg.isOffline || msg.isRateLimited;
          return (
            <View key={msg.id} style={{ flexDirection: 'row', gap: 8, justifyContent: isAi ? 'flex-start' : 'flex-end', alignItems: 'flex-start' }}>
              {isAi && <View style={[styles.avatar, { backgroundColor: warn ? '#fbbf24' : GREEN }]}>{msg.isOffline ? <WifiOff size={15} color="#fff" /> : <Bot size={15} color="#020617" strokeWidth={2.25} />}</View>}
              <View style={[styles.bubble, isAi
                ? (warn ? { backgroundColor: '#fffbeb', borderColor: '#fde68a', borderWidth: 1, borderTopLeftRadius: 6 } : { backgroundColor: c.bg, borderColor: c.border, borderWidth: 1, borderTopLeftRadius: 6 })
                : { backgroundColor: GREEN, borderTopRightRadius: 6 }]}>
                {isAi ? <ChatText text={msg.text} style={{ color: warn ? '#0f172a' : c.text, fontSize: FontSize.sm, lineHeight: 20 }} />
                  : <Text style={{ color: '#fff', fontSize: FontSize.sm, fontWeight: FontWeight.medium }}>{msg.text}</Text>}
                <Text style={{ alignSelf: 'flex-end', marginTop: 6, fontSize: 11, fontWeight: FontWeight.semibold, color: isAi ? '#94a3b8' : 'rgba(236,253,245,0.8)' }}>
                  {msg.timestamp}{msg.isOffline ? ' · offline' : ''}{msg.isRateLimited ? ' · rate-limited' : ''}
                </Text>
              </View>
              {!isAi && <View style={[styles.avatar, { backgroundColor: '#0f172a' }]}><User size={15} color="#fff" strokeWidth={2.25} /></View>}
            </View>
          );
        })}

        {loading && (
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start' }} accessibilityLabel={lang === 'ur' ? 'جواب تیار کیا جا رہا ہے' : 'Preparing your answer'}>
            <View style={[styles.avatar, { backgroundColor: 'rgba(16,185,129,0.8)' }]}><Sparkles size={15} color="#020617" /></View>
            <View style={{ gap: 8, paddingTop: 6 }}>
              {[180, 230, 130].map((w) => <View key={w} style={{ width: w, height: 12, borderRadius: 8, backgroundColor: c.surface2 }} />)}
            </View>
          </View>
        )}
      </ScrollView>

      {/* Input */}
      <View style={[styles.inputBar, { backgroundColor: c.surface, borderColor: c.border }]}>
        <TextInput value={input} onChangeText={setInput} multiline onSubmitEditing={() => handleSend()}
          placeholder={lang === 'ur' ? 'اپنا سوال لکھیں...' : 'Ask about careers, universities, jobs, or scholarships...'} placeholderTextColor={c.muted}
          accessibilityLabel="Type your question for the AI counselor" style={{ flex: 1, color: c.text, fontSize: FontSize.sm, maxHeight: 96, paddingHorizontal: 8, paddingVertical: 8 }} />
        <TouchableOpacity onPress={() => setShowVoiceAssistant(true)} accessibilityLabel="Switch to voice assistant" style={[styles.square, { backgroundColor: c.surface2, borderColor: c.border, borderWidth: 1 }]}>
          <Mic size={16} color={c.muted} />
        </TouchableOpacity>
        <TouchableOpacity onPress={() => handleSend()} disabled={loading || !input.trim()} accessibilityLabel={loading ? 'AI is answering, please wait' : 'Send message to AI counselor'}
          style={[styles.square, { backgroundColor: GREEN }, (loading || !input.trim()) && { opacity: 0.4 }]}>
          <Send size={16} color="#020617" strokeWidth={2.25} />
        </TouchableOpacity>
      </View>
      <Text style={{ color: c.muted, fontSize: 11, paddingHorizontal: Spacing.lg, paddingBottom: Spacing.md }} accessibilityRole="text">
        {lang === 'ur' ? 'نیکسٹ سٹیپ اے آئی صرف مشورہ دیتا ہے، ضمانت نہیں۔ یہ داخلہ افسر یا لائسنس یافتہ کونسلر نہیں — فیصلے سے پہلے میرٹ، فیس اور تاریخیں یونیورسٹی سے تصدیق کریں۔' : 'NexStep AI gives suggestions, not guarantees. It is not an admissions officer or a licensed counsellor — confirm merit, fees and deadlines with the university before you decide.'}
      </Text>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  hero: { flexDirection: 'row', gap: Spacing.sm, alignItems: 'center', padding: Spacing.md, borderRadius: Radius['2xl'], borderWidth: 1 },
  botIcon: { width: 44, height: 44, borderRadius: Radius.lg, backgroundColor: GREEN, alignItems: 'center', justifyContent: 'center' },
  aiBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, backgroundColor: '#f3e8ff' },
  smallBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 6, borderRadius: Radius.lg, borderWidth: 1 },
  promptChip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, borderWidth: 1 },
  offline: { flexDirection: 'row', gap: Spacing.sm, alignItems: 'center', padding: Spacing.md, borderRadius: Radius.xl, backgroundColor: '#fffbeb', borderWidth: 1, borderColor: '#fde68a' },
  log: { flex: 1, marginHorizontal: Spacing.md, borderRadius: Radius['2xl'], borderWidth: 1 },
  cta: { borderWidth: 2, borderStyle: 'dashed', borderColor: 'rgba(52,211,153,0.6)', backgroundColor: 'rgba(16,185,129,0.05)', borderRadius: 24, padding: Spacing.xl, alignItems: 'center', gap: Spacing.md },
  ctaIcon: { width: 80, height: 80, borderRadius: 24, backgroundColor: GREEN, alignItems: 'center', justifyContent: 'center' },
  avatar: { width: 32, height: 32, borderRadius: Radius.lg, alignItems: 'center', justifyContent: 'center' },
  bubble: { maxWidth: '82%', paddingHorizontal: 14, paddingVertical: 10, borderRadius: 18 },
  voiceBar: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: Spacing.md, borderRadius: Radius.xl, borderWidth: 1 },
  inputBar: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, margin: Spacing.md, marginBottom: 6, padding: 8, borderRadius: Radius['2xl'], borderWidth: 1 },
  square: { width: 40, height: 40, borderRadius: Radius.lg, alignItems: 'center', justifyContent: 'center' },
});
