/**
 * Calendar & alerts — same features, wording and data as the website's CalendarNotifTab.jsx:
 * user alerts (create / edit / mark done / delete), a month calendar with alerts and
 * mentor sessions, and the notification inbox. Phone alerts come from LiveAlertsWatcher.
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, RefreshControl, TextInput } from 'react-native';
import {
  Award, Bell, BellRing, BookOpen, CalendarDays, Check, ChevronLeft, ChevronRight, Clock, FileText,
  Plus, Repeat, School, Sparkles, Trash2, Users, X,
} from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import { useTheme } from '../../context/ThemeContext';
import { Colors, FontSize, FontWeight, Radius, Spacing, Fonts } from '../../utils/theme';
import { createAlert, deleteAlert, fetchAlertsAndNotifications, fetchProfile, markAllNotificationsRead, updateAlert } from '../../api/careers';
import { fetchMentorSessions } from '../../api/features';
import { apiClient } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { getAppRole } from '../../config/access';
import { useLiveRefresh } from '../../utils/liveData';

const TYPES: { id: string; label: string; icon: LucideIcon; placeholder: string }[] = [
  { id: 'exam', label: 'Exam / test', icon: FileText, placeholder: 'e.g. MDCAT exam, Class 10 Physics paper' },
  { id: 'deadline', label: 'Deadline', icon: Clock, placeholder: 'e.g. Submit admission form' },
  { id: 'admission', label: 'Admission', icon: School, placeholder: 'e.g. NUST admissions open' },
  { id: 'scholarship', label: 'Scholarship', icon: Award, placeholder: 'e.g. Need-based scholarship last date' },
  { id: 'session', label: 'Mentor session', icon: Users, placeholder: 'e.g. Session with my mentor' },
  { id: 'study', label: 'Study reminder', icon: BookOpen, placeholder: 'e.g. Revise Chemistry chapter 4' },
  { id: 'custom', label: 'Other', icon: Sparkles, placeholder: 'e.g. Collect domicile certificate' },
];
const TYPE_BY_ID = Object.fromEntries(TYPES.map((t) => [t.id, t]));
/** No admissions before Class 10 (same rule as the website). */
const typesForLevel = (level?: string | null) => (level === 'class8' || level === 'class9' ? TYPES.filter((t) => t.id !== 'admission') : TYPES);
const REMIND: [number, string][] = [
  [0, 'At the time'], [15, '15 minutes before'], [30, '30 minutes before'], [60, '1 hour before'], [180, '3 hours before'],
  [1440, '1 day before'], [2880, '2 days before'], [10080, '1 week before'],
];
const REPEAT: [string, string][] = [['none', 'Only once'], ['daily', 'Every day'], ['weekly', 'Every week'], ['monthly', 'Every month']];

const pad = (n: number) => String(n).padStart(2, '0');
const dateText = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const timeText = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const fmt = (iso: string) => new Date(iso).toLocaleString('en-US', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
const sameDay = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

/** "2026-12-25" + "14:30" → Date, or null when either part is not a real date/time. */
function parseWhen(day: string, time: string): Date | null {
  const d = day.trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  const t = time.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!d || !t) return null;
  const when = new Date(Number(d[1]), Number(d[2]) - 1, Number(d[3]), Number(t[1]), Number(t[2]), 0, 0);
  if (when.getMonth() !== Number(d[2]) - 1 || when.getDate() !== Number(d[3]) || Number(t[1]) > 23) return null;
  return when;
}

function AlertForm({ initial, level, onSaved, onCancel }: { initial: any | null; level: string | null; onSaved: () => void; onCancel: () => void }) {
  const { colors: c } = useTheme();
  const [start] = useState(() => {
    if (initial) return new Date(initial.alertAt);
    const d = new Date(); d.setDate(d.getDate() + 1); d.setMinutes(0, 0, 0); return d;
  });
  const [type, setType] = useState<string>(initial?.type || '');
  const [title, setTitle] = useState<string>(initial?.title || '');
  const [day, setDay] = useState(dateText(start));
  const [time, setTime] = useState(timeText(start));
  const [remind, setRemind] = useState<number>(initial?.remindBeforeMinutes ?? 60);
  const [repeat, setRepeat] = useState<string>(initial?.repeat || 'none');
  const [note, setNote] = useState<string>(initial?.note || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async () => {
    if (!type) { setError('Choose what kind of alert you need.'); return; }
    if (!title.trim()) { setError('Add a title for this alert.'); return; }
    const when = parseWhen(day, time);
    if (!when) { setError('Enter the date as YYYY-MM-DD and the time as HH:MM (24-hour).'); return; }
    setBusy(true); setError('');
    try {
      const body = { type, title: title.trim(), alertAt: when.toISOString(), remindBeforeMinutes: remind, repeat, note: note.trim() };
      if (initial) await updateAlert(initial.id, { ...body, status: 'active' });
      else await createAlert(body);
      onSaved();
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Something went wrong.');
    } finally { setBusy(false); }
  };

  const input = [styles.input, { borderColor: c.border, color: c.text, backgroundColor: c.surface }];
  const chip = (on: boolean) => [styles.chip, { borderColor: on ? Colors.primary : c.border, backgroundColor: on ? Colors.primary + '18' : 'transparent' }];

  return (
    <View style={{ gap: Spacing.sm }}>
      <Text style={[styles.label, { color: c.text }]}>What kind of alert do you need?</Text>
      <View style={styles.wrap}>
        {typesForLevel(level).map((t) => (
          <TouchableOpacity key={t.id} onPress={() => { setType(t.id); setError(''); }} style={chip(type === t.id)} accessibilityState={{ selected: type === t.id }}>
            <t.icon size={15} color={type === t.id ? Colors.primary : c.muted} />
            <Text style={{ color: type === t.id ? Colors.primary : c.text, fontSize: FontSize.xs, fontWeight: FontWeight.semibold }}>{t.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {!!type && (
        <>
          <Text style={[styles.label, { color: c.text }]}>Title</Text>
          <TextInput value={title} onChangeText={setTitle} maxLength={200} placeholder={TYPE_BY_ID[type].placeholder} placeholderTextColor={c.muted} style={input} />
          <View style={{ flexDirection: 'row', gap: Spacing.sm }}>
            <View style={{ flex: 3 }}>
              <Text style={[styles.label, { color: c.text }]}>Date</Text>
              <TextInput value={day} onChangeText={setDay} placeholder="YYYY-MM-DD" placeholderTextColor={c.muted} keyboardType="numbers-and-punctuation" style={input} />
            </View>
            <View style={{ flex: 2 }}>
              <Text style={[styles.label, { color: c.text }]}>Time</Text>
              <TextInput value={time} onChangeText={setTime} placeholder="HH:MM" placeholderTextColor={c.muted} keyboardType="numbers-and-punctuation" style={input} />
            </View>
          </View>
          <Text style={[styles.label, { color: c.text }]}>Remind me</Text>
          <View style={styles.wrap}>
            {REMIND.map(([v, l]) => (
              <TouchableOpacity key={v} onPress={() => setRemind(v)} style={chip(remind === v)}>
                <Text style={{ color: remind === v ? Colors.primary : c.text, fontSize: FontSize.xs }}>{l}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <Text style={[styles.label, { color: c.text }]}>Repeat</Text>
          <View style={styles.wrap}>
            {REPEAT.map(([v, l]) => (
              <TouchableOpacity key={v} onPress={() => setRepeat(v)} style={chip(repeat === v)}>
                <Text style={{ color: repeat === v ? Colors.primary : c.text, fontSize: FontSize.xs }}>{l}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <Text style={[styles.label, { color: c.text }]}>Note (optional)</Text>
          <TextInput value={note} onChangeText={setNote} maxLength={1000} placeholder="e.g. Bring CNIC copy and 2 photos" placeholderTextColor={c.muted} style={input} />
        </>
      )}

      {!!error && <Text style={{ color: Colors.danger, fontSize: FontSize.sm }} accessibilityLiveRegion="polite">{error}</Text>}
      <View style={{ flexDirection: 'row', gap: Spacing.sm }}>
        <TouchableOpacity disabled={busy || !type} onPress={() => void submit()} style={[styles.solid, { opacity: busy || !type ? 0.5 : 1 }]}>
          {busy ? <ActivityIndicator color="#fff" size="small" /> : <Text style={styles.solidText}>{initial ? 'Save changes' : 'Create alert'}</Text>}
        </TouchableOpacity>
        <TouchableOpacity onPress={onCancel} style={[styles.ghost]}><Text style={{ color: c.muted, fontWeight: FontWeight.semibold }}>Cancel</Text></TouchableOpacity>
      </View>
    </View>
  );
}

function MonthCalendar({ items }: { items: { key: string; kind: string; title: string; at: string; sub?: string }[] }) {
  const { colors: c } = useTheme();
  const [cursor, setCursor] = useState(() => { const d = new Date(); d.setDate(1); return d; });
  const [selected, setSelected] = useState(new Date());
  const days = useMemo(() => {
    const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
    const start = new Date(first); start.setDate(1 - first.getDay());
    return Array.from({ length: 42 }, (_, i) => { const d = new Date(start); d.setDate(start.getDate() + i); return d; });
  }, [cursor]);
  const onDay = (d: Date) => items.filter((it) => sameDay(new Date(it.at), d));
  const today = new Date();
  const dayItems = onDay(selected);

  return (
    <View style={{ gap: Spacing.md }}>
      <View style={[styles.panel, { backgroundColor: c.surface, borderColor: c.border }]}>
        <View style={styles.rowBetween}>
          <TouchableOpacity accessibilityLabel="Previous month" onPress={() => setCursor((x) => new Date(x.getFullYear(), x.getMonth() - 1, 1))} style={{ padding: 6 }}><ChevronLeft size={18} color={c.text} /></TouchableOpacity>
          <Text style={{ color: c.text, fontWeight: FontWeight.semibold }}>{cursor.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</Text>
          <TouchableOpacity accessibilityLabel="Next month" onPress={() => setCursor((x) => new Date(x.getFullYear(), x.getMonth() + 1, 1))} style={{ padding: 6 }}><ChevronRight size={18} color={c.text} /></TouchableOpacity>
        </View>
        <View style={styles.week}>
          {Array.from({ length: 7 }, (_, i) => new Date(2023, 0, 1 + i).toLocaleDateString('en-US', { weekday: 'short' })).map((d) => (
            <Text key={d} style={[styles.cell, { color: c.muted, fontSize: 11 }]}>{d}</Text>
          ))}
        </View>
        <View style={styles.grid}>
          {days.map((d) => {
            const its = onDay(d);
            const inMonth = d.getMonth() === cursor.getMonth();
            const isSel = sameDay(d, selected);
            const isToday = sameDay(d, today);
            return (
              <TouchableOpacity key={d.toISOString()} onPress={() => setSelected(d)} style={[styles.day, isSel ? { backgroundColor: Colors.primary } : isToday ? { backgroundColor: Colors.primary + '18' } : null]}>
                <Text style={{ fontSize: FontSize.xs, color: isSel ? '#fff' : inMonth ? c.text : c.border }}>{d.getDate()}</Text>
                {its.length > 0 && (
                  <View style={{ flexDirection: 'row', gap: 2 }}>
                    {its.slice(0, 3).map((it, i) => <View key={i} style={[styles.dot, { backgroundColor: isSel ? '#fff' : it.kind === 'session' ? '#3f6f65' : '#e3a03a' }]} />)}
                  </View>
                )}
              </TouchableOpacity>
            );
          })}
        </View>
        <View style={{ flexDirection: 'row', gap: Spacing.lg, marginTop: Spacing.sm }}>
          <View style={styles.legend}><View style={[styles.dot, { backgroundColor: '#e3a03a' }]} /><Text style={{ color: c.muted, fontSize: 11 }}>Your alerts</Text></View>
          <View style={styles.legend}><View style={[styles.dot, { backgroundColor: '#3f6f65' }]} /><Text style={{ color: c.muted, fontSize: 11 }}>Mentor sessions</Text></View>
        </View>
      </View>
      <View style={[styles.panel, { backgroundColor: c.surface, borderColor: c.border }]}>
        <Text style={{ color: c.text, fontWeight: FontWeight.semibold, marginBottom: Spacing.sm }}>{selected.toLocaleDateString('en-US', { weekday: 'long', day: 'numeric', month: 'long' })}</Text>
        {dayItems.length === 0 ? <Text style={{ color: c.muted, fontSize: FontSize.sm }}>Nothing on this day.</Text> : dayItems.map((it) => (
          <View key={it.key} style={[styles.dayItem, { backgroundColor: c.surface2 }]}>
            <View style={[styles.dot, { width: 8, height: 8, marginTop: 6, backgroundColor: it.kind === 'session' ? '#3f6f65' : '#e3a03a' }]} />
            <View style={{ flex: 1 }}>
              <Text style={{ color: c.text, fontWeight: FontWeight.semibold, fontSize: FontSize.sm }}>{it.title}</Text>
              <Text style={{ color: c.muted, fontSize: FontSize.xs }}>{new Date(it.at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}{it.sub ? ` · ${it.sub}` : ''}</Text>
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

export function CalendarNotifScreen() {
  const { colors: c } = useTheme();
  const { user } = useAuth();
  const isMentor = getAppRole(user?.role || '') === 'MENTOR';
  const [tab, setTab] = useState<'alerts' | 'calendar' | 'inbox'>('alerts');
  const [alerts, setAlerts] = useState<any[] | null>(null);
  const [inbox, setInbox] = useState<any[]>([]);
  const [sessions, setSessions] = useState<any[]>([]);
  const [level, setLevel] = useState<string | null>(null);
  const [editing, setEditing] = useState<any | 'new' | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [loadedAt, setLoadedAt] = useState(() => new Date());

  const load = useCallback(async () => {
    try {
      const result = await fetchAlertsAndNotifications();
      setLoadedAt(new Date());
      setAlerts(result.alerts);
      setInbox(result.notifications);
      const sessionsRequest = isMentor
        ? apiClient.get('/api/mentorship/mentor/sessions').then(({ data }) => (Array.isArray(data?.data) ? data.data : []))
        : fetchMentorSessions();
      const [profile, mySessions] = await Promise.all([fetchProfile().catch(() => null), sessionsRequest.catch(() => [])]);
      setSessions(mySessions.filter((x: any) => x.status === 'upcoming'));
      setLevel(profile?.education?.level ?? null);
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Something went wrong.');
      setAlerts((x) => x || []);
    } finally { setRefreshing(false); }
  }, [isMentor]);
  useEffect(() => { void load(); }, [load]);
  useLiveRefresh(load);

  const remove = async (a: any) => {
    try { await deleteAlert(a.id); setNotice('Alert deleted.'); await load(); } catch (err: any) { setError(err?.response?.data?.error || 'Something went wrong.'); }
  };
  const markDone = async (a: any) => {
    try {
      await updateAlert(a.id, { type: a.type, title: a.title, note: a.note, alertAt: a.alertAt, remindBeforeMinutes: a.remindBeforeMinutes, repeat: a.repeat, status: 'done' });
      await load();
    } catch (err: any) { setError(err?.response?.data?.error || 'Something went wrong.'); }
  };
  const markAllRead = async () => {
    try { await markAllNotificationsRead(); await load(); } catch (err: any) { setError(err?.response?.data?.error || 'Something went wrong.'); }
  };

  const list = alerts || [];
  const upcoming = list.filter((a) => a.status === 'active' && (a.repeat !== 'none' || new Date(a.alertAt).getTime() >= loadedAt.getTime() - 3600 * 1000));
  const past = list.filter((a) => !upcoming.includes(a));
  const calendarItems = [
    ...list.filter((a) => a.status === 'active').map((a) => ({ key: `a-${a.id}`, kind: 'alert', title: a.title, at: a.alertAt, sub: TYPE_BY_ID[a.type]?.label })),
    ...sessions.map((s) => ({ key: `s-${s.id}`, kind: 'session', title: s.topic, at: s.scheduledAt, sub: isMentor ? s.student?.name : s.mentor?.name })),
  ];
  const unread = inbox.filter((n) => !n.is_read && !n.isRead).length;
  const tabs = [
    { id: 'alerts' as const, label: 'My alerts', icon: BellRing, count: upcoming.length },
    { id: 'calendar' as const, label: 'Calendar', icon: CalendarDays, count: 0 },
    { id: 'inbox' as const, label: 'Notifications', icon: Bell, count: unread },
  ];

  const AlertRow = ({ a }: { a: any }) => {
    const T = TYPE_BY_ID[a.type] || TYPE_BY_ID.custom;
    const remindLabel = REMIND.find(([v]) => v === a.remindBeforeMinutes)?.[1];
    return (
      <View style={[styles.alertRow, { borderColor: c.border }]}>
        <View style={styles.alertIcon}><T.icon size={18} color="#a96c15" /></View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ color: c.text, fontWeight: FontWeight.semibold, fontSize: FontSize.sm }}>{a.title} <Text style={{ color: c.muted, fontWeight: FontWeight.normal, fontSize: FontSize.xs }}>· {T.label}</Text></Text>
          <View style={styles.meta}><Clock size={12} color={c.muted} /><Text style={{ color: c.muted, fontSize: 11 }}>{fmt(a.alertAt)}</Text></View>
          {!!remindLabel && <View style={styles.meta}><Bell size={12} color={c.muted} /><Text style={{ color: c.muted, fontSize: 11 }}>{remindLabel}</Text></View>}
          {a.repeat !== 'none' && <View style={styles.meta}><Repeat size={12} color={c.muted} /><Text style={{ color: c.muted, fontSize: 11 }}>{REPEAT.find(([v]) => v === a.repeat)?.[1]}</Text></View>}
          {!!a.note && <Text style={{ color: c.text, fontSize: FontSize.xs }}>{a.note}</Text>}
          <View style={{ flexDirection: 'row', gap: Spacing.sm, marginTop: 6 }}>
            {a.status === 'active' && <TouchableOpacity onPress={() => { setEditing(a); setNotice(''); }} style={[styles.smallBtn, { borderColor: c.border }]}><Text style={{ color: c.text, fontSize: FontSize.xs, fontWeight: FontWeight.semibold }}>Edit</Text></TouchableOpacity>}
            {a.status === 'active' && <TouchableOpacity onPress={() => void markDone(a)} accessibilityLabel="Mark done" style={styles.iconBtn}><Check size={17} color={Colors.primaryHover} /></TouchableOpacity>}
            <TouchableOpacity onPress={() => void remove(a)} accessibilityLabel="Delete alert" style={styles.iconBtn}><Trash2 size={17} color={Colors.danger} /></TouchableOpacity>
          </View>
        </View>
      </View>
    );
  };

  return (
    <ScrollView style={{ backgroundColor: c.bg }} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void load(); }} tintColor={Colors.primary} />}>
      <Text style={[styles.title, { color: c.text }]}>Calendar & alerts</Text>
      <Text style={{ color: c.muted, fontSize: FontSize.sm, lineHeight: 20 }}>Create reminders for exams, deadlines, admissions or study time. When they are due, NexStep pops up an alert here and emails your Gmail.</Text>
      {!editing && (
        <TouchableOpacity onPress={() => { setEditing('new'); setTab('alerts'); setNotice(''); }} style={[styles.solid, { alignSelf: 'flex-start' }]}>
          <Plus size={16} color="#fff" /><Text style={styles.solidText}>New alert</Text>
        </TouchableOpacity>
      )}

      {!!error && <Text style={[styles.banner, { backgroundColor: '#fbf0ec', color: '#7f3829' }]}>{error}</Text>}
      {!!notice && <Text style={[styles.banner, { backgroundColor: '#ecfdf5', color: '#0e4f3c' }]}>{notice}</Text>}

      {editing && (
        <View style={[styles.panel, { backgroundColor: c.surface, borderColor: c.border }]}>
          <View style={[styles.rowBetween, { marginBottom: Spacing.sm }]}>
            <Text style={{ color: c.text, fontWeight: FontWeight.semibold }}>{editing === 'new' ? 'New alert' : 'Edit alert'}</Text>
            <TouchableOpacity accessibilityLabel="Close" onPress={() => setEditing(null)} style={{ padding: 4 }}><X size={18} color={c.muted} /></TouchableOpacity>
          </View>
          <AlertForm key={editing === 'new' ? 'new' : editing.id} level={level} initial={editing === 'new' ? null : editing}
            onCancel={() => setEditing(null)}
            onSaved={() => { const wasNew = editing === 'new'; setEditing(null); setNotice(wasNew ? 'Alert created. You will get an in-app reminder and an email to your Gmail.' : 'Alert updated.'); void load(); }} />
        </View>
      )}

      <View style={[styles.tabs, { backgroundColor: c.surface2 }]}>
        {tabs.map((t) => {
          const on = tab === t.id;
          return (
            <TouchableOpacity key={t.id} onPress={() => setTab(t.id)} accessibilityRole="tab" accessibilityState={{ selected: on }} style={[styles.tab, on && { backgroundColor: c.surface }]}>
              <t.icon size={14} color={on ? c.text : c.muted} />
              <Text style={{ color: on ? c.text : c.muted, fontSize: FontSize.xs, fontWeight: on ? FontWeight.semibold : FontWeight.normal }}>{t.label}</Text>
              {t.count > 0 && <View style={styles.count}><Text style={{ color: '#fff', fontSize: 10, fontWeight: FontWeight.bold }}>{t.count}</Text></View>}
            </TouchableOpacity>
          );
        })}
      </View>

      {alerts === null ? (
        <View style={{ paddingVertical: Spacing['2xl'], alignItems: 'center' }}><ActivityIndicator color={Colors.primary} /></View>
      ) : tab === 'alerts' ? (
        <View style={{ gap: Spacing.lg }}>
          {upcoming.length === 0 ? (
            <View style={[styles.empty, { borderColor: c.border }]}>
              <BellRing size={30} color={c.border} />
              <Text style={{ color: c.text, fontWeight: FontWeight.semibold, marginTop: 6 }}>No alerts yet</Text>
              <Text style={{ color: c.muted, fontSize: FontSize.xs, textAlign: 'center' }}>Tap “New alert” and choose what you want to be reminded about.</Text>
            </View>
          ) : (
            <View style={[styles.panel, { backgroundColor: c.surface, borderColor: c.border, paddingVertical: 0 }]}>
              {upcoming.map((a) => <AlertRow key={a.id} a={a} />)}
            </View>
          )}
          {past.length > 0 && (
            <View style={{ gap: Spacing.sm }}>
              <Text style={{ color: c.text, fontWeight: FontWeight.semibold }}>Past & done</Text>
              <View style={[styles.panel, { backgroundColor: c.surface, borderColor: c.border, paddingVertical: 0, opacity: 0.8 }]}>
                {past.map((a) => <AlertRow key={a.id} a={a} />)}
              </View>
            </View>
          )}
        </View>
      ) : tab === 'calendar' ? (
        <MonthCalendar items={calendarItems} />
      ) : (
        <View style={{ gap: Spacing.sm }}>
          {unread > 0 && (
            <TouchableOpacity onPress={() => void markAllRead()} style={{ alignSelf: 'flex-end', padding: 6 }}>
              <Text style={{ color: Colors.primaryHover, fontSize: FontSize.xs, fontWeight: FontWeight.semibold }}>Mark all as read</Text>
            </TouchableOpacity>
          )}
          {inbox.length === 0 ? (
            <View style={[styles.empty, { borderColor: c.border }]}>
              <Bell size={30} color={c.border} />
              <Text style={{ color: c.muted, fontSize: FontSize.sm, marginTop: 6 }}>No notifications yet.</Text>
            </View>
          ) : (
            <View style={[styles.panel, { backgroundColor: c.surface, borderColor: c.border, paddingVertical: 0 }]}>
              {inbox.map((n) => {
                const read = n.is_read || n.isRead;
                return (
                  <View key={n.id} style={[styles.alertRow, { borderColor: c.border, backgroundColor: read ? 'transparent' : Colors.primary + '0d' }]}>
                    <View style={[styles.dot, { width: 8, height: 8, marginTop: 6, backgroundColor: read ? c.border : Colors.primary }]} />
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: c.text, fontWeight: FontWeight.semibold, fontSize: FontSize.sm }}>{n.title}</Text>
                      <Text style={{ color: c.text, fontSize: FontSize.sm }}>{n.body ?? n.message}</Text>
                      <Text style={{ color: c.muted, fontSize: 11, marginTop: 2 }}>{fmt(n.created_at || n.createdAt)}</Text>
                    </View>
                  </View>
                );
              })}
            </View>
          )}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content:   { padding: Spacing.lg, paddingBottom: 80, gap: Spacing.md },
  title:     { fontFamily: Fonts.display, fontSize: FontSize['2xl'], fontWeight: FontWeight.extrabold },
  label:     { fontSize: FontSize.sm, fontWeight: FontWeight.semibold, marginTop: 4 },
  input:     { borderWidth: 1, borderRadius: Radius.lg, paddingHorizontal: Spacing.md, height: 44 },
  wrap:      { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip:      { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderRadius: Radius.lg, paddingHorizontal: 10, paddingVertical: 7 },
  solid:     { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: Colors.primaryHover, height: 42, paddingHorizontal: Spacing.lg, borderRadius: Radius.lg },
  solidText: { color: '#fff', fontWeight: FontWeight.semibold },
  ghost:     { height: 42, paddingHorizontal: Spacing.lg, justifyContent: 'center' },
  banner:    { padding: Spacing.md, borderRadius: Radius.lg, fontSize: FontSize.sm, overflow: 'hidden' },
  panel:     { borderWidth: 1, borderRadius: Radius['2xl'], padding: Spacing.lg },
  rowBetween:{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  tabs:      { flexDirection: 'row', padding: 4, borderRadius: Radius.lg, gap: 4 },
  tab:       { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, height: 36, borderRadius: Radius.md },
  count:     { minWidth: 18, height: 18, paddingHorizontal: 4, borderRadius: 9, backgroundColor: Colors.primaryHover, alignItems: 'center', justifyContent: 'center' },
  empty:     { borderWidth: 1, borderStyle: 'dashed', borderRadius: Radius['2xl'], paddingVertical: Spacing['3xl'], paddingHorizontal: Spacing.lg, alignItems: 'center', gap: 2 },
  alertRow:  { flexDirection: 'row', gap: Spacing.md, paddingVertical: Spacing.md, borderTopWidth: StyleSheet.hairlineWidth },
  alertIcon: { width: 38, height: 38, borderRadius: Radius.lg, backgroundColor: '#fcf6ea', alignItems: 'center', justifyContent: 'center' },
  meta:      { flexDirection: 'row', alignItems: 'center', gap: 4 },
  smallBtn:  { borderWidth: 1, borderRadius: Radius.md, paddingHorizontal: Spacing.md, height: 32, justifyContent: 'center' },
  iconBtn:   { width: 32, height: 32, alignItems: 'center', justifyContent: 'center', borderRadius: Radius.md },
  week:      { flexDirection: 'row', marginTop: Spacing.sm },
  cell:      { flex: 1, textAlign: 'center' },
  grid:      { flexDirection: 'row', flexWrap: 'wrap' },
  day:       { width: `${100 / 7}%`, height: 44, alignItems: 'center', justifyContent: 'center', gap: 2, borderRadius: Radius.md },
  dot:       { width: 6, height: 6, borderRadius: 4 },
  legend:    { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dayItem:   { flexDirection: 'row', gap: 8, padding: Spacing.sm, borderRadius: Radius.lg, marginBottom: 6 },
});
