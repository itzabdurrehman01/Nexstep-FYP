/**
 * NexStep AI Voice Assistant — the mobile version of the website's voice/AiVoiceAssistant.jsx.
 * Same layout and copy: header with EN / اردو and mute, the mic orb with an equalizer, status badge,
 * sample questions, hands-free switch and the voice transcript history.
 * Expo Go has no speech-to-text of its own, so the mic opens the keyboard for its voice typing:
 * the spoken words are written into the box and sent. No audio is recorded, saved or played back.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Switch, ScrollView, TextInput } from 'react-native';
import type { TextInputInstance } from 'react-native';
import * as Speech from 'expo-speech';
import { Mic, Volume2, VolumeX, Sparkles, Bot, User, RefreshCw, AlertCircle, Send } from 'lucide-react-native';
import { FontWeight, Radius, Spacing } from '../utils/theme';
import { ChatText } from './ChatText';
import { sendChat } from '../api/features';

type VLang = 'en-US' | 'ur-PK';
type Msg = { id: number; sender: 'ai' | 'user'; text: string; timestamp: string };

const NO_URDU_VOICE_MESSAGE = 'This device has no Urdu voice, so replies are shown as text. Microsoft Edge includes Urdu voices.';
const now = () => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

export function VoiceAssistant({ profile, name, lang = 'en', onClose }: { profile?: any; name?: string; lang?: 'en' | 'ur'; onClose?: () => void }) {
  const [voiceLang, setVoiceLang] = useState<VLang>(lang === 'ur' ? 'ur-PK' : 'en-US');
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [autoListen, setAutoListen] = useState(true);
  const [speechMuted, setSpeechMuted] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState('');
  const [spoken, setSpoken] = useState('');
  const inputRef = useRef<TextInputInstance>(null);
  const [wave, setWave] = useState(0);
  const conversationIdRef = useRef<string | null>(null);
  const mutedRef = useRef(speechMuted);
  useEffect(() => { mutedRef.current = speechMuted; }, [speechMuted]);

  const displayName = profile?.name?.trim() || name || (voiceLang === 'ur-PK' ? 'طالب علم' : 'Student');
  const makeWelcome = useCallback((): Msg => ({
    id: 1, sender: 'ai', timestamp: now(),
    text: voiceLang === 'ur-PK'
      ? `السلام علیکم ${displayName}! میں آپ کا نکسٹ سٹیپ AI وائس اسسٹنٹ ہوں۔ بولیں، میں سن رہا ہوں۔`
      : `Assalam-o-Alaikum ${displayName}! I am your NexStep AI Voice Assistant. Speak now, I am listening!`,
  }), [displayName, voiceLang]);
  const [conversation, setConversation] = useState<Msg[]>(() => [makeWelcome()]);
  useEffect(() => { setConversation((prev) => prev.map((m) => (m.id === 1 ? makeWelcome() : m))); }, [makeWelcome]);

  // Equalizer movement while listening / speaking / thinking.
  const active = isListening || isSpeaking || isProcessing;
  useEffect(() => {
    if (!active) return undefined;
    const t = setInterval(() => setWave((w) => w + 1), 120);
    return () => clearInterval(t);
  }, [active]);

  useEffect(() => () => { Speech.stop(); }, []);

  const samplePrompts = voiceLang === 'ur-PK' ? [
    'میٹرک کے بعد کون سا گروپ بہتر ہے؟',
    'MDCAT کی تیاری کے لیے کیا مشورہ ہے؟',
    'احساس سکالرشپ کا فارم کیسے بھریں؟',
    'پاکستان میں AI انجینئرنگ کا کیا سکوپ ہے؟',
  ] : [
    'What are the best IT career options after FSc?',
    'How to prepare for NUST entry test (NET)?',
    'Tell me about Ehsaas Undergraduate Scholarship.',
    'Which university is best for Software Engineering?',
  ];

  const stopSpeaking = () => { Speech.stop(); setIsSpeaking(false); };

  const speakText = async (textToSpeak: string, langOverride?: VLang) => {
    Speech.stop();
    const l = langOverride || voiceLang;
    if (l.startsWith('ur')) {
      const voices = await Speech.getAvailableVoicesAsync().catch(() => []);
      if (!voices.some((v) => String(v.language).toLowerCase().startsWith('ur'))) { setVoiceNotice(NO_URDU_VOICE_MESSAGE); return; }
    }
    Speech.speak(textToSpeak.replace(/[*#_~`]/g, ''), {
      language: l, rate: l.startsWith('ur') ? 0.95 : 1.0, pitch: 1.0,
      onStart: () => setIsSpeaking(true),
      onDone: () => setIsSpeaking(false),
      onStopped: () => setIsSpeaking(false),
      onError: () => setIsSpeaking(false),
    });
  };

  const handleUserVoiceInput = async (textQuery: string) => {
    if (!textQuery || isProcessing) return;
    setConversation((prev) => [...prev, { id: Date.now(), sender: 'user', text: textQuery, timestamp: now() }]);
    setIsProcessing(true);
    try {
      const data = await sendChat({
        message: textQuery, language: voiceLang.startsWith('ur') ? 'ur' : 'en', profile,
        ...(conversationIdRef.current ? { conversationId: conversationIdRef.current } : {}),
      });
      if (data?.conversationId) conversationIdRef.current = data.conversationId;
      const aiReply = data?.reply || 'I am here to guide your career path. Please ask your question!';
      setConversation((prev) => [...prev, { id: Date.now() + 1, sender: 'ai', text: aiReply, timestamp: now() }]);
      if (!mutedRef.current) speakText(aiReply);
    } catch (err: any) {
      if (err?.response?.status === 404) conversationIdRef.current = null;
      const errorReply = voiceLang.startsWith('ur')
        ? 'معذرت، انٹرنیٹ کنکشن کا مسئلہ ہے۔ براہ کرم دوبارہ کوشش کریں۔'
        : "I'm having trouble connecting to NexStep AI. Please try again.";
      setConversation((prev) => [...prev, { id: Date.now() + 1, sender: 'ai', text: errorReply, timestamp: now() }]);
      if (!mutedRef.current) speakText(errorReply);
    } finally {
      setIsProcessing(false);
    }
  };

  const stopListening = () => {
    inputRef.current?.blur();
    setIsListening(false);
  };

  /** Opens the answer box with the keyboard up; the student taps the keyboard's mic to speak. */
  const toggleListening = () => {
    if (isSpeaking) stopSpeaking();
    if (isListening) { stopListening(); return; }
    setVoiceNotice('');
    setSpoken('');
    setIsListening(true);
    setTimeout(() => inputRef.current?.focus(), 50);
  };

  const sendSpoken = () => {
    const text = spoken.trim();
    if (text.length < 2) return;
    setSpoken('');
    stopListening();
    void handleUserVoiceInput(text);
  };

  const handleLangSwitch = (newLang: VLang) => {
    stopSpeaking();
    if (isListening) stopListening();
    setVoiceLang(newLang);
    const welcomeText = newLang === 'ur-PK'
      ? 'اردو وائس موڈ آن ہو گیا ہے۔ آپ کیریئر کے بارے میں کوئی بھی سوال پوچھ سکتے ہیں۔'
      : 'Switched to English Voice Assistant mode. How can NexStep AI help your career today?';
    setConversation((prev) => [...prev, { id: Date.now(), sender: 'ai', text: welcomeText, timestamp: now() }]);
    if (!speechMuted) setTimeout(() => speakText(welcomeText, newLang), 200);
  };

  const orbBg = isListening ? '#10b981' : isSpeaking ? '#059669' : isProcessing ? '#f59e0b' : '#1e293b';
  const barColor = isListening ? '#059669' : isSpeaking ? '#10b981' : isProcessing ? '#f59e0b' : '#1e293b';

  return (
    <View style={styles.shell}>
      {/* Header */}
      <View style={styles.header}>
        <View style={{ flexDirection: 'row', gap: Spacing.sm, alignItems: 'center', flex: 1 }}>
          <View style={styles.botIcon}><Bot size={24} color="#fff" /><View style={styles.liveDot} /></View>
          <View style={{ flex: 1 }}>
            <Text style={styles.h2}>NexStep AI Voice Assistant</Text>
            <Text style={styles.chip}>Bilingual Gemini</Text>
            <Text style={{ color: '#94a3b8', fontSize: 12 }}>Conversational Career Counselor in English & اردو</Text>
          </View>
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', alignSelf: 'flex-end' }}>
        <View style={styles.langPills}>
          {(['en-US', 'ur-PK'] as VLang[]).map((l) => (
            <TouchableOpacity key={l} onPress={() => handleLangSwitch(l)} accessibilityState={{ selected: voiceLang === l }}
              style={[styles.langPill, voiceLang === l && { backgroundColor: '#059669' }]}>
              <Text style={{ color: voiceLang === l ? '#fff' : '#94a3b8', fontSize: 12, fontWeight: FontWeight.bold }}>{l === 'en-US' ? 'EN' : 'اردو'}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <TouchableOpacity onPress={() => { if (isSpeaking) stopSpeaking(); setSpeechMuted(!speechMuted); }}
          accessibilityLabel={speechMuted ? 'Unmute AI Voice' : 'Mute AI Voice'}
          style={[styles.iconBtn, speechMuted && { backgroundColor: 'rgba(239,68,68,0.2)', borderColor: 'rgba(239,68,68,0.4)' }]}>
          {speechMuted ? <VolumeX size={16} color="#f87171" /> : <Volume2 size={16} color="#cbd5e1" />}
        </TouchableOpacity>
        {onClose && (
          <TouchableOpacity onPress={onClose} accessibilityLabel="Close voice assistant" style={styles.iconBtn}>
            <Text style={{ color: '#94a3b8', fontSize: 16 }}>×</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Stage */}
      <View style={styles.stage}>
        <TouchableOpacity onPress={toggleListening} accessibilityLabel={isListening ? 'Close voice input' : 'Tap to speak'}
          style={[styles.orb, { backgroundColor: orbBg, borderColor: active ? 'rgba(16,185,129,0.3)' : '#334155' }]}>
          {isListening ? <Mic size={48} color="#020617" /> : isSpeaking ? <Volume2 size={48} color="#fff" /> : isProcessing ? <Sparkles size={48} color="#020617" /> : <Mic size={48} color="#34d399" />}
        </TouchableOpacity>

        <View style={styles.eq}>
          {Array.from({ length: 24 }).map((_, i) => {
            const offset = Math.sin((i / 24) * Math.PI);
            const h = active ? Math.max(8, Math.min(60, Math.abs(Math.sin(wave / 3 + i)) * 50 * offset + 8)) : 6;
            return <View key={i} style={{ width: 6, height: h, borderRadius: 3, backgroundColor: barColor }} />;
          })}
        </View>

        {isListening ? (
          <Text style={[styles.badge, { color: '#34d399', borderColor: 'rgba(16,185,129,0.4)', backgroundColor: 'rgba(16,185,129,0.2)' }]}>
            LISTENING TO YOUR VOICE ({voiceLang === 'ur-PK' ? 'اردو' : 'ENGLISH'})...
          </Text>
        ) : isSpeaking ? (
          <Text style={[styles.badge, { color: '#6ee7b7', borderColor: 'rgba(16,185,129,0.4)', backgroundColor: 'rgba(16,185,129,0.2)' }]}>NEXSTEP AI IS SPEAKING OUT LOUD...</Text>
        ) : isProcessing ? (
          <Text style={[styles.badge, { color: '#fcd34d', borderColor: 'rgba(245,158,11,0.4)', backgroundColor: 'rgba(245,158,11,0.2)' }]}>THINKING & GENERATING COUNSELING RESPONSE...</Text>
        ) : (
          <Text style={{ color: '#94a3b8', fontSize: 12, fontWeight: FontWeight.bold, textAlign: 'center' }}>Tap the central microphone to speak or choose a sample question below.</Text>
        )}

        {!!voiceNotice && (
          <View style={styles.notice} accessibilityRole="text">
            <AlertCircle size={16} color="#fde68a" style={{ marginTop: 2 }} />
            <Text style={{ flex: 1, color: '#fde68a', fontSize: 13 }}>{voiceNotice}</Text>
          </View>
        )}

        {isListening && (
          <View style={{ width: '100%', gap: 8 }}>
            <Text style={{ color: '#6ee7b7', fontSize: 12, fontWeight: FontWeight.bold, textAlign: 'center' }}>
              {voiceLang === 'ur-PK' ? 'کی بورڈ کے مائیک کو دبا کر بولیں — آپ کے الفاظ یہاں لکھے جائیں گے۔' : 'Tap the mic key on your keyboard and speak — your words are written here.'}
            </Text>
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-end' }}>
              <TextInput ref={inputRef} value={spoken} onChangeText={setSpoken} multiline maxLength={1000}
                placeholder={voiceLang === 'ur-PK' ? 'اپنا سوال بولیں یا لکھیں…' : 'Speak or type your question…'} placeholderTextColor="#64748b"
                accessibilityLabel="Your question" onSubmitEditing={sendSpoken}
                style={styles.spokenInput} />
              <TouchableOpacity onPress={sendSpoken} disabled={spoken.trim().length < 2} accessibilityLabel="Send your question"
                style={[styles.sendBtn, spoken.trim().length < 2 && { opacity: 0.5 }]}>
                <Send size={16} color="#fff" />
              </TouchableOpacity>
            </View>
            <Text style={{ color: '#64748b', fontSize: 11, textAlign: 'center' }}>Only the words are kept — your voice is not recorded.</Text>
          </View>
        )}
      </View>

      {/* Sample questions */}
      <View style={{ gap: 8 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <Text style={{ color: '#94a3b8', fontSize: 12, fontWeight: FontWeight.bold, flex: 1 }}>{voiceLang === 'ur-PK' ? 'نمونہ سوالات (کلک کریں):' : 'Sample Voice Questions:'}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Switch value={autoListen} onValueChange={setAutoListen} trackColor={{ true: '#10b981' }} accessibilityLabel="Continuous Hands-Free Mode" />
            <Text style={{ color: '#94a3b8', fontSize: 11 }}>Continuous Hands-Free Mode</Text>
          </View>
        </View>
        {samplePrompts.map((prompt) => (
          <TouchableOpacity key={prompt} disabled={isProcessing || isListening}
            onPress={() => { if (isSpeaking) stopSpeaking(); handleUserVoiceInput(prompt); }}
            style={[styles.prompt, (isProcessing || isListening) && { opacity: 0.5 }]}>
            <Text numberOfLines={1} style={{ flex: 1, color: '#e2e8f0', fontSize: 12, fontWeight: FontWeight.semibold }}>{prompt}</Text>
            <Mic size={14} color="#34d399" />
          </TouchableOpacity>
        ))}
      </View>

      {/* Transcript history */}
      <View style={styles.history}>
        <View style={styles.historyHead}>
          <Text style={{ color: '#64748b', fontSize: 11, fontWeight: FontWeight.extrabold, letterSpacing: 1.2 }}>VOICE TRANSCRIPT HISTORY</Text>
          <TouchableOpacity onPress={() => setConversation([conversation[0]])} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <RefreshCw size={12} color="#94a3b8" /><Text style={{ color: '#94a3b8', fontSize: 11 }}>Clear Log</Text>
          </TouchableOpacity>
        </View>
        <ScrollView nestedScrollEnabled style={{ maxHeight: 260 }} contentContainerStyle={{ gap: 10 }}>
          {conversation.map((msg) => {
            const isAi = msg.sender === 'ai';
            return (
              <View key={msg.id} style={{ flexDirection: 'row', gap: 8, justifyContent: isAi ? 'flex-start' : 'flex-end', alignItems: 'flex-start' }}>
                {isAi && <View style={[styles.avatar, { backgroundColor: '#059669' }]}><Bot size={14} color="#fff" /></View>}
                <View style={[styles.bubble, isAi ? styles.aiBubble : styles.userBubble]}>
                  {isAi ? <ChatText text={msg.text} style={{ color: '#e2e8f0', fontSize: 12, lineHeight: 18 }} /> : <Text style={{ color: '#fff', fontSize: 12, fontWeight: FontWeight.medium }}>{msg.text}</Text>}
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8, paddingTop: 4 }}>
                    <Text style={{ color: isAi ? '#64748b' : '#a7f3d0', fontSize: 11 }}>{msg.timestamp}</Text>
                  </View>
                </View>
                {!isAi && <View style={[styles.avatar, { backgroundColor: '#334155' }]}><User size={14} color="#fff" /></View>}
              </View>
            );
          })}
        </ScrollView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  shell: { backgroundColor: '#0b1220', borderRadius: 24, borderWidth: 1, borderColor: '#1e293b', padding: Spacing.lg, gap: Spacing.md },
  header: { flexDirection: 'row', alignItems: 'center', paddingBottom: Spacing.sm, borderBottomWidth: 1, borderBottomColor: '#1e293b' },
  botIcon: { width: 48, height: 48, borderRadius: 16, backgroundColor: '#059669', alignItems: 'center', justifyContent: 'center' },
  liveDot: { position: 'absolute', top: -3, right: -3, width: 14, height: 14, borderRadius: 7, backgroundColor: '#34d399', borderWidth: 2, borderColor: '#0f172a' },
  h2: { color: '#fff', fontSize: 17, fontWeight: FontWeight.extrabold },
  chip: { alignSelf: 'flex-start', color: '#6ee7b7', fontSize: 11, fontWeight: FontWeight.bold, paddingHorizontal: 8, paddingVertical: 1, borderRadius: 999, borderWidth: 1, borderColor: 'rgba(16,185,129,0.3)', backgroundColor: 'rgba(16,185,129,0.2)', marginVertical: 2, overflow: 'hidden' },
  langPills: { flexDirection: 'row', backgroundColor: '#1e293b', padding: 4, borderRadius: Radius.xl, borderWidth: 1, borderColor: '#334155' },
  langPill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: Radius.lg },
  iconBtn: { padding: 8, borderRadius: Radius.xl, borderWidth: 1, borderColor: '#334155', backgroundColor: '#1e293b', minWidth: 34, alignItems: 'center' },
  stage: { backgroundColor: 'rgba(2,6,23,0.6)', borderRadius: 24, borderWidth: 1, borderColor: 'rgba(30,41,59,0.8)', padding: Spacing.lg, alignItems: 'center', gap: Spacing.md },
  orb: { width: 112, height: 112, borderRadius: 56, alignItems: 'center', justifyContent: 'center', borderWidth: 8 },
  eq: { height: 64, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 },
  badge: { fontSize: 11, fontWeight: FontWeight.extrabold, paddingHorizontal: 12, paddingVertical: 4, borderRadius: 999, borderWidth: 1, overflow: 'hidden', textAlign: 'center' },
  notice: { width: '100%', flexDirection: 'row', gap: 8, padding: 12, borderRadius: 16, backgroundColor: 'rgba(245,158,11,0.1)', borderWidth: 1, borderColor: 'rgba(245,158,11,0.3)' },
  spokenInput: { flex: 1, minHeight: 44, maxHeight: 120, color: '#fff', fontSize: 13, paddingHorizontal: 12, paddingVertical: 10, borderRadius: Radius.xl, borderWidth: 1, borderColor: '#334155', backgroundColor: '#0f172a' },
  sendBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#059669', alignItems: 'center', justifyContent: 'center' },
  prompt: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, borderRadius: 16, backgroundColor: 'rgba(30,41,59,0.8)', borderWidth: 1, borderColor: 'rgba(51,65,85,0.8)' },
  history: { backgroundColor: 'rgba(2,6,23,0.8)', borderRadius: 16, borderWidth: 1, borderColor: '#1e293b', padding: Spacing.md, gap: 10 },
  historyHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingBottom: 4, borderBottomWidth: 1, borderBottomColor: '#1e293b' },
  avatar: { width: 28, height: 28, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  bubble: { maxWidth: '85%', padding: 12, borderRadius: 16, gap: 4 },
  aiBubble: { backgroundColor: '#0f172a', borderWidth: 1, borderColor: '#1e293b', borderTopLeftRadius: 0 },
  userBubble: { backgroundColor: '#059669', borderTopRightRadius: 0 },
});
