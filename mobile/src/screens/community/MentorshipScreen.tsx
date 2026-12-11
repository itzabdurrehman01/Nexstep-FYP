/**
 * Mentorship — the mobile version of the website's tabs/MentorshipTab.jsx:
 * your mentor(s) with "Request session or interview" (kind, topic, date & time, length, message),
 * and "Your sessions" with Join / Cancel. Refreshes like the website.
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, ActivityIndicator, Linking, Platform, Image } from 'react-native';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { UserRound, CalendarPlus, Clock, Video, AlertCircle, CheckCircle2, X, Briefcase, Inbox } from 'lucide-react-native';
import { useTheme } from '../../context/ThemeContext';
import { FontSize, FontWeight, Radius, Spacing, Fonts } from '../../utils/theme';
import { SelectField } from '../../components/SelectField';
import { cancelMentorshipRequest, fetchMentorSessions, fetchMyMentors, requestMentorship } from '../../api/features';
import { useLiveRefresh } from '../../utils/liveData';

const GREEN = '#0f7a58';
const fmt = (iso?: string) => (iso ? new Date(iso).toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '');
const STATUS: Record<string, { label: string; bg: string; fg: string }> = {
  requested: { label: 'Waiting for mentor', bg: '#fcf6ea', fg: '#a96c15' },
  upcoming: { label: 'Confirmed', bg: '#ecfdf5', fg: '#0d6349' },
  completed: { label: 'Completed', bg: '#efe8db', fg: '#334155' },
  declined: { label: 'Declined', bg: '#fbf0ec', fg: '#7f3829' },
  cancelled: { label: 'Cancelled', bg: '#fbf0ec', fg: '#7f3829' },
  no_show: { label: 'Missed', bg: '#fbf0ec', fg: '#7f3829' },
};
const REQUEST_KINDS = [
  { id: 'session', label: 'Career session', hint: 'Subject choice, university, or career plan' },
  { id: 'interview', label: 'Interview prep', hint: 'Admission or job interview practice' },
  { id: 'mock_interview', label: 'Mock interview', hint: 'A full practice interview with feedback' },
];
const errText = (e: any) => e?.response?.data?.error || e?.message || 'Something went wrong.';

function RequestForm({ mentor, onSent, onCancel, c }: { mentor: any; onSent: () => void; onCancel: () => void; c: any }) {
  const [kind, setKind] = useState('session');
  const [topic, setTopic] = useState('');
  const [when, setWhen] = useState<Date | null>(null);
  const [minutes, setMinutes] = useState(60);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [iosPicker, setIosPicker] = useState(false);
  const minDate = () => new Date(Date.now() + 60 * 60 * 1000);

  const pickWhen = () => {
    if (Platform.OS !== 'android') { setIosPicker(true); return; }
    const base = when || minDate();
    DateTimePickerAndroid.open({
      value: base, mode: 'date', minimumDate: minDate(),
      onChange: (ev, date) => {
        if (ev.type !== 'set' || !date) return;
        DateTimePickerAndroid.open({
          value: date, mode: 'time',
          onChange: (ev2, time) => {
            if (ev2.type !== 'set' || !time) return;
            const d = new Date(date);
            d.setHours(time.getHours(), time.getMinutes(), 0, 0);
            setWhen(d);
          },
        });
      },
    });
  };

  const submit = async () => {
    // Same rules as the website's required fields and min date/time.
    if (!topic.trim()) { setError('Write what you want to discuss.'); return; }
    if (!when) { setError('Choose a preferred date & time.'); return; }
    if (when.getTime() < Date.now() + 55 * 60 * 1000) { setError('Choose a time at least one hour from now.'); return; }
    setBusy(true); setError('');
    try {
      await requestMentorship({ mentorId: mentor.id, kind, topic: topic.trim(), preferredAt: when.toISOString(), durationMinutes: minutes, message });
      onSent();
    } catch (e) { setError(errText(e)); } finally { setBusy(false); }
  };

  const input = [styles.input, { borderColor: c.border, backgroundColor: c.bg, color: c.text }];
  return (
    <View style={[styles.form, { borderColor: c.border }]}>
      <Text style={[styles.label, { color: c.muted }]}>What do you want to request?</Text>
      {REQUEST_KINDS.map((k) => {
        const on = kind === k.id;
        return (
          <TouchableOpacity key={k.id} onPress={() => setKind(k.id)} accessibilityState={{ selected: on }}
            style={[styles.kind, { borderColor: on ? '#179068' : c.border, backgroundColor: on ? '#ecfdf5' : 'transparent' }]}>
            <Text style={{ color: on ? '#0e4f3c' : c.text, fontSize: FontSize.xs, fontWeight: FontWeight.semibold }}>{k.label}</Text>
            <Text style={{ color: '#5d6a63', fontSize: FontSize.xs, marginTop: 2 }}>{k.hint}</Text>
          </TouchableOpacity>
        );
      })}
      <View style={{ gap: 4 }}>
        <Text style={[styles.label, { color: c.muted }]}>What do you want to discuss?</Text>
        <TextInput value={topic} onChangeText={setTopic} maxLength={300} placeholder="e.g. Choosing between Pre-Medical and ICS" placeholderTextColor={c.muted} style={input} />
      </View>
      <View style={{ gap: 4 }}>
        <Text style={[styles.label, { color: c.muted }]}>Preferred date & time</Text>
        <TouchableOpacity onPress={pickWhen} accessibilityRole="button" accessibilityLabel="Preferred date & time" style={[input, { justifyContent: 'center' }]}>
          <Text style={{ color: when ? c.text : c.muted, fontSize: FontSize.sm }}>{when ? fmt(when.toISOString()) : 'Choose date and time'}</Text>
        </TouchableOpacity>
        {iosPicker && (
          <DateTimePicker value={when || minDate()} mode="datetime" minimumDate={minDate()}
            onChange={(_, d) => { if (d) setWhen(d); }} />
        )}
      </View>
      <SelectField label="Length" value={String(minutes)} onChange={(v) => setMinutes(Number(v))} options={[30, 45, 60, 90].map((m) => ({ value: String(m), label: `${m} minutes` }))} />
      <View style={{ gap: 4 }}>
        <Text style={[styles.label, { color: c.muted }]}>Message (optional)</Text>
        <TextInput value={message} onChangeText={setMessage} maxLength={1000} multiline textAlignVertical="top" style={[input, { minHeight: 76 }]} />
      </View>
      {!!error && <Text accessibilityRole="alert" style={{ color: '#9c4430', fontSize: FontSize.sm }}>{error}</Text>}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <TouchableOpacity onPress={submit} disabled={busy} style={[styles.btn, { backgroundColor: GREEN }, busy && { opacity: 0.6 }]}>
          {busy && <ActivityIndicator size="small" color="#fff" />}
          <Text style={{ color: '#fff', fontSize: FontSize.sm, fontWeight: FontWeight.semibold }}>Send request</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={onCancel} style={styles.btn}><Text style={{ color: c.muted, fontSize: FontSize.sm }}>Cancel</Text></TouchableOpacity>
      </View>
    </View>
  );
}

export function MentorshipScreen() {
  const { colors: c } = useTheme();
  const [mentors, setMentors] = useState<any[] | null>(null);
  const [sessions, setSessions] = useState<any[]>([]);
  const [requesting, setRequesting] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const [m, s] = await Promise.all([fetchMyMentors(), fetchMentorSessions()]);
      setMentors(m); setSessions(s); setError('');
    } catch (e) { setError(errText(e)); setMentors((x) => x || []); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  useLiveRefresh(load);

  const cancel = async (s: any) => {
    try { await cancelMentorshipRequest(s.id); setNotice('Request cancelled.'); load(); } catch (e) { setError(errText(e)); }
  };

  const active = useMemo(() => sessions.filter((s) => ['requested', 'upcoming'].includes(s.status))
    .sort((a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime()), [sessions]);
  const past = useMemo(() => sessions.filter((s) => !['requested', 'upcoming'].includes(s.status)), [sessions]);

  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.bg }} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View>
        <Text style={{ color: c.text, fontFamily: Fonts.display, fontSize: FontSize['2xl'], fontWeight: FontWeight.semibold }}>Mentorship</Text>
        <Text style={{ color: c.muted, fontSize: FontSize.sm, marginTop: 4 }}>Request a career session, interview prep, or a mock interview with a mentor.</Text>
      </View>

      {!!error && (
        <View style={[styles.banner, { backgroundColor: '#fbf0ec' }]} accessibilityRole="alert">
          <AlertCircle size={16} color="#7f3829" style={{ marginTop: 2 }} /><Text style={{ flex: 1, color: '#7f3829', fontSize: FontSize.sm }}>{error}</Text>
        </View>
      )}
      {!!notice && (
        <View style={[styles.banner, { backgroundColor: '#ecfdf5' }]}>
          <CheckCircle2 size={16} color="#0e4f3c" style={{ marginTop: 2 }} /><Text style={{ flex: 1, color: '#0e4f3c', fontSize: FontSize.sm }}>{notice}</Text>
        </View>
      )}

      <View style={{ gap: Spacing.sm }}>
        <Text style={[styles.h2, { color: c.text }]}>Your mentor</Text>
        {!mentors ? (
          <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8, paddingVertical: 40 }}>
            <ActivityIndicator size="small" color={c.muted} /><Text style={{ color: c.muted, fontSize: FontSize.sm }}>Loading…</Text>
          </View>
        ) : mentors.length === 0 ? (
          <View style={[styles.empty, { borderColor: c.border }]}>
            <UserRound size={32} color={c.muted} />
            <Text style={{ color: c.text, fontSize: FontSize.sm, fontWeight: FontWeight.semibold, marginTop: 8 }}>No mentors available yet</Text>
            <Text style={{ color: c.muted, fontSize: FontSize.xs, marginTop: 4, textAlign: 'center' }}>Ask your admin to add mentors, then you can request a session or interview here.</Text>
          </View>
        ) : mentors.map((m) => (
          <View key={m.id} style={[styles.card, { borderColor: c.border, backgroundColor: c.surface }]}>
            <View style={{ flexDirection: 'row', gap: Spacing.sm, alignItems: 'flex-start' }}>
              <View style={styles.avatar}>
                {m.avatarUrl ? <Image source={{ uri: m.avatarUrl }} style={{ width: 48, height: 48 }} />
                  : <Text style={{ color: '#0d6349', fontSize: FontSize.base, fontWeight: FontWeight.semibold }}>{String(m.name || '?').charAt(0).toUpperCase()}</Text>}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: c.text, fontSize: FontSize.base, fontWeight: FontWeight.semibold }}>{m.name}</Text>
                {!!m.headline && <Text style={{ color: c.muted, fontSize: FontSize.sm }}>{m.headline}</Text>}
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 }}>
                  <Briefcase size={13} color="#5d6a63" />
                  <Text style={{ color: '#5d6a63', fontSize: FontSize.xs }}>
                    {[m.organization, m.yearsExperience != null ? `${m.yearsExperience} years experience` : null].filter(Boolean).join(' · ') || 'Mentor'}
                  </Text>
                </View>
              </View>
            </View>
            {m.expertise?.length > 0 && (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {m.expertise.map((e: string) => <Text key={e} style={[styles.tag, { backgroundColor: c.surface2, color: c.text }]}>{e}</Text>)}
              </View>
            )}
            {!!(m.availability || m.sessionMode) && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <Clock size={13} color="#5d6a63" /><Text style={{ color: '#5d6a63', fontSize: FontSize.xs }}>{[m.availability, m.sessionMode].filter(Boolean).join(' · ')}</Text>
              </View>
            )}
            {requesting === m.id ? (
              <RequestForm mentor={m} c={c} onCancel={() => setRequesting(null)}
                onSent={() => { setRequesting(null); setNotice('Request sent. Your mentor will accept or suggest another time.'); load(); }} />
            ) : (
              <TouchableOpacity onPress={() => { setRequesting(m.id); setNotice(''); }} style={[styles.btn, { backgroundColor: GREEN, alignSelf: 'flex-start' }]}>
                <CalendarPlus size={16} color="#fff" /><Text style={{ color: '#fff', fontSize: FontSize.sm, fontWeight: FontWeight.semibold }}>Request session or interview</Text>
              </TouchableOpacity>
            )}
          </View>
        ))}
      </View>

      <View style={{ gap: Spacing.sm }}>
        <Text style={[styles.h2, { color: c.text }]}>Your sessions</Text>
        {active.length === 0 && past.length === 0 ? (
          <View style={[styles.empty, { borderColor: c.border, paddingVertical: 40 }]}>
            <Inbox size={32} color={c.muted} />
            <Text style={{ color: c.muted, fontSize: FontSize.sm, marginTop: 8 }}>No session requests yet.</Text>
          </View>
        ) : (
          <View style={[styles.card, { padding: 0, gap: 0, borderColor: c.border, backgroundColor: c.surface }]}>
            {[...active, ...past].map((s, i) => {
              const st = STATUS[s.status] || STATUS.completed;
              return (
                <View key={s.id} style={[{ padding: Spacing.md, gap: 6 }, i > 0 && { borderTopWidth: 1, borderTopColor: c.border }]}>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
                    <Text style={{ color: c.text, fontSize: FontSize.sm, fontWeight: FontWeight.medium }}>{s.topic}</Text>
                    <Text style={[styles.tag, { backgroundColor: st.bg, color: st.fg }]}>{st.label}</Text>
                  </View>
                  <Text style={{ color: '#5d6a63', fontSize: FontSize.xs }}>{s.mentor?.name} · {fmt(s.scheduledAt)} · {s.durationMinutes} min</Text>
                  {!!s.mentorResponse && <Text style={{ color: c.muted, fontSize: FontSize.xs }}>Mentor: {s.mentorResponse}</Text>}
                  {s.status === 'completed' && !!s.notes && <Text style={{ color: c.muted, fontSize: FontSize.xs }}>Notes: {s.notes}</Text>}
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    {s.status === 'upcoming' && !!s.meetingLink && (
                      <TouchableOpacity onPress={() => Linking.openURL(s.meetingLink)} style={[styles.btn, { backgroundColor: GREEN }]}>
                        <Video size={16} color="#fff" /><Text style={{ color: '#fff', fontSize: FontSize.sm, fontWeight: FontWeight.semibold }}>Join</Text>
                      </TouchableOpacity>
                    )}
                    {['requested', 'upcoming'].includes(s.status) && (
                      <TouchableOpacity onPress={() => cancel(s)} style={styles.btn}>
                        <X size={16} color="#9c4430" /><Text style={{ color: '#9c4430', fontSize: FontSize.sm }}>Cancel</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.lg, paddingBottom: 60, gap: Spacing.lg },
  h2: { fontSize: FontSize.sm, fontWeight: FontWeight.semibold },
  banner: { flexDirection: 'row', gap: 8, borderRadius: Radius.xl, paddingHorizontal: Spacing.md, paddingVertical: 10 },
  empty: { borderWidth: 1, borderStyle: 'dashed', borderRadius: Radius['2xl'], paddingVertical: 48, paddingHorizontal: Spacing.lg, alignItems: 'center' },
  card: { borderWidth: 1, borderRadius: Radius['2xl'], padding: Spacing.lg, gap: Spacing.sm },
  avatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#ecfdf5', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  tag: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: Radius.md, fontSize: FontSize.xs, fontWeight: FontWeight.medium, overflow: 'hidden' },
  form: { borderWidth: 1, borderRadius: Radius.xl, padding: Spacing.md, gap: Spacing.sm },
  label: { fontSize: FontSize.xs, fontWeight: FontWeight.medium },
  kind: { borderWidth: 1, borderRadius: Radius.xl, paddingHorizontal: 12, paddingVertical: 8 },
  input: { minHeight: 40, borderWidth: 1, borderRadius: Radius.xl, paddingHorizontal: 12, paddingVertical: 8, fontSize: FontSize.sm },
  btn: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 38, paddingHorizontal: 14, borderRadius: Radius.xl },
});
