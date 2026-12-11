/**
 * Mock interview — the mobile version of the website's tabs/MockInterviewTab.jsx:
 * set up (type, number of questions, language, mentor) → answer each question out loud with the phone
 * keyboard's voice typing (the words are written into the answer box) → review → send to the mentor
 * (/api/mock-interviews), plus "My results" with the mentor's scores and feedback.
 * Transcript only: no audio is recorded, saved, uploaded or played back.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, ActivityIndicator, Switch } from 'react-native';
import type { TextInputInstance } from 'react-native';
import * as Speech from 'expo-speech';
import {
  Mic, Square, RotateCcw, Send, AlertCircle, CheckCircle2, Volume2, VolumeX, ChevronRight, ChevronLeft,
  History, Play, UserRound, Trash2, ClipboardList, Info, ArrowLeft,
} from 'lucide-react-native';
import { useTheme } from '../../context/ThemeContext';
import { FontSize, FontWeight, Radius, Spacing, Fonts } from '../../utils/theme';
import { SelectField } from '../../components/SelectField';
import { apiClient } from '../../api/client';
import { PlanBadge, UpgradeCard, usePlan } from '../../components/Premium';
import { fetchProfile } from '../../api/careers';
import { getQuestionsForCategory, INTERVIEW_CATEGORIES, interviewCategoriesFor } from '../../config/interviewQuestions';

const MAX_SECONDS = 180;
const GREEN = '#0f7a58';

type Answer = { question: string; transcript: string; durationSeconds: number };

const fmtDate = (iso?: string) => (iso ? new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : '');
const fmtSecs = (s: number) => {
  const n = Math.max(0, Math.round(Number(s) || 0));
  return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`;
};
const MI_STATUS: Record<string, { label: string; bg: string; fg: string }> = {
  submitted: { label: 'Waiting for review', bg: '#fcf6ea', fg: '#a96c15' },
  reviewed: { label: 'Reviewed', bg: '#ecfdf5', fg: '#0d6349' },
};
const scoreTone = (pct: number) => (pct >= 80 ? '#0f7a58' : pct >= 60 ? '#2f5a51' : pct >= 40 ? '#c9861f' : '#9c4430');

async function miApi(path = '', method: 'get' | 'post' | 'delete' = 'get', body?: any) {
  try {
    const { data } = await apiClient.request({ url: `/api/mock-interviews${path}`, method, data: body });
    return data;
  } catch (e: any) {
    throw new Error(e?.response?.data?.error || 'Something went wrong.');
  }
}

function Notice({ tone = 'info', children }: { tone?: 'info' | 'warn' | 'error'; children: React.ReactNode }) {
  const t = tone === 'error' ? { bg: '#fbf0ec', fg: '#7f3829' } : tone === 'warn' ? { bg: '#fcf6ea', fg: '#855413' } : { bg: '#eef3f2', fg: '#1f3a33' };
  const Icon = tone === 'error' ? AlertCircle : Info;
  return (
    <View style={[styles.notice, { backgroundColor: t.bg }]} accessibilityRole={tone === 'error' ? 'alert' : 'text'}>
      <Icon size={16} color={t.fg} style={{ marginTop: 2 }} />
      <Text style={{ flex: 1, color: t.fg, fontSize: FontSize.sm, lineHeight: 20 }}>{children}</Text>
    </View>
  );
}

function Btn({ title, onPress, disabled, ghost, danger, icon, c }: { title: string; onPress: () => void; disabled?: boolean; ghost?: boolean; danger?: boolean; icon?: React.ReactNode; c: any }) {
  return (
    <TouchableOpacity onPress={onPress} disabled={disabled} accessibilityRole="button"
      style={[styles.btn, ghost ? { borderWidth: 1, borderColor: c.border } : { backgroundColor: danger ? '#9c4430' : GREEN }, disabled && { opacity: 0.5 }]}>
      {icon}
      <Text style={{ color: ghost ? c.text : '#fff', fontWeight: FontWeight.semibold, fontSize: FontSize.sm }}>{title}</Text>
    </TouchableOpacity>
  );
}

// ── One question ──────────────────────────────────────────────────────────────
function QuestionStep({ index, total, question, hint, saved, autoRead, onSave, onBack, c }: {
  index: number; total: number; question: string; hint?: string; saved: Answer | null; autoRead: boolean;
  onSave: (a: Answer, dir: number) => void; onBack: () => void; c: any;
}) {
  const [status, setStatus] = useState<'idle' | 'recording' | 'done'>(saved?.transcript ? 'done' : 'idle');
  const [seconds, setSeconds] = useState(saved?.durationSeconds || 0);
  const [transcript, setTranscript] = useState(saved?.transcript || '');
  const [speaking, setSpeaking] = useState(false);
  const inputRef = useRef<TextInputInstance>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const readAloud = useCallback(() => {
    setSpeaking(true);
    Speech.speak(question, { language: 'en-US', onDone: () => setSpeaking(false), onStopped: () => setSpeaking(false), onError: () => setSpeaking(false) });
  }, [question]);

  useEffect(() => {
    if (!autoRead) return () => { Speech.stop(); };
    const t = setTimeout(readAloud, 250);
    return () => { clearTimeout(t); Speech.stop(); };
  }, [autoRead, readAloud]);

  useEffect(() => () => { if (timerRef.current) clearInterval(timerRef.current); }, []);

  const stop = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;
    inputRef.current?.blur();
    setStatus('done');
  }, []);

  useEffect(() => { if (status === 'recording' && seconds >= MAX_SECONDS) stop(); }, [status, seconds, stop]);

  /** Opens the keyboard on the answer box; the student taps the keyboard's mic to speak. */
  const start = () => {
    Speech.stop();
    setSpeaking(false);
    setSeconds(0);
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => setSeconds((n) => n + 1), 1000);
    setStatus('recording');
    setTimeout(() => inputRef.current?.focus(), 50);
  };

  const recording = status === 'recording';
  const save = (dir: number) => {
    Speech.stop();
    onSave({ question, transcript: transcript.trim(), durationSeconds: seconds }, dir);
  };

  return (
    <View style={[styles.box, { borderColor: c.border, backgroundColor: c.surface, gap: Spacing.md }]}>
      <View style={styles.rowBetween}>
        <Text style={{ color: c.muted, fontSize: FontSize.xs, fontWeight: FontWeight.semibold }}>Question {index + 1} of {total}</Text>
        <View style={[styles.progress, { backgroundColor: c.surface2 }]}>
          <View style={{ height: '100%', backgroundColor: '#179068', width: `${((index + 1) / total) * 100}%` }} />
        </View>
      </View>

      <View style={{ flexDirection: 'row', gap: Spacing.sm, alignItems: 'flex-start' }}>
        <Text style={{ flex: 1, color: c.text, fontSize: FontSize.lg, fontWeight: FontWeight.semibold, lineHeight: 24 }}>{question}</Text>
        <TouchableOpacity onPress={speaking ? () => { Speech.stop(); setSpeaking(false); } : readAloud}
          accessibilityLabel={speaking ? 'Stop reading' : 'Read the question aloud'} style={[styles.iconBtn, { borderColor: c.border }]}>
          {speaking ? <VolumeX size={16} color={c.text} /> : <Volume2 size={16} color={c.text} />}
        </TouchableOpacity>
      </View>

      {!!hint && <Text style={{ color: c.muted, fontSize: FontSize.sm }}><Text style={{ fontWeight: FontWeight.semibold }}>Tip: </Text>{hint}</Text>}

      {/* Recorder */}
      <View style={[styles.recorder, { backgroundColor: c.surface2 }]}>
        {recording ? (
          <Btn c={c} danger title="Done" onPress={stop} icon={<Square size={15} color="#fff" fill="#fff" />} />
        ) : (
          <Btn c={c} title={status === 'done' ? 'Answer again' : 'Start answering'} onPress={start}
            icon={status === 'done' ? <RotateCcw size={16} color="#fff" /> : <Mic size={16} color="#fff" />} />
        )}
        {recording ? (
          <View style={{ gap: 4 }}>
            <View style={styles.rowStart}>
              <View style={styles.dot} />
              <Text style={{ color: '#9c4430', fontSize: FontSize.sm, fontWeight: FontWeight.semibold }}>Answering {fmtSecs(seconds)} / {fmtSecs(MAX_SECONDS)}</Text>
            </View>
            <Text style={{ color: c.muted, fontSize: FontSize.xs }}>Tap the microphone key on your keyboard and speak — your words are typed into the box below.</Text>
          </View>
        ) : status === 'done' ? (
          <Text style={{ color: c.muted, fontSize: FontSize.xs }}>You answered in {fmtSecs(seconds)}. Check the text below, or answer again.</Text>
        ) : (
          <Text style={{ color: c.muted, fontSize: FontSize.sm }}>Speak your answer as you would in a real interview (up to 3 minutes), using your keyboard's voice typing. Only the words are kept — your voice is not recorded.</Text>
        )}
      </View>

      <View style={{ gap: 6 }}>
        <Text style={{ color: c.muted, fontSize: FontSize.xs, fontWeight: FontWeight.semibold }}>Your answer (speak with the keyboard mic, or type)</Text>
        <TextInput ref={inputRef} value={transcript} onChangeText={setTranscript} multiline maxLength={8000} textAlignVertical="top"
          accessibilityLabel="Your answer"
          placeholder="Your words appear here as you speak. You can also type or correct them." placeholderTextColor={c.muted}
          style={[styles.textarea, { borderColor: c.border, backgroundColor: c.bg, color: c.text }]} />
      </View>

      <View style={[styles.rowBetween, { flexWrap: 'wrap' }]}>
        <Btn c={c} ghost title={index === 0 ? 'Change setup' : 'Previous'} onPress={() => { stop(); if (index === 0) onBack(); else save(-1); }}
          icon={<ChevronLeft size={16} color={c.text} />} />
        <Btn c={c} title={index + 1 === total ? 'Review answers' : 'Next question'} onPress={() => { stop(); save(1); }} disabled={transcript.trim().length < 3}
          icon={<ChevronRight size={16} color="#fff" />} />
      </View>
    </View>
  );
}

// ── History / feedback ────────────────────────────────────────────────────────
function InterviewDetail({ id, onBack, onDeleted, c }: { id: string; onBack: () => void; onDeleted: () => void; c: any }) {
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { miApi(`/${id}`).then((d) => setData(d.data)).catch((e) => setError(e.message)); }, [id]);
  const remove = async () => {
    setBusy(true);
    try { await miApi(`/${id}`, 'delete'); onDeleted(); } catch (e: any) { setError(e.message); setBusy(false); }
  };
  return (
    <View style={{ gap: Spacing.md }}>
      <TouchableOpacity onPress={onBack} style={styles.rowStart}><ArrowLeft size={16} color={c.muted} /><Text style={{ color: c.muted, fontSize: FontSize.sm }}>All interviews</Text></TouchableOpacity>
      {!!error && <Notice tone="error">{error}</Notice>}
      {!data ? (!error && <ActivityIndicator color={c.muted} style={{ paddingVertical: 40 }} />) : (
        <>
          <View style={[styles.box, styles.rowBetween, { borderColor: c.border, backgroundColor: c.surface }]}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: c.text, fontWeight: FontWeight.semibold, fontSize: FontSize.base }}>{data.category}</Text>
              <Text style={{ color: c.muted, fontSize: FontSize.xs, marginTop: 2 }}>Sent {fmtDate(data.submittedAt)}{data.mentor ? ` to ${data.mentor.name}` : ''}</Text>
            </View>
            {data.status === 'reviewed' ? (
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={{ color: scoreTone(data.overallScore), fontSize: 30, fontWeight: FontWeight.bold }}>{data.overallScore}%</Text>
                <Text style={{ color: c.muted, fontSize: FontSize.xs }}>Mentor score</Text>
              </View>
            ) : (
              <View style={{ alignItems: 'flex-end', gap: 6 }}>
                <Text style={[styles.pill, { backgroundColor: MI_STATUS.submitted.bg, color: MI_STATUS.submitted.fg }]}>{MI_STATUS.submitted.label}</Text>
                <TouchableOpacity onPress={remove} disabled={busy} style={styles.rowStart}>
                  {busy ? <ActivityIndicator size="small" color="#9c4430" /> : <Trash2 size={14} color="#9c4430" />}
                  <Text style={{ color: '#9c4430', fontSize: FontSize.xs, fontWeight: FontWeight.semibold }}>Withdraw</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
          {!!data.mentorFeedback && (
            <View style={[styles.box, { borderColor: c.border, backgroundColor: c.surface }]}>
              <Text style={{ color: c.muted, fontSize: FontSize.xs, fontWeight: FontWeight.semibold, textTransform: 'uppercase' }}>Mentor’s overall feedback</Text>
              <Text style={{ color: c.text, fontSize: FontSize.sm, marginTop: 6 }}>{data.mentorFeedback}</Text>
            </View>
          )}
          {(data.answers || []).map((a: any) => (
            <View key={a.position} style={[styles.box, { borderColor: c.border, backgroundColor: c.surface, gap: Spacing.sm }]}>
              <View style={styles.rowBetween}>
                <Text style={{ flex: 1, color: c.text, fontWeight: FontWeight.semibold, fontSize: FontSize.sm }}>{a.position}. {a.question}</Text>
                {a.score != null && <Text style={{ color: scoreTone(a.score * 10), fontWeight: FontWeight.bold, fontSize: FontSize.sm }}>{a.score}/10</Text>}
              </View>
              {!!a.transcript && <Text style={[styles.transcript, { backgroundColor: c.surface2, color: c.muted }]}>{a.transcript}</Text>}
              {!!a.feedback && <Text style={{ color: c.text, fontSize: FontSize.sm }}><Text style={{ fontWeight: FontWeight.semibold }}>Mentor: </Text>{a.feedback}</Text>}
            </View>
          ))}
        </>
      )}
    </View>
  );
}

function HistoryList({ onOpen, c }: { onOpen: (id: string) => void; c: any }) {
  const [items, setItems] = useState<any[] | null>(null);
  const [error, setError] = useState('');
  useEffect(() => { miApi('').then((d) => setItems(d.data || [])).catch((e) => { setError(e.message); setItems([]); }); }, []);
  if (!items) return <ActivityIndicator color={c.muted} style={{ paddingVertical: 40 }} />;
  return (
    <View style={{ gap: Spacing.md }}>
      {!!error && <Notice tone="error">{error}</Notice>}
      {items.length === 0 ? (
        <View style={[styles.empty, { borderColor: c.border }]}>
          <ClipboardList size={32} color={c.muted} />
          <Text style={{ color: c.text, fontWeight: FontWeight.semibold, fontSize: FontSize.sm, marginTop: 8 }}>No interviews sent yet</Text>
          <Text style={{ color: c.muted, fontSize: FontSize.xs, marginTop: 4, textAlign: 'center' }}>Answer a practice interview and send it to your mentor for a score.</Text>
        </View>
      ) : (
        <View style={[styles.box, { padding: 0, borderColor: c.border, backgroundColor: c.surface }]}>
          {items.map((it, i) => {
            const st = MI_STATUS[it.status] || MI_STATUS.submitted;
            return (
              <TouchableOpacity key={it.id} onPress={() => onOpen(it.id)} style={[styles.historyRow, i > 0 && { borderTopWidth: 1, borderTopColor: c.border }]}>
                <View style={{ flex: 1 }}>
                  <Text numberOfLines={1} style={{ color: c.text, fontWeight: FontWeight.semibold, fontSize: FontSize.sm }}>{it.category}</Text>
                  <Text numberOfLines={1} style={{ color: c.muted, fontSize: FontSize.xs }}>{it.answers} answers · {fmtDate(it.submittedAt)} · {it.mentorName}</Text>
                </View>
                {it.status === 'reviewed'
                  ? <Text style={{ color: scoreTone(it.overallScore), fontWeight: FontWeight.bold, fontSize: FontSize.sm }}>{it.overallScore}%</Text>
                  : <Text style={[styles.pill, { backgroundColor: st.bg, color: st.fg }]}>{st.label}</Text>}
                <ChevronRight size={16} color={c.muted} />
              </TouchableOpacity>
            );
          })}
        </View>
      )}
    </View>
  );
}

// ── Main screen ───────────────────────────────────────────────────────────────
export function MockInterviewScreen({ onNavigate }: { onNavigate?: (route: string) => void }) {
  const { colors: c } = useTheme();
  const { plan, isPremium } = usePlan();
  const [view, setView] = useState<'practice' | 'history'>('practice');
  const [openId, setOpenId] = useState<string | null>(null);

  const [categories, setCategories] = useState<string[]>(interviewCategoriesFor(null, null));
  const [category, setCategory] = useState<string>(categories[0] || INTERVIEW_CATEGORIES[0]);
  const [count, setCount] = useState(3);
  const [answerLang, setAnswerLang] = useState('en-US');
  const [autoRead, setAutoRead] = useState(true);
  const [mentors, setMentors] = useState<any[] | null>(null);
  const [mentorId, setMentorId] = useState('');

  const [phase, setPhase] = useState<'setup' | 'interview' | 'review' | 'sent'>('setup');
  const [questions, setQuestions] = useState<{ text: string; hint?: string }[]>([]);
  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState<(Answer | null)[]>([]);
  const [sending, setSending] = useState('');
  const [error, setError] = useState('');
  const [sentInfo, setSentInfo] = useState<{ mentor: string } | null>(null);

  useEffect(() => {
    fetchProfile().then((p) => {
      // Only interview types that fit this class and group.
      const list = interviewCategoriesFor(p?.education?.level, p?.education?.stream || p?.preferredStream);
      setCategories(list);
      setCategory(list[0] || INTERVIEW_CATEGORIES[0]);
    }).catch(() => {});
    apiClient.get('/api/mentorship/my-mentors')
      .then(({ data }) => { const list = data?.data || []; setMentors(list); if (list.length) setMentorId(list[0].id); })
      .catch(() => setMentors([]));
    return () => { Speech.stop(); };
  }, []);

  const begin = () => {
    const qs = getQuestionsForCategory(category, count).map((q) => ({ text: q.q, hint: q.hint })).filter((q) => q.text);
    setQuestions(qs);
    setAnswers(new Array(qs.length).fill(null));
    setIdx(0);
    setError('');
    setPhase('interview');
  };

  const saveAnswer = (ans: Answer, dir: number) => {
    setAnswers((prev) => { const next = [...prev]; next[idx] = ans; return next; });
    const n = idx + dir;
    if (n >= questions.length) setPhase('review');
    else setIdx(Math.max(0, n));
  };

  const restart = () => { setAnswers([]); setQuestions([]); setPhase('setup'); setSentInfo(null); };

  const send = async () => {
    if (!mentorId) return;
    const list = answers.filter(Boolean) as Answer[];
    setError('');
    setSending('Saving your answers…');
    try {
      const created = await miApi('', 'post', { mentorId, category, answers: list.map((a) => ({ question: a.question, transcript: a.transcript, durationSeconds: a.durationSeconds })) });
      const id = created.data.id;
      setSending('Notifying your mentor…');
      await miApi(`/${id}/submit`, 'post');
      setSentInfo({ mentor: mentors?.find((m) => m.id === mentorId)?.name || 'your mentor' });
      setPhase('sent');
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSending('');
    }
  };

  const noMentor = !!mentors && mentors.length === 0;
  const mentorOptions = !mentors ? [{ value: '', label: 'Loading…' }] : mentors.length === 0 ? [{ value: '', label: 'No mentor assigned' }]
    : mentors.map((m) => ({ value: m.id, label: m.name }));

  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.bg }} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={{ gap: Spacing.md }}>
        <View>
          <Text style={{ color: c.text, fontFamily: Fonts.display, fontSize: FontSize['2xl'], fontWeight: FontWeight.semibold }}>Mock interview</Text>
          <Text style={{ color: c.muted, fontSize: FontSize.sm, marginTop: 4 }}>Answer out loud — your words are written down as you speak — then send the answers to your mentor for a score and feedback.</Text>
        </View>
        <View accessibilityRole="tablist" style={[styles.tabs, { backgroundColor: c.surface2 }]}>
          {([{ id: 'practice', label: 'Practice', Icon: Mic }, { id: 'history', label: 'My results', Icon: History }] as const).map((t) => {
            const on = view === t.id;
            return (
              <TouchableOpacity key={t.id} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => { setView(t.id); setOpenId(null); }}
                style={[styles.tab, on && { backgroundColor: c.surface }]}>
                <t.Icon size={16} color={on ? c.text : c.muted} strokeWidth={1.75} />
                <Text style={{ color: on ? c.text : c.muted, fontSize: FontSize.sm, fontWeight: on ? FontWeight.semibold : FontWeight.normal }}>{t.label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {view === 'history' ? (
        openId ? <InterviewDetail id={openId} onBack={() => setOpenId(null)} onDeleted={() => setOpenId(null)} c={c} /> : <HistoryList onOpen={setOpenId} c={c} />
      ) : !plan ? (
        <ActivityIndicator style={{ marginVertical: Spacing.xl }} />
      ) : !isPremium ? (
        <View style={{ gap: Spacing.sm }}>
          <PlanBadge plan={plan} />
          <UpgradeCard title="Mock interview is a Premium feature"
            text="Upgrade to Premium to practise interviews out loud and get a score and feedback from your mentor. Your earlier results stay under My results."
            onUpgrade={() => onNavigate?.('pricing')} />
        </View>
      ) : phase === 'setup' ? (
        <View style={[styles.box, { borderColor: c.border, backgroundColor: c.surface, gap: Spacing.md }]}>
          {noMentor && <Notice tone="warn">No mentor is assigned to you yet, so you can practise but not send your interview for review. An admin assigns mentors.</Notice>}
          <SelectField label="Interview type" value={category} onChange={setCategory} options={categories.map((x) => ({ value: x, label: x }))} />
          <SelectField label="Number of questions" value={String(count)} onChange={(v) => setCount(Number(v))} options={[3, 5, 7].map((n) => ({ value: String(n), label: `${n} questions` }))} />
          <SelectField label="I will answer in" value={answerLang} onChange={setAnswerLang} options={[{ value: 'en-US', label: 'English' }, { value: 'ur-PK', label: 'Urdu' }]} />
          <SelectField label="Send to mentor" value={mentorId} onChange={(v) => mentors?.length && setMentorId(v)} options={mentorOptions} />
          <View style={styles.rowStart}>
            <Switch value={autoRead} onValueChange={setAutoRead} trackColor={{ true: GREEN }} accessibilityLabel="Read each question aloud" />
            <Text style={{ color: c.text, fontSize: FontSize.sm }}>Read each question aloud</Text>
          </View>
          {['Find a quiet place. Use the microphone key on your keyboard to speak your answer.',
            'Each answer can be up to 3 minutes. You can correct the words or answer again.',
            'No audio is recorded or saved. Your mentor reads your answers and scores each one out of 10.'].map((line) => (
            <View key={line} style={{ flexDirection: 'row', gap: 8 }}>
              <CheckCircle2 size={16} color={GREEN} style={{ marginTop: 2 }} />
              <Text style={{ flex: 1, color: c.muted, fontSize: FontSize.sm }}>{line}</Text>
            </View>
          ))}
          <Btn c={c} title="Start interview" onPress={begin} icon={<Play size={16} color="#fff" />} />
        </View>
      ) : phase === 'interview' ? (
        <QuestionStep key={idx} index={idx} total={questions.length} question={questions[idx].text} hint={questions[idx].hint} saved={answers[idx]}
          autoRead={autoRead} onSave={saveAnswer} onBack={() => setPhase('setup')} c={c} />
      ) : phase === 'review' ? (
        <View style={{ gap: Spacing.md }}>
          <View style={[styles.box, { borderColor: c.border, backgroundColor: c.surface, gap: Spacing.sm }]}>
            <Text style={{ color: c.text, fontWeight: FontWeight.semibold, fontSize: FontSize.base }}>Review your answers</Text>
            <Text style={{ color: c.muted, fontSize: FontSize.xs }}>{category} · {answers.filter((a) => a?.transcript).length} of {answers.length} answered</Text>
            <View style={[styles.rowStart, { flexWrap: 'wrap' }]}>
              <Btn c={c} ghost title="Back" onPress={() => { setIdx(answers.length - 1); setPhase('interview'); }} disabled={!!sending} icon={<ChevronLeft size={16} color={c.text} />} />
              <Btn c={c} title={sending || 'Send to mentor'} onPress={send} disabled={!!sending || !mentorId}
                icon={sending ? <ActivityIndicator size="small" color="#fff" /> : <Send size={16} color="#fff" />} />
            </View>
          </View>
          {noMentor && <Notice tone="warn">No mentor is assigned to you yet, so this interview cannot be sent. Ask an admin to assign a mentor.</Notice>}
          {!!error && <Notice tone="error">{error}</Notice>}
          {answers.map((a, i) => a && (
            <View key={i} style={[styles.box, { borderColor: c.border, backgroundColor: c.surface, gap: Spacing.sm }]}>
              <View style={styles.rowBetween}>
                <Text style={{ flex: 1, color: c.text, fontWeight: FontWeight.semibold, fontSize: FontSize.sm }}>{i + 1}. {a.question}</Text>
                <TouchableOpacity onPress={() => { setIdx(i); setPhase('interview'); }} disabled={!!sending}>
                  <Text style={{ color: '#0d6349', fontSize: FontSize.xs, fontWeight: FontWeight.semibold }}>Redo</Text>
                </TouchableOpacity>
              </View>
              {!!a.transcript && <Text style={[styles.transcript, { backgroundColor: c.surface2, color: c.muted }]}>{a.transcript}</Text>}
            </View>
          ))}
        </View>
      ) : (
        <View style={[styles.box, { borderColor: c.border, backgroundColor: c.surface, alignItems: 'center', gap: Spacing.sm, padding: Spacing['2xl'] }]}>
          <CheckCircle2 size={48} color={GREEN} />
          <Text style={{ color: c.text, fontWeight: FontWeight.semibold, fontSize: FontSize.lg }}>Sent for review</Text>
          <View style={styles.rowStart}>
            <UserRound size={16} color={c.muted} />
            <Text style={{ flex: 1, color: c.muted, fontSize: FontSize.sm, textAlign: 'center' }}>{sentInfo?.mentor} has been notified. You’ll get a notification when your score is ready.</Text>
          </View>
          <View style={[styles.rowStart, { flexWrap: 'wrap', justifyContent: 'center' }]}>
            <Btn c={c} ghost title="New interview" onPress={restart} icon={<RotateCcw size={16} color={c.text} />} />
            <Btn c={c} title="My results" onPress={() => { restart(); setView('history'); }} icon={<History size={16} color="#fff" />} />
          </View>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.lg, paddingBottom: 60, gap: Spacing.lg },
  box: { borderWidth: 1, borderRadius: Radius['2xl'], padding: Spacing.lg },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.sm },
  rowStart: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  notice: { flexDirection: 'row', gap: 8, borderRadius: Radius.xl, paddingHorizontal: Spacing.md, paddingVertical: 10 },
  btn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 44, paddingHorizontal: Spacing.lg, borderRadius: Radius.xl },
  btnSm: { flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start', height: 36, paddingHorizontal: Spacing.md, borderRadius: Radius.xl, borderWidth: 1 },
  iconBtn: { width: 40, height: 40, borderRadius: Radius.xl, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  progress: { height: 6, flex: 1, maxWidth: 190, borderRadius: 999, overflow: 'hidden' },
  recorder: { borderRadius: Radius['2xl'], padding: Spacing.md, gap: Spacing.md },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#b9533a' },
  textarea: { minHeight: 120, borderWidth: 1, borderRadius: Radius.xl, paddingHorizontal: Spacing.md, paddingVertical: 10, fontSize: FontSize.sm },
  pill: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: Radius.md, fontSize: FontSize.xs, fontWeight: FontWeight.semibold, overflow: 'hidden' },
  transcript: { fontSize: FontSize.sm, borderRadius: Radius.xl, paddingHorizontal: Spacing.md, paddingVertical: 8 },
  empty: { borderWidth: 1, borderStyle: 'dashed', borderRadius: Radius['2xl'], paddingVertical: 48, paddingHorizontal: Spacing.lg, alignItems: 'center' },
  historyRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, padding: Spacing.md },
  tabs: { flexDirection: 'row', gap: 4, padding: 4, borderRadius: Radius.xl, alignSelf: 'flex-start' },
  tab: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 36, paddingHorizontal: 14, borderRadius: Radius.lg },
});
