/**
 * NSCT (HEC National Skill Competency Test) — the mobile version of the website's
 * tabs/NsctTab.jsx. Same API (/api/nsct/*): introduction, schedule, syllabus and
 * Gemini mock tests (a random 25–50 MCQs on the official syllabus).
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Linking, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { AlertCircle, BookOpen, CalendarDays, CheckCircle2, ChevronDown, ChevronUp, Clock, ExternalLink, FileText, Info, MapPin, XCircle } from 'lucide-react-native';
import { useTheme } from '../../context/ThemeContext';
import { FontSize, FontWeight, Radius, Spacing } from '../../utils/theme';
import { apiClient } from '../../api/client';
import { fetchProfile } from '../../api/careers';
import { SelectField } from '../../components/SelectField';
import { INDUS_URL } from '../skills/IndusTechScreen';
import { passResult } from '../../auth/accountRules';

const GREEN = '#0f7a58';

type Course = { name: string; topics: string };
type Programme = { code: string; name: string; domain: Course[] };
type Sitting = { id: string; title: string; startDate: string | null; endDate: string | null; status: 'announced' | 'expected' | 'held'; note: string; sourceLabel?: string; sourceUrl?: string };
type NsctInfo = {
  conductedBy: string; portalUrl: string; frameworkUrl: string; sittings: Sitting[]; where: string[]; eligibility: string;
  format: { totalTime: string; partA: string; sections: string; partB: string; rules: string };
  core: Course[]; programmes: Programme[]; mock: { minQuestions: number; maxQuestions: number; aiEnabled: boolean };
};
type Mcq = { id: string; course: string; section: 'core' | 'domain'; question: string; options: string[]; answer: number; explanation?: string };
type MockTest = { programme: string; programmeName: string; subject: string; count: number; minutes: number; questions: Mcq[] };
type CourseScore = { course: string; section: string; total: number; correct: number };
type Result = { total: number; correct: number; byCourse: CourseScore[]; seconds: number; auto: boolean };

/** The student's BS stream → NSCT programme paper code (same as the website). */
const STREAM_TO_CODE: Record<string, string> = {
  'computer science': 'CS', 'software engineering': 'SE', 'information technology': 'IT', 'data science / ai': 'DS',
  'data science': 'DS', 'artificial intelligence': 'AI', 'cyber security': 'CY', 'computer engineering': 'CE',
  bioinformatics: 'BI', 'information systems': 'ISY', 'multimedia & gaming': 'MG',
};

const TABS = [['intro', 'Introduction', Info], ['schedule', 'Schedule', CalendarDays], ['syllabus', 'Syllabus', BookOpen], ['mock', 'Mock test', FileText]] as const;
type TabId = typeof TABS[number][0];

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const fmtDate = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return `${DAYS[dt.getUTCDay()]}, ${MONTHS[m - 1]} ${d}, ${y}`;
};
const daysUntil = (iso: string) => Math.ceil((new Date(`${iso}T09:00:00+05:00`).getTime() - Date.now()) / 86400000);
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const pct = (c: number, t: number) => (t ? Math.round((c / t) * 100) : 0);
const errMsg = (e: any, fallback: string) => e?.response?.data?.error || fallback;

function H({ children }: { children: React.ReactNode }) {
  const { colors: c } = useTheme();
  return <Text style={{ color: c.text, fontSize: FontSize.lg, fontWeight: FontWeight.bold }}>{children}</Text>;
}
function P({ children, muted }: { children: React.ReactNode; muted?: boolean }) {
  const { colors: c } = useTheme();
  return <Text style={{ color: muted ? c.muted : c.text, fontSize: FontSize.sm, lineHeight: 20 }}>{children}</Text>;
}
function Bullets({ items }: { items: string[] }) {
  return (
    <View style={{ gap: 6 }}>
      {items.map((x) => <View key={x} style={{ flexDirection: 'row', gap: 8 }}><Text style={{ color: GREEN }}>•</Text><View style={{ flex: 1 }}><P>{x}</P></View></View>)}
    </View>
  );
}
const openUrl = (url?: string) => { if (url) Linking.openURL(url).catch(() => {}); };
function LinkText({ label, url }: { label: string; url?: string }) {
  return (
    <TouchableOpacity onPress={() => openUrl(url)} accessibilityRole="link" style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      <Text style={{ color: GREEN, fontSize: FontSize.xs, fontWeight: FontWeight.semibold, flexShrink: 1 }}>{label}</Text>
      <ExternalLink size={12} color={GREEN} />
    </TouchableOpacity>
  );
}

export function NsctScreen({ onNavigate }: { onNavigate?: (route: string) => void }) {
  const { colors: c } = useTheme();
  const [info, setInfo] = useState<NsctInfo | null>(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<TabId>('intro');
  const [programme, setProgramme] = useState('');
  const [subject, setSubject] = useState('full');
  const [openCourse, setOpenCourse] = useState('');
  const [stream, setStream] = useState('');

  const [test, setTest] = useState<MockTest | null>(null);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [current, setCurrent] = useState(0);
  const [timeLeft, setTimeLeft] = useState(0);
  const [startedAt, setStartedAt] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const [history, setHistory] = useState<any[]>([]);

  const card = [styles.card, { backgroundColor: c.surface, borderColor: c.border }];
  const soft = { backgroundColor: c.surface2, borderRadius: Radius.lg, padding: 12 };

  useEffect(() => {
    apiClient.get('/api/nsct/info').then(({ data }) => setInfo(data?.data ?? null))
      .catch(() => setError('Could not load NSCT information. Please try again.'));
    fetchProfile().then((p) => setStream(String(p?.education?.stream || p?.preferredStream || ''))).catch(() => {});
  }, []);

  const loadHistory = useCallback(() => {
    apiClient.get('/api/nsct/attempts').then(({ data }) => setHistory(Array.isArray(data?.data) ? data.data : [])).catch(() => {});
  }, []);
  useEffect(() => { loadHistory(); }, [loadHistory]);

  // Pre-select the student's own programme.
  useEffect(() => {
    if (programme || !info) return;
    const code = STREAM_TO_CODE[stream.toLowerCase()];
    setProgramme(code && info.programmes.some((p) => p.code === code) ? code : 'CS');
  }, [info, stream, programme]);

  const prog = info?.programmes.find((p) => p.code === programme);
  const nextSitting = useMemo(() => info?.sittings.find((s) => s.startDate && daysUntil(s.endDate || s.startDate) >= 0), [info]);

  const subjectOptions = useMemo(() => {
    if (!info) return [];
    return [
      { value: 'full', label: `Full NSCT mock (75% core + 25% ${programme})` },
      { value: 'core', label: 'Section I only — all 10 core courses' },
      { value: 'domain', label: `Section II only — ${prog?.name ?? ''} courses` },
      ...info.core.map((x) => ({ value: x.name, label: x.name, hint: 'Core course' })),
      ...(prog?.domain || []).map((x) => ({ value: x.name, label: x.name, hint: `${programme} course` })),
    ];
  }, [info, prog, programme]);

  const submit = useCallback((auto = false) => {
    if (!test) return;
    const byCourse = new Map<string, CourseScore>();
    let correct = 0;
    for (const q of test.questions) {
      const ok = answers[q.id] === q.answer;
      if (ok) correct += 1;
      const s = byCourse.get(q.course) || { course: q.course, section: q.section, total: 0, correct: 0 };
      s.total += 1; if (ok) s.correct += 1;
      byCourse.set(q.course, s);
    }
    const seconds = Math.round((Date.now() - startedAt) / 1000);
    const r: Result = { total: test.questions.length, correct, byCourse: [...byCourse.values()], seconds, auto };
    setResult(r);
    apiClient.post('/api/nsct/attempts', { programme: test.programme, subject: test.subject, total: r.total, correct, byCourse: r.byCourse, seconds })
      .then(() => loadHistory()).catch(() => {});
  }, [test, answers, startedAt, loadHistory]);

  // Countdown; submits by itself when time runs out.
  useEffect(() => {
    if (!test || result) return undefined;
    if (timeLeft <= 0) { submit(true); return undefined; }
    const t = setTimeout(() => setTimeLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [test, result, timeLeft, submit]);

  const start = async () => {
    setBusy(true); setError('');
    try {
      const { data } = await apiClient.post('/api/nsct/mock', { programme, subject }, { timeout: 90000 });
      const d: MockTest = data.data;
      setTest(d); setAnswers({}); setCurrent(0); setResult(null);
      setTimeLeft(d.minutes * 60); setStartedAt(Date.now());
    } catch (e) { setError(errMsg(e, 'Could not create the test. Please try again.')); } finally { setBusy(false); }
  };
  const leave = () => { setTest(null); setResult(null); setAnswers({}); };

  if (!info) {
    return (
      <View style={{ flex: 1, backgroundColor: c.bg, padding: Spacing.md }}>
        <View style={[card, { flexDirection: 'row', alignItems: 'center', gap: 8 }]}>
          {error ? <><AlertCircle size={16} color="#9c4430" /><Text style={{ color: '#9c4430', flex: 1 }}>{error}</Text></>
            : <><ActivityIndicator color={GREEN} /><Text style={{ color: c.muted }}>Loading NSCT information…</Text></>}
        </View>
      </View>
    );
  }

  // ── Test in progress ─────────────────────────────────────────────────────
  if (test && !result) {
    const q = test.questions[current];
    const answered = Object.keys(answers).length;
    const low = timeLeft < 60;
    return (
      <ScrollView style={{ flex: 1, backgroundColor: c.bg }} contentContainerStyle={styles.content}>
        <View style={[card, { flexDirection: 'row', alignItems: 'center', gap: 8 }]}>
          <View style={{ flex: 1 }}>
            <Text style={styles.kicker}>NSCT MOCK · {test.programmeName}</Text>
            <Text style={{ color: c.muted, fontSize: FontSize.sm }}>{answered} of {test.questions.length} answered</Text>
          </View>
          <View style={[styles.timer, { backgroundColor: low ? '#f5ddd4' : '#ecfdf5' }]} accessibilityLabel={`Time left ${mmss(timeLeft)}`}>
            <Clock size={14} color={low ? '#9c4430' : GREEN} />
            <Text style={{ color: low ? '#9c4430' : '#0d6349', fontWeight: FontWeight.bold }}>{mmss(timeLeft)}</Text>
          </View>
        </View>
        <View style={card}>
          <Text style={{ color: c.muted, fontSize: FontSize.xs }}>Question {current + 1} of {test.questions.length} · {q.section === 'core' ? 'Section I' : 'Section II'} · {q.course}</Text>
          <Text style={{ color: c.text, fontSize: FontSize.base, fontWeight: FontWeight.semibold, lineHeight: 22 }}>{q.question}</Text>
          <View style={{ gap: 8 }} accessibilityRole="radiogroup">
            {q.options.map((opt, i) => {
              const on = answers[q.id] === i;
              return (
                <TouchableOpacity key={i} onPress={() => setAnswers((a) => ({ ...a, [q.id]: i }))} accessibilityRole="radio" accessibilityState={{ checked: on }}
                  style={[styles.option, { borderColor: on ? GREEN : c.border, backgroundColor: on ? '#ecfdf5' : c.surface }]}>
                  <View style={[styles.letter, { backgroundColor: on ? GREEN : c.surface2 }]}><Text style={{ color: on ? '#fff' : c.text, fontWeight: FontWeight.bold, fontSize: 12 }}>{'ABCD'[i]}</Text></View>
                  <Text style={{ flex: 1, color: on ? '#064e3b' : c.text, fontSize: FontSize.sm, lineHeight: 20 }}>{opt}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TouchableOpacity disabled={current === 0} onPress={() => setCurrent((n) => n - 1)} style={[styles.btnGhost, { borderColor: c.border, opacity: current === 0 ? 0.4 : 1 }]}>
              <Text style={{ color: c.text, fontWeight: FontWeight.semibold }}>Previous</Text>
            </TouchableOpacity>
            {current < test.questions.length - 1 ? (
              <TouchableOpacity onPress={() => setCurrent((n) => n + 1)} style={styles.btnSolid}><Text style={styles.btnSolidText}>Next</Text></TouchableOpacity>
            ) : (
              <TouchableOpacity onPress={() => submit(false)} style={styles.btnSolid}><Text style={styles.btnSolidText}>Finish & see result</Text></TouchableOpacity>
            )}
          </View>
        </View>
        <View style={card}>
          <Text style={{ color: c.muted, fontSize: FontSize.xs, fontWeight: FontWeight.semibold }}>Jump to a question</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {test.questions.map((qq, i) => {
              const done = answers[qq.id] !== undefined;
              const here = i === current;
              return (
                <TouchableOpacity key={qq.id} onPress={() => setCurrent(i)} accessibilityLabel={`Question ${i + 1}${done ? ', answered' : ''}`}
                  style={[styles.navDot, { backgroundColor: done ? GREEN : c.surface2, borderColor: here ? '#12201a' : 'transparent' }]}>
                  <Text style={{ color: done ? '#fff' : c.text, fontSize: 12, fontWeight: FontWeight.semibold }}>{i + 1}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TouchableOpacity onPress={() => submit(false)} style={styles.btnSolid}><Text style={styles.btnSolidText}>Submit test</Text></TouchableOpacity>
            <TouchableOpacity onPress={leave} style={[styles.btnGhost, { borderColor: c.border }]}><Text style={{ color: c.text, fontWeight: FontWeight.semibold }}>Quit</Text></TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    );
  }

  // ── Result ───────────────────────────────────────────────────────────────
  if (test && result) {
    const score = pct(result.correct, result.total);
    return (
      <ScrollView style={{ flex: 1, backgroundColor: c.bg }} contentContainerStyle={styles.content}>
        <View style={card}>
          <Text style={styles.kicker}>{result.auto ? 'TIME IS UP — YOUR RESULT' : 'YOUR RESULT'}</Text>
          <Text style={{ color: c.text, fontSize: 28, fontWeight: FontWeight.extrabold }}>{result.correct} / {result.total} <Text style={{ color: c.muted, fontSize: FontSize.lg }}>({score}%)</Text></Text>
          {(() => { const outcome = passResult(score, 'NSCT'); return <Text style={{ color: outcome.passed ? GREEN : '#dc2626', fontWeight: FontWeight.bold }}>{outcome.label} · pass mark {outcome.passMark}%</Text>; })()}
          <P muted>Time used {mmss(result.seconds)} · No negative marking, as in the real NSCT.</P>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TouchableOpacity onPress={() => { leave(); start(); }} style={styles.btnSolid}><Text style={styles.btnSolidText}>New test</Text></TouchableOpacity>
            <TouchableOpacity onPress={leave} style={[styles.btnGhost, { borderColor: c.border }]}><Text style={{ color: c.text, fontWeight: FontWeight.semibold }}>Back</Text></TouchableOpacity>
          </View>
        </View>
        <View style={card}>
          <H>Score by course</H>
          {result.byCourse.map((s) => {
            const p = pct(s.correct, s.total);
            return (
              <View key={s.course} style={{ gap: 4 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
                  <Text style={{ color: c.text, fontSize: FontSize.xs, flex: 1 }}>{s.course}</Text>
                  <Text style={{ color: c.muted, fontSize: FontSize.xs }}>{s.correct}/{s.total}</Text>
                </View>
                <View style={[styles.bar, { backgroundColor: c.surface2 }]}><View style={{ width: `${p}%`, height: '100%', borderRadius: 4, backgroundColor: p >= 60 ? GREEN : p >= 40 ? '#e3a03a' : '#b9533a' }} /></View>
              </View>
            );
          })}
        </View>
        <View style={card}>
          <H>Answer review</H>
          {test.questions.map((q, i) => {
            const mine = answers[q.id];
            const ok = mine === q.answer;
            return (
              <View key={q.id} style={[soft, { gap: 4 }]}>
                <Text style={{ color: c.muted, fontSize: FontSize.xs }}>{i + 1}. {q.course}</Text>
                <Text style={{ color: c.text, fontSize: FontSize.sm, fontWeight: FontWeight.semibold }}>{q.question}</Text>
                <View style={{ flexDirection: 'row', gap: 6, alignItems: 'flex-start' }}>
                  {ok ? <CheckCircle2 size={14} color={GREEN} style={{ marginTop: 3 }} /> : <XCircle size={14} color="#9c4430" style={{ marginTop: 3 }} />}
                  <Text style={{ flex: 1, color: ok ? '#0d6349' : '#9c4430', fontSize: FontSize.sm }}>
                    {mine === undefined ? 'Not answered' : `Your answer: ${'ABCD'[mine]}. ${q.options[mine]}`}
                  </Text>
                </View>
                {!ok && <P>Correct: {'ABCD'[q.answer]}. {q.options[q.answer]}</P>}
                {!!q.explanation && <Text style={{ color: c.muted, fontSize: FontSize.xs }}>{q.explanation}</Text>}
              </View>
            );
          })}
        </View>
      </ScrollView>
    );
  }

  // ── Main page ────────────────────────────────────────────────────────────
  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.bg }} contentContainerStyle={styles.content}>
      <View style={card}>
        <Text style={styles.kicker}>HEC · FOR BS COMPUTING STUDENTS</Text>
        <Text style={{ color: c.text, fontSize: FontSize.xl, fontWeight: FontWeight.extrabold }}>National Skill Competency Test (NSCT)</Text>
        <P muted>When and where the test is held, what it covers, and AI mock tests for your own degree.</P>
        {nextSitting?.startDate && (
          <View style={styles.next}>
            <CalendarDays size={14} color="#0e4f3c" />
            <Text style={{ color: '#0e4f3c', fontSize: FontSize.xs, fontWeight: FontWeight.bold, flex: 1 }}>
              Next: {fmtDate(nextSitting.startDate)}{nextSitting.endDate && nextSitting.endDate !== nextSitting.startDate ? ` – ${fmtDate(nextSitting.endDate)}` : ''}
              {daysUntil(nextSitting.startDate) > 0 ? ` · ${daysUntil(nextSitting.startDate)} days left` : ' · happening now'}
            </Text>
          </View>
        )}
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[styles.tabs, { backgroundColor: c.surface2 }]} accessibilityRole="tablist">
        {TABS.map(([id, label, Icon]) => {
          const on = tab === id;
          return (
            <TouchableOpacity key={id} onPress={() => setTab(id)} accessibilityRole="tab" accessibilityState={{ selected: on }} style={[styles.tabBtn, on && { backgroundColor: c.surface }]}>
              <Icon size={14} color={on ? GREEN : c.muted} />
              <Text style={{ color: on ? c.text : c.muted, fontSize: FontSize.xs, fontWeight: on ? FontWeight.bold : FontWeight.medium }}>{label}</Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {tab === 'intro' && (
        <>
          <View style={card}>
            <H>What is the NSCT?</H>
            <P>
              The NSCT is a nationwide, computer-based test by the {info.conductedBy} that measures how ready BS computing students are for industry work.
              It is now mandatory for every student in the 7th or 8th semester, so the result is ready before graduation.
            </P>
            {[['For students', 'A national score and skills profile you can show employers.'],
              ['For universities', 'Evidence for accreditation and national benchmarking.'],
              ['For employers', 'One comparable measure of graduates from every university.']].map(([t, d]) => (
              <View key={t} style={soft}><Text style={{ color: c.text, fontWeight: FontWeight.bold, fontSize: FontSize.sm }}>{t}</Text><P muted>{d}</P></View>
            ))}
            <P><Text style={{ fontWeight: FontWeight.bold }}>Who takes it: </Text>{info.eligibility}</P>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              <TouchableOpacity onPress={() => openUrl(info.portalUrl)} accessibilityRole="link" style={[styles.btnSolid, { flexGrow: 0, flexShrink: 1, flexBasis: 'auto', flexDirection: 'row', gap: 6 }]}>
                <Text style={styles.btnSolidText}>Official NSCT portal</Text><ExternalLink size={14} color="#fff" />
              </TouchableOpacity>
              <TouchableOpacity onPress={() => openUrl(info.frameworkUrl)} accessibilityRole="link" style={[styles.btnGhost, { flexGrow: 0, flexShrink: 1, flexBasis: 'auto', flexDirection: 'row', gap: 6, borderColor: c.border }]}>
                <Text style={{ color: c.text, fontWeight: FontWeight.semibold }}>HEC framework (PDF)</Text><ExternalLink size={14} color={c.text} />
              </TouchableOpacity>
            </View>
          </View>
          <View style={[card, { borderColor: '#a7f3d0' }]}>
            <H>After the NSCT: INDUS Tech Connect</H>
            <P>
              INDUS Tech Connect is the national IT talent platform of PSEB (Ministry of IT & Telecom). It is free for students and
              brings IT jobs, trainings, projects, scholarships and mentorships together, with a verified profile employers can trust.
            </P>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {!!onNavigate && (
                <TouchableOpacity onPress={() => onNavigate('indusTech')} style={[styles.btnGhost, { flexGrow: 0, flexShrink: 1, flexBasis: 'auto', borderColor: c.border }]}>
                  <Text style={{ color: c.text, fontWeight: FontWeight.semibold }}>Read the introduction</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity onPress={() => openUrl(INDUS_URL)} accessibilityRole="link" style={[styles.btnSolid, { flexGrow: 0, flexShrink: 1, flexBasis: 'auto', flexDirection: 'row', gap: 6 }]}>
                <Text style={styles.btnSolidText}>Visit industechconnect.pk</Text><ExternalLink size={14} color="#fff" />
              </TouchableOpacity>
            </View>
          </View>
          <View style={card}>
            <H>Test format</H>
            <Bullets items={[`${info.format.totalTime}.`, info.format.partA, info.format.sections, info.format.partB, info.format.rules]} />
          </View>
        </>
      )}

      {tab === 'schedule' && (
        <>
          {info.sittings.map((s) => {
            const days = s.startDate ? daysUntil(s.startDate) : null;
            const badge = s.status === 'held' ? ['Held', '#efe8db', '#475569'] : s.status === 'expected' ? ['Date not announced', '#f8e9c9', '#855413'] : ['Announced', '#d1fae5', '#0e4f3c'];
            return (
              <View key={s.id} style={card}>
                <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}>
                  <Text style={{ flex: 1, color: c.text, fontSize: FontSize.base, fontWeight: FontWeight.bold }}>{s.title}</Text>
                  <Text style={[styles.badge, { backgroundColor: badge[1], color: badge[2] }]}>{badge[0]}</Text>
                </View>
                <P>
                  {s.startDate ? `${fmtDate(s.startDate)}${s.endDate && s.endDate !== s.startDate ? ` – ${fmtDate(s.endDate)}` : ''}` : 'Dates to be announced by HEC'}
                  {days !== null && days > 0 && s.status !== 'held' ? <Text style={{ color: GREEN, fontWeight: FontWeight.bold }}> · {days} days left</Text> : null}
                </P>
                <P muted>{s.note}</P>
                {!!s.sourceUrl && <LinkText label={`Source: ${s.sourceLabel}`} url={s.sourceUrl} />}
              </View>
            );
          })}
          <View style={card}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><MapPin size={16} color={GREEN} /><H>Where and how</H></View>
            <Bullets items={info.where} />
            <LinkText label={`Admit cards and registration: ${info.portalUrl.replace('https://', '')}`} url={info.portalUrl} />
          </View>
        </>
      )}

      {tab === 'syllabus' && (
        <>
          <View style={card}>
            <SelectField label="Your BS programme" value={programme} onChange={(v) => { setProgramme(v); setOpenCourse(''); }}
              options={info.programmes.map((p) => ({ value: p.code, label: `${p.name} (${p.code})` }))} />
            <Text style={{ color: c.muted, fontSize: FontSize.xs }}>Source: HEC NSCT 2027 Framework, Table 3.1, Table 3.2 and Appendices A–K.</Text>
          </View>
          {([['Section I — Computing Core (75%)', info.core, 'core'], [`Section II — ${prog?.name ?? ''} (25%)`, prog?.domain || [], 'domain']] as const).map(([title, list, key]) => (
            <View key={key} style={card}>
              <H>{title}</H>
              {list.map((x) => {
                const id = `${key}:${x.name}`;
                const isOpen = openCourse === id;
                return (
                  <TouchableOpacity key={id} onPress={() => setOpenCourse(isOpen ? '' : id)} accessibilityState={{ expanded: isOpen }} style={soft}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <Text style={{ flex: 1, color: c.text, fontSize: FontSize.sm, fontWeight: FontWeight.semibold }}>{x.name}</Text>
                      {isOpen ? <ChevronUp size={16} color={c.muted} /> : <ChevronDown size={16} color={c.muted} />}
                    </View>
                    {isOpen && <Text style={{ color: c.muted, fontSize: FontSize.xs, marginTop: 4, lineHeight: 18 }}>{x.topics}</Text>}
                  </TouchableOpacity>
                );
              })}
            </View>
          ))}
        </>
      )}

      {tab === 'mock' && (
        <>
          <View style={card}>
            <H>AI mock test</H>
            <P muted>Gemini writes a new test each time: a random {info.mock.minQuestions}–{info.mock.maxQuestions} questions on the official NSCT syllabus, about 2 minutes per question, no negative marking.</P>
            <SelectField label="BS programme" value={programme} onChange={(v) => { setProgramme(v); setSubject('full'); }}
              options={info.programmes.map((p) => ({ value: p.code, label: `${p.name} (${p.code})` }))} />
            <SelectField label="Subject" value={subject} onChange={setSubject} options={subjectOptions} />
            <TouchableOpacity onPress={start} disabled={busy || !programme} style={[styles.btnSolid, { flexGrow: 0, flexShrink: 1, flexBasis: 'auto', flexDirection: 'row', gap: 8, opacity: busy ? 0.7 : 1 }]}>
              {busy && <ActivityIndicator color="#fff" size="small" />}
              <Text style={styles.btnSolidText}>{busy ? 'Gemini is writing your test…' : 'Start mock test'}</Text>
            </TouchableOpacity>
            {!!error && <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }} accessibilityRole="alert"><AlertCircle size={14} color="#9c4430" /><Text style={{ color: '#9c4430', flex: 1, fontSize: FontSize.sm }}>{error}</Text></View>}
            {!info.mock.aiEnabled && <Text style={{ color: '#a96c15', fontSize: FontSize.sm }}>The AI question writer is offline right now, so a test may not start.</Text>}
          </View>
          <View style={card}>
            <H>Your past mock tests</H>
            {history.length === 0 ? <P muted>No mock tests yet.</P> : history.slice(0, 10).map((h) => (
              <View key={h.id} style={[soft, { flexDirection: 'row', alignItems: 'center', gap: 8 }]}>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: c.text, fontSize: FontSize.sm, fontWeight: FontWeight.semibold }}>{h.programme} · {h.subject === 'full' ? 'Full mock' : h.subject === 'core' ? 'Section I' : h.subject === 'domain' ? 'Section II' : h.subject}</Text>
                  <Text style={{ color: c.muted, fontSize: FontSize.xs }}>{new Date(h.createdAt).toLocaleDateString()} · {mmss(h.seconds || 0)}</Text>
                </View>
                <Text style={{ color: passResult(pct(h.correct, h.total), 'NSCT').passed ? GREEN : '#dc2626', fontWeight: FontWeight.bold }}>{h.correct}/{h.total} ({pct(h.correct, h.total)}%) · {passResult(pct(h.correct, h.total), 'NSCT').label}</Text>
              </View>
            ))}
          </View>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.md, gap: Spacing.md, paddingBottom: 120 },
  card: { borderRadius: Radius.xl, borderWidth: 1, padding: Spacing.md, gap: Spacing.sm },
  kicker: { color: GREEN, fontSize: 11, fontWeight: FontWeight.bold, letterSpacing: 0.6 },
  next: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#d1fae5', borderRadius: Radius.lg, paddingHorizontal: 10, paddingVertical: 6, marginTop: 4 },
  tabs: { flexDirection: 'row', gap: 4, padding: 4, borderRadius: Radius.xl },
  tabBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, height: 36, borderRadius: Radius.lg },
  badge: { fontSize: 11, fontWeight: FontWeight.bold, paddingHorizontal: 8, paddingVertical: 3, borderRadius: Radius.md, overflow: 'hidden' },
  timer: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 6, borderRadius: Radius.lg },
  option: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: Radius.lg, borderWidth: 1.5 },
  letter: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  navDot: { width: 34, height: 34, borderRadius: 8, alignItems: 'center', justifyContent: 'center', borderWidth: 2 },
  bar: { height: 8, borderRadius: 4, overflow: 'hidden' },
  btnSolid: { flex: 1, backgroundColor: GREEN, borderRadius: Radius.lg, paddingVertical: 12, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center' },
  btnSolidText: { color: '#fff', fontWeight: FontWeight.bold, fontSize: FontSize.sm },
  btnGhost: { flex: 1, borderWidth: 1, borderRadius: Radius.lg, paddingVertical: 12, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center' },
});
