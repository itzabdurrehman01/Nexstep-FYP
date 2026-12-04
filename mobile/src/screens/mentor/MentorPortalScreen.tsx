/**
 * Mentor workspace — the mobile version of the website's tabs/MentorPortalTab.jsx and
 * mockInterview/MentorReviews.jsx: stats, Requests / Scheduled / Interview reviews /
 * Students / History tabs, the same accept, decline, complete and cancel forms, and
 * the same per-answer scoring form for mock interviews.
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, RefreshControl, TouchableOpacity, TextInput, Linking, Platform } from 'react-native';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import {
  Inbox, CalendarClock, CheckCircle2, Users, RefreshCw, Video, X, Check, Clock, AlertCircle, GraduationCap, History,
  ClipboardCheck, ChevronRight, ArrowLeft, Send,
} from 'lucide-react-native';
import { useTheme } from '../../context/ThemeContext';
import { FontSize, FontWeight, Radius, Spacing } from '../../utils/theme';
import { apiClient } from '../../api/client';
import { actOnMentorSession, fetchMentorWorkspace } from '../../api/features';
import { ServerAudio } from '../skills/MockInterviewScreen';

const GREEN = '#059669';
const errMsg = (e: any) => e?.response?.data?.error || e?.message || 'Something went wrong.';
const fmt = (iso?: string) => (iso ? new Date(iso).toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '');
const fmtDate = (iso?: string) => (iso ? new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : '');
const fmtSecs = (s: number) => { const n = Math.max(0, Math.round(Number(s) || 0)); return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`; };
const scoreColor = (p: number) => (p >= 80 ? '#059669' : p >= 60 ? '#2563eb' : p >= 40 ? '#d97706' : '#dc2626');

const STATUS: Record<string, { label: string; fg: string; bg: string }> = {
  requested: { label: 'Waiting for you', fg: '#b45309', bg: '#fffbeb' },
  upcoming: { label: 'Scheduled', fg: '#047857', bg: '#ecfdf5' },
  completed: { label: 'Completed', fg: '#334155', bg: '#f1f5f9' },
  declined: { label: 'Declined', fg: '#b91c1c', bg: '#fef2f2' },
  cancelled: { label: 'Cancelled', fg: '#b91c1c', bg: '#fef2f2' },
  no_show: { label: 'No show', fg: '#b91c1c', bg: '#fef2f2' },
};

type TabId = 'requests' | 'upcoming' | 'reviews' | 'students' | 'history';

function useStyles() {
  const { colors: c } = useTheme();
  return {
    c,
    card: [styles.card, { backgroundColor: c.surface, borderColor: c.border }],
    input: [styles.input, { color: c.text, borderColor: c.border, backgroundColor: c.bg }],
  };
}

function Btn({ title, onPress, Icon, kind = 'ghost', busy, disabled }: { title: string; onPress: () => void; Icon?: any; kind?: 'primary' | 'ghost' | 'danger'; busy?: boolean; disabled?: boolean }) {
  const { c } = useStyles();
  const fg = kind === 'ghost' ? c.text : '#fff';
  return (
    <TouchableOpacity onPress={onPress} disabled={disabled || busy} accessibilityRole="button"
      style={[styles.btn, kind === 'ghost' ? { borderWidth: 1, borderColor: c.border } : { backgroundColor: kind === 'danger' ? '#dc2626' : GREEN }, (disabled || busy) && { opacity: 0.5 }]}>
      {busy ? <ActivityIndicator size="small" color={fg} /> : Icon ? <Icon size={14} color={fg} /> : null}
      <Text style={{ color: fg, fontSize: FontSize.xs, fontWeight: FontWeight.semibold }}>{title}</Text>
    </TouchableOpacity>
  );
}

function Labeled({ label, children }: { label: string; children: React.ReactNode }) {
  const { c } = useStyles();
  return <View style={{ gap: 4 }}><Text style={{ color: c.muted, fontSize: 11, fontWeight: FontWeight.semibold }}>{label}</Text>{children}</View>;
}

function SessionCard({ s, children }: { s: any; children?: React.ReactNode }) {
  const { c, card } = useStyles();
  const st = STATUS[s.status] || STATUS.completed;
  return (
    <View style={card}>
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ color: c.text, fontWeight: FontWeight.bold }}>{s.topic}</Text>
          <View style={styles.inline}><GraduationCap size={13} color={c.muted} /><Text style={{ color: c.muted, fontSize: FontSize.xs }}>{s.student?.name}{s.student?.level ? ` · ${s.student.level}` : ''}</Text></View>
        </View>
        <View style={[styles.badge, { backgroundColor: st.bg }]}><Text style={{ color: st.fg, fontSize: 11, fontWeight: FontWeight.bold }}>{st.label}</Text></View>
      </View>
      <View style={styles.inline}><Clock size={13} color={c.muted} /><Text style={{ color: c.muted, fontSize: FontSize.xs }}>{s.status === 'requested' ? 'Preferred: ' : ''}{fmt(s.scheduledAt)} · {s.durationMinutes} min</Text></View>
      {!!s.message && <Text style={{ color: c.text, fontSize: FontSize.xs, fontStyle: 'italic' }}>“{s.message}”</Text>}
      {!!s.mentorResponse && s.status !== 'requested' && <Text style={{ color: c.muted, fontSize: FontSize.xs }}>Your note: {s.mentorResponse}</Text>}
      {!!s.notes && s.status === 'completed' && <Text style={{ color: c.muted, fontSize: FontSize.xs }}>Session notes: {s.notes}</Text>}
      {children}
    </View>
  );
}

function RequestActions({ s, onDone, onError }: { s: any; onDone: () => void; onError: (m: string) => void }) {
  const { c, input } = useStyles();
  const [mode, setMode] = useState<null | 'accept' | 'decline'>(null);
  const [when, setWhen] = useState<Date>(s.scheduledAt ? new Date(s.scheduledAt) : new Date());
  const [iosPicker, setIosPicker] = useState(false);
  const [link, setLink] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const run = async (action: 'accept' | 'decline', body: Record<string, unknown>) => {
    setBusy(true);
    try { await actOnMentorSession(s.id, action, body); onDone(); } catch (e) { onError(errMsg(e)); } finally { setBusy(false); }
  };
  const pickWhen = () => {
    if (Platform.OS !== 'android') { setIosPicker(true); return; }
    DateTimePickerAndroid.open({
      value: when, mode: 'date', minimumDate: new Date(),
      onChange: (ev, date) => {
        if (ev.type !== 'set' || !date) return;
        DateTimePickerAndroid.open({
          value: when, mode: 'time',
          onChange: (ev2, time) => {
            if (ev2.type !== 'set' || !time) return;
            const d = new Date(date); d.setHours(time.getHours(), time.getMinutes(), 0, 0); setWhen(d);
          },
        });
      },
    });
  };

  if (!mode) {
    return (
      <View style={styles.row}>
        <Btn title="Accept" Icon={Check} kind="primary" onPress={() => setMode('accept')} />
        <Btn title="Decline" Icon={X} onPress={() => setMode('decline')} />
      </View>
    );
  }
  if (mode === 'accept') {
    return (
      <View style={[styles.form, { backgroundColor: c.surface2 }]}>
        <Labeled label="Session time">
          <TouchableOpacity onPress={pickWhen} style={input}><Text style={{ color: c.text, fontSize: FontSize.sm }}>{fmt(when.toISOString())}</Text></TouchableOpacity>
        </Labeled>
        {iosPicker && <DateTimePicker value={when} mode="datetime" minimumDate={new Date()} onChange={(_e, d) => { setIosPicker(false); if (d) setWhen(d); }} />}
        <Labeled label="Meeting link (optional)">
          <TextInput value={link} onChangeText={setLink} placeholder="https://meet.google.com/…" placeholderTextColor={c.muted} keyboardType="url" autoCapitalize="none" style={input} />
        </Labeled>
        <Labeled label="Message to the student (optional)">
          <TextInput value={note} onChangeText={setNote} maxLength={1000} style={input} />
        </Labeled>
        <View style={styles.row}>
          <Btn title="Confirm session" kind="primary" busy={busy} onPress={() => run('accept', { scheduledAt: when.toISOString(), meetingLink: link, note })} />
          <Btn title="Back" onPress={() => setMode(null)} />
        </View>
      </View>
    );
  }
  return (
    <View style={[styles.form, { backgroundColor: c.surface2 }]}>
      <Labeled label="Reason (optional, shown to the student)">
        <TextInput value={note} onChangeText={setNote} maxLength={1000} placeholder="e.g. Not available then — please pick another day" placeholderTextColor={c.muted} style={input} />
      </Labeled>
      <View style={styles.row}>
        <Btn title="Decline request" kind="danger" busy={busy} onPress={() => run('decline', { note })} />
        <Btn title="Back" onPress={() => setMode(null)} />
      </View>
    </View>
  );
}

function UpcomingActions({ s, onDone, onError }: { s: any; onDone: () => void; onError: (m: string) => void }) {
  const { c, input } = useStyles();
  const [mode, setMode] = useState<null | 'complete' | 'cancel'>(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    if (!mode) return;
    setBusy(true);
    try { await actOnMentorSession(s.id, mode, mode === 'complete' ? { notes: text } : { note: text }); onDone(); }
    catch (e) { onError(errMsg(e)); } finally { setBusy(false); }
  };
  return (
    <View style={{ gap: 8 }}>
      <View style={styles.row}>
        {!!s.meetingLink && <Btn title="Join meeting" Icon={Video} kind="primary" onPress={() => { void Linking.openURL(s.meetingLink); }} />}
        <Btn title="Mark completed" Icon={CheckCircle2} onPress={() => setMode(mode === 'complete' ? null : 'complete')} />
        <Btn title="Cancel" Icon={X} onPress={() => setMode(mode === 'cancel' ? null : 'cancel')} />
      </View>
      {mode && (
        <View style={[styles.form, { backgroundColor: c.surface2 }]}>
          <TextInput value={text} onChangeText={setText} maxLength={2000} placeholderTextColor={c.muted} style={input}
            placeholder={mode === 'complete' ? 'Session notes (optional, visible to the student)' : 'Reason (optional)'} />
          <Btn title={mode === 'complete' ? 'Save' : 'Cancel session'} kind={mode === 'complete' ? 'primary' : 'danger'} busy={busy} onPress={submit} />
        </View>
      )}
    </View>
  );
}

function ReviewForm({ id, onBack, onSaved }: { id: string; onBack: () => void; onSaved: () => void }) {
  const { c, card, input } = useStyles();
  const [data, setData] = useState<any>(null);
  const [scores, setScores] = useState<Record<number, number>>({});
  const [notes, setNotes] = useState<Record<number, string>>({});
  const [overall, setOverall] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    apiClient.get(`/api/mock-interviews/${id}`).then(({ data: d }) => {
      setData(d.data);
      const s: Record<number, number> = {}; const n: Record<number, string> = {};
      d.data.answers.forEach((a: any) => { if (a.score != null) s[a.position] = a.score; n[a.position] = a.feedback || ''; });
      setScores(s); setNotes(n); setOverall(d.data.mentorFeedback || '');
    }).catch((e) => setError(errMsg(e)));
  }, [id]);

  const allScored = !!data && data.answers.every((a: any) => Number.isInteger(scores[a.position]));
  const avg = data && allScored ? Math.round((data.answers.reduce((t: number, a: any) => t + scores[a.position], 0) / data.answers.length) * 10) : null;

  const submit = async () => {
    if (!allScored) { setError('Give every answer a score from 0 to 10.'); return; }
    setBusy(true); setError('');
    try {
      const { data: res } = await apiClient.post(`/api/mock-interviews/${id}/review`, {
        feedback: overall, answers: data.answers.map((a: any) => ({ position: a.position, score: scores[a.position], feedback: notes[a.position] || '' })),
      });
      setData(res.data); setSaved(true); onSaved();
    } catch (e) { setError(errMsg(e)); } finally { setBusy(false); }
  };

  return (
    <View style={{ gap: Spacing.md }}>
      <TouchableOpacity onPress={onBack} style={styles.inline}><ArrowLeft size={15} color={c.muted} /><Text style={{ color: c.muted, fontSize: FontSize.sm }}>All interviews</Text></TouchableOpacity>
      {!data ? (error ? <Text style={{ color: '#dc2626' }}>{error}</Text> : <ActivityIndicator color={GREEN} />) : (
        <>
          <View style={[...card, { flexDirection: 'row', alignItems: 'center' }]}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={{ color: c.text, fontWeight: FontWeight.bold }}>{data.category}</Text>
              <Text style={{ color: c.muted, fontSize: FontSize.xs }}>{data.student?.name}{data.student?.level ? ` · ${data.student.level}` : ''} · {fmtDate(data.submittedAt)}</Text>
            </View>
            <View style={{ alignItems: 'center' }}>
              <Text style={{ color: avg != null ? scoreColor(avg) : c.muted, fontSize: FontSize['2xl'], fontWeight: FontWeight.extrabold }}>{avg != null ? `${avg}%` : '–'}</Text>
              <Text style={{ color: c.muted, fontSize: 11 }}>Overall score</Text>
            </View>
          </View>
          {data.answers.map((a: any) => (
            <View key={a.position} style={card}>
              <Text style={{ color: c.text, fontWeight: FontWeight.semibold }}>{a.position}. {a.question}</Text>
              {a.hasAudio ? <ServerAudio src={`/api/mock-interviews/${data.id}/answers/${a.position}/audio`} c={c} />
                : <Text style={{ color: c.muted, fontSize: FontSize.xs }}>No recording — the student typed this answer.</Text>}
              {!!a.durationSeconds && <Text style={{ color: c.muted, fontSize: 11 }}>Length {fmtSecs(a.durationSeconds)}</Text>}
              <View style={[styles.form, { backgroundColor: c.surface2 }]}>
                <Text style={{ color: c.muted, fontSize: 11, fontWeight: FontWeight.bold }}>Transcript</Text>
                <Text style={{ color: c.text, fontSize: FontSize.xs }}>{a.transcript || 'No transcript.'}</Text>
              </View>
              <Text style={{ color: c.muted, fontSize: 11, fontWeight: FontWeight.semibold }}>Score (0 = poor, 10 = excellent)</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }} accessibilityRole="radiogroup" accessibilityLabel={`Score for answer ${a.position}`}>
                {Array.from({ length: 11 }, (_, n) => {
                  const on = scores[a.position] === n;
                  return (
                    <TouchableOpacity key={n} onPress={() => setScores((s) => ({ ...s, [a.position]: n }))} accessibilityRole="radio" accessibilityState={{ checked: on }}
                      style={[styles.score, { borderColor: on ? GREEN : c.border, backgroundColor: on ? GREEN : 'transparent' }]}>
                      <Text style={{ color: on ? '#fff' : c.text, fontWeight: FontWeight.bold, fontSize: FontSize.xs }}>{n}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
              <Labeled label="Feedback on this answer">
                <TextInput value={notes[a.position] || ''} onChangeText={(t) => setNotes((x) => ({ ...x, [a.position]: t }))} multiline maxLength={2000}
                  placeholder="e.g. Good example, but give a clearer result at the end." placeholderTextColor={c.muted} style={[...input, { minHeight: 60, textAlignVertical: 'top' }]} />
              </Labeled>
            </View>
          ))}
          <View style={card}>
            <Labeled label="Overall feedback for the student">
              <TextInput value={overall} onChangeText={setOverall} multiline maxLength={4000} placeholderTextColor={c.muted}
                placeholder="e.g. Confident delivery. Practise structuring answers with the STAR method and slow down a little." style={[...input, { minHeight: 80, textAlignVertical: 'top' }]} />
            </Labeled>
            {!!error && <View style={styles.inline}><AlertCircle size={14} color="#dc2626" /><Text style={{ color: '#dc2626', fontSize: FontSize.xs, flex: 1 }}>{error}</Text></View>}
            {saved && <View style={styles.inline}><CheckCircle2 size={14} color={GREEN} /><Text style={{ color: GREEN, fontSize: FontSize.xs, flex: 1 }}>Review sent. The student has been notified.</Text></View>}
            <Btn title={data.status === 'reviewed' ? 'Update review' : 'Send review'} Icon={Send} kind="primary" busy={busy} disabled={!allScored} onPress={submit} />
          </View>
        </>
      )}
    </View>
  );
}

function MentorReviews({ onCountChange }: { onCountChange: (n: number) => void }) {
  const { c, card } = useStyles();
  const [items, setItems] = useState<any[] | null>(null);
  const [error, setError] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const load = useCallback(() => {
    apiClient.get('/api/mock-interviews/review-queue').then(({ data: d }) => {
      setItems(d.data); setError('');
      onCountChange((d.data || []).filter((x: any) => x.status === 'submitted').length);
    }).catch((e) => { setError(errMsg(e)); setItems((x) => x || []); });
  }, [onCountChange]);
  useEffect(() => { load(); }, [load]);

  if (openId) return <ReviewForm id={openId} onBack={() => { setOpenId(null); load(); }} onSaved={load} />;
  if (!items) return <ActivityIndicator color={GREEN} />;
  return (
    <View style={{ gap: Spacing.sm }}>
      {!!error && <Text style={{ color: '#dc2626', fontSize: FontSize.xs }}>{error}</Text>}
      {items.length === 0 ? <Empty Icon={ClipboardCheck} title="No mock interviews to review" text="When an assigned student sends a recorded interview it appears here." /> : items.map((it) => (
        <TouchableOpacity key={it.id} onPress={() => setOpenId(it.id)} style={[...card, { flexDirection: 'row', alignItems: 'center' }]}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={{ color: c.text, fontWeight: FontWeight.bold, fontSize: FontSize.sm }}>{it.student?.name} · {it.category}</Text>
            <Text style={{ color: c.muted, fontSize: FontSize.xs }}>{it.answers} answers · {fmtDate(it.submittedAt)}</Text>
          </View>
          {it.status === 'reviewed'
            ? <Text style={{ color: scoreColor(it.overallScore), fontWeight: FontWeight.extrabold }}>{it.overallScore}%</Text>
            : <View style={[styles.badge, { backgroundColor: '#fffbeb' }]}><Text style={{ color: '#b45309', fontSize: 11, fontWeight: FontWeight.bold }}>Needs review</Text></View>}
          <ChevronRight size={16} color={c.muted} />
        </TouchableOpacity>
      ))}
    </View>
  );
}

function Empty({ Icon, title, text }: { Icon: any; title: string; text: string }) {
  const { c, card } = useStyles();
  return (
    <View style={[...card, { alignItems: 'center' }]}>
      <Icon size={28} color={c.muted} />
      <Text style={{ color: c.text, fontWeight: FontWeight.bold }}>{title}</Text>
      <Text style={{ color: c.muted, fontSize: FontSize.xs, textAlign: 'center' }}>{text}</Text>
    </View>
  );
}

export function MentorPortalScreen() {
  const { c, card } = useStyles();
  const [sessions, setSessions] = useState<any[] | null>(null);
  const [students, setStudents] = useState<any[]>([]);
  const [tab, setTab] = useState<TabId>('requests');
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [reviewCount, setReviewCount] = useState(0);

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      const w = await fetchMentorWorkspace();
      setSessions(w.sessions); setStudents(w.students); setError('');
      apiClient.get('/api/mock-interviews/review-queue')
        .then(({ data: d }) => setReviewCount((d.data || []).filter((x: any) => x.status === 'submitted').length)).catch(() => {});
    } catch (e) { setError(errMsg(e)); setSessions((x) => x || []); }
    finally { setRefreshing(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const groups = useMemo(() => {
    const list = sessions || [];
    const byTime = (a: any, b: any) => +new Date(a.scheduledAt) - +new Date(b.scheduledAt);
    return {
      requests: list.filter((s) => s.status === 'requested').sort(byTime),
      upcoming: list.filter((s) => s.status === 'upcoming').sort(byTime),
      history: list.filter((s) => !['requested', 'upcoming'].includes(s.status)),
    };
  }, [sessions]);

  const stats: { id: TabId; label: string; value: number; Icon: any }[] = [
    { id: 'requests', label: 'New requests', value: groups.requests.length, Icon: Inbox },
    { id: 'upcoming', label: 'Scheduled', value: groups.upcoming.length, Icon: CalendarClock },
    { id: 'history', label: 'Completed', value: (sessions || []).filter((s) => s.status === 'completed').length, Icon: CheckCircle2 },
    { id: 'students', label: 'My students', value: students.length, Icon: Users },
  ];
  const tabs: { id: TabId; label: string; Icon: any; count?: number }[] = [
    { id: 'requests', label: 'Requests', Icon: Inbox, count: groups.requests.length },
    { id: 'upcoming', label: 'Scheduled', Icon: CalendarClock, count: groups.upcoming.length },
    { id: 'reviews', label: 'Interview reviews', Icon: ClipboardCheck, count: reviewCount },
    { id: 'students', label: 'Students', Icon: Users, count: students.length },
    { id: 'history', label: 'History', Icon: History },
  ];
  const onDone = () => { void load(); };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.bg }} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load()} tintColor={GREEN} />}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={{ color: c.text, fontSize: FontSize['2xl'], fontWeight: FontWeight.extrabold }}>Mentor workspace</Text>
          <Text style={{ color: c.muted, fontSize: FontSize.sm, lineHeight: 20 }}>Answer session requests and score mock interviews from the students assigned to you.</Text>
        </View>
        <Btn title="Refresh" Icon={RefreshCw} busy={refreshing} onPress={() => void load()} />
      </View>

      <View style={styles.grid}>
        {stats.map(({ id, label, value, Icon }) => (
          <TouchableOpacity key={id} onPress={() => setTab(id)} style={[...card, styles.stat]}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Text style={{ color: c.muted, fontSize: FontSize.xs }}>{label}</Text><Icon size={15} color={c.muted} /></View>
            <Text style={{ color: c.text, fontSize: FontSize['2xl'], fontWeight: FontWeight.bold }}>{sessions ? value : '–'}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {!!error && <View style={styles.inline}><AlertCircle size={14} color="#dc2626" /><Text style={{ color: '#dc2626', fontSize: FontSize.sm, flex: 1 }}>{error}</Text></View>}

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }} accessibilityRole="tablist">
        {tabs.map(({ id, label, Icon, count }) => {
          const on = tab === id;
          return (
            <TouchableOpacity key={id} onPress={() => setTab(id)} accessibilityRole="tab" accessibilityState={{ selected: on }}
              style={[styles.tab, { borderColor: on ? GREEN : c.border, backgroundColor: on ? 'rgba(16,185,129,0.1)' : c.surface }]}>
              <Icon size={14} color={on ? GREEN : c.muted} strokeWidth={1.75} />
              <Text style={{ color: on ? GREEN : c.muted, fontSize: FontSize.xs, fontWeight: FontWeight.semibold }}>{label}</Text>
              {!!count && <View style={styles.count}><Text style={{ color: '#fff', fontSize: 10, fontWeight: FontWeight.bold }}>{count}</Text></View>}
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {tab === 'reviews' ? (
        <MentorReviews onCountChange={setReviewCount} />
      ) : !sessions ? (
        <ActivityIndicator color={GREEN} />
      ) : tab === 'requests' ? (
        groups.requests.length === 0 ? <Empty Icon={Inbox} title="No new requests" text="When an assigned student asks for a session it appears here." />
          : groups.requests.map((s) => <SessionCard key={s.id} s={s}><RequestActions s={s} onDone={onDone} onError={setError} /></SessionCard>)
      ) : tab === 'upcoming' ? (
        groups.upcoming.length === 0 ? <Empty Icon={CalendarClock} title="No scheduled sessions" text="Accepted requests appear here." />
          : groups.upcoming.map((s) => <SessionCard key={s.id} s={s}><UpcomingActions s={s} onDone={onDone} onError={setError} /></SessionCard>)
      ) : tab === 'students' ? (
        students.length === 0 ? <Empty Icon={Users} title="No students assigned yet" text="An admin assigns students to you from the admin portal." />
          : students.map((st) => (
            <View key={st.id} style={[...card, { flexDirection: 'row', alignItems: 'center' }]}>
              <View style={styles.avatar}><Text style={{ color: GREEN, fontWeight: FontWeight.bold }}>{String(st.name || '?').charAt(0).toUpperCase()}</Text></View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: c.text, fontWeight: FontWeight.semibold }}>{st.name}</Text>
                <Text style={{ color: c.muted, fontSize: FontSize.xs }}>{[st.level, st.stream, st.city].filter(Boolean).join(' · ') || st.email}</Text>
              </View>
              <Text style={{ color: c.muted, fontSize: 11 }}>{st.completedSessions} completed</Text>
            </View>
          ))
      ) : (
        groups.history.length === 0 ? <Empty Icon={History} title="No past sessions yet" text="Completed, declined and cancelled sessions appear here." />
          : groups.history.map((s) => <SessionCard key={s.id} s={s} />)
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.lg, paddingBottom: 60, gap: Spacing.md },
  card: { borderRadius: Radius['2xl'], borderWidth: 1, padding: Spacing.md, gap: Spacing.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  stat: { width: '48%', flexGrow: 1 },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  btn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: Radius.lg },
  form: { borderRadius: Radius.xl, padding: Spacing.md, gap: Spacing.sm },
  input: { borderWidth: 1, borderRadius: Radius.lg, paddingHorizontal: Spacing.md, paddingVertical: 10, fontSize: FontSize.sm },
  tab: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: Radius.xl, borderWidth: 1 },
  count: { minWidth: 18, paddingHorizontal: 5, borderRadius: 999, backgroundColor: GREEN, alignItems: 'center' },
  avatar: { width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(16,185,129,0.12)', alignItems: 'center', justifyContent: 'center', marginRight: 8 },
  score: { width: 34, height: 34, borderRadius: Radius.md, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
});
