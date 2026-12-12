/**
 * Interest quiz — same flow, wording, scoring and saved result as the website's QuizTab.jsx:
 * intro → 30 RIASEC statements, 12 psychology statements and 12 technical questions (Back / Next, auto-advance)
 * → result with the career cluster, the random-forest career fields with their rules,
 * cluster bars, "Fields that suit you" for the student's class, all study areas and top matches.
 */
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import {
  AlertCircle, ArrowRight, Briefcase, CheckCircle2, ChevronLeft, ChevronRight, Clock, Cog, HeartHandshake,
  Laptop, ListChecks, Palette, RotateCcw, Scale, Sparkles, Stethoscope, Wrench, Brain, Cpu,
} from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import { fetchCareerMatches, fetchProfile, fetchQuizPack, fetchQuizResults, saveQuizResult, scoreQuizProfile, updateProfile } from '../../api/careers';
import { isPageAllowedForLevel, LEVEL_BY_ID } from '../../config/access';
import { AREAS, LIKERT, RECOMMENDATIONS, RIASEC_TYPES, recommendationGroup, scoreQuiz, type QuizResult } from '../../config/interestQuiz';
import { NAV_ITEMS } from '../../config/navigation';
import { useLanguage } from '../../context/LanguageContext';
import { useTheme } from '../../context/ThemeContext';
import { Colors, FontSize, FontWeight, Radius, Spacing, Fonts } from '../../utils/theme';

const ICONS: Record<string, LucideIcon> = { Stethoscope, Cog, Laptop, Briefcase, Scale, Palette, Wrench, HeartHandshake };
/** Website page ids → mobile route ids. */
const ROUTE: Record<string, string> = { careerAi: 'career', careerRoadmap: 'roadmap', aiChatbot: 'chatbot', dashboard: 'home' };
const toRoute = (id: string) => ROUTE[id] || id;

function Bar({ value, color = '#179068' }: { value: number; color?: string }) {
  const { colors: c } = useTheme();
  return <View style={{ height: 8, borderRadius: 4, backgroundColor: c.surface2, overflow: 'hidden' }}><View style={{ height: '100%', width: `${value}%`, backgroundColor: color }} /></View>;
}

type Kind = 'riasec' | 'psych' | 'tech';
const SECTION: Record<Kind, { en: string; ur: string }> = {
  riasec: { en: 'Part 1 of 3 · Interests (Holland RIASEC)', ur: 'حصہ 1 از 3 · دلچسپیاں (RIASEC)' },
  psych: { en: 'Part 2 of 3 · Psychology (how you work)', ur: 'حصہ 2 از 3 · نفسیات (آپ کا انداز)' },
  tech: { en: 'Part 3 of 3 · Technical (one right answer)', ur: 'حصہ 3 از 3 · تکنیکی (ایک درست جواب)' },
};

/** Parts 2 and 3: the psychology and technical profile and the random-forest career fields with their rules. */
function ProfileResults({ profile, ur }: { profile: any; ur: boolean }) {
  const { colors: c } = useTheme();
  if (!profile?.fields?.length) return null;
  const label = (map: any, k: string) => (ur ? map?.[k]?.ur : map?.[k]?.en) || k;
  return (
    <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
      <Text style={styles.overline}>{ur ? 'AI ماڈل (رینڈم فاریسٹ)' : 'AI MODEL (RANDOM FOREST)'}</Text>
      <Text style={{ color: c.text, fontSize: FontSize.lg, fontWeight: FontWeight.semibold }}>{ur ? 'آپ کے لیے موزوں کیریئر شعبے' : 'Career fields that fit you'}</Text>
      <Text style={{ color: c.muted, fontSize: FontSize.xs, lineHeight: 17 }}>{ur ? 'دلچسپی، نفسیات اور تکنیکی ٹیسٹ تینوں کو ملا کر۔ ' : 'From all three parts: interests, psychology and technical. '}{profile.method}</Text>
      {profile.confidence?.level === 'close' && (
        <View style={styles.warn} accessibilityRole="alert">
          <AlertCircle size={15} color="#855413" />
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={{ color: '#855413', fontSize: FontSize.sm, fontWeight: FontWeight.semibold }}>{ur ? 'قریبی مقابلہ' : 'Close call'}</Text>
            {profile.confidence.reasons.map((r: any) => <Text key={r.en} style={{ color: '#855413', fontSize: FontSize.sm, lineHeight: 19 }}>{ur ? r.ur : r.en}</Text>)}
            {!!profile.confidence.tip && <Text style={{ color: '#855413', fontSize: FontSize.sm, lineHeight: 19 }}>{ur ? profile.confidence.tip.ur : profile.confidence.tip.en}</Text>}
          </View>
        </View>
      )}
      {profile.fields.map((f: any, i: number) => (
        <View key={f.field} style={[styles.recBox, { backgroundColor: i === 0 ? '#ecfdf5' : c.surface2, gap: 6 }]}>
          <View style={styles.between}>
            <Text style={{ color: i === 0 ? '#0e4f3c' : c.text, fontWeight: FontWeight.semibold, fontSize: FontSize.sm, flex: 1 }}>{i + 1}. {f.field}</Text>
            <Text style={{ color: c.muted, fontSize: FontSize.xs }}>{Math.round(f.probability * 100)}%</Text>
          </View>
          <Bar value={Math.round(f.probability * 100)} />
          {f.rules?.length > 0 && (
            <Text style={{ color: i === 0 ? '#0e4f3c' : c.muted, fontSize: FontSize.xs, lineHeight: 17 }}>
              {ur ? 'قاعدہ: اگر ' : 'Rule: IF '}
              {f.rules.slice(0, 3).map((r: any) => `${ur ? r.ur : r.en} ${r.high ? (ur ? 'زیادہ' : 'is high') : (ur ? 'کم' : 'is low')}`).join(ur ? ' اور ' : ' AND ')}
              {ur ? ` تو ${f.field} — ${f.votes} درختوں کا ووٹ` : ` THEN ${f.field} — ${f.votes} of the trees vote for it`}
            </Text>
          )}
        </View>
      ))}
      <View style={styles.row}><Brain size={16} color={Colors.primary} /><Text style={{ color: c.text, fontWeight: FontWeight.semibold, fontSize: FontSize.sm }}>{ur ? 'نفسیات' : 'Psychology'}</Text></View>
      {Object.entries(profile.psychPct || {}).sort((a: any, b: any) => b[1] - a[1]).map(([k, v]: any) => (
        <View key={k} style={{ gap: 4 }}>
          <View style={styles.between}><Text style={{ color: c.text, fontSize: FontSize.xs }}>{label(profile.traits, k)}</Text><Text style={{ color: c.muted, fontSize: FontSize.xs }}>{v}%</Text></View>
          <Bar value={v} color="#7c5cc4" />
        </View>
      ))}
      <View style={styles.row}><Cpu size={16} color={Colors.primary} /><Text style={{ color: c.text, fontWeight: FontWeight.semibold, fontSize: FontSize.sm }}>{ur ? 'تکنیکی صلاحیت' : 'Technical aptitude'}</Text></View>
      {Object.entries(profile.techPct || {}).sort((a: any, b: any) => b[1] - a[1]).map(([k, v]: any) => (
        <View key={k} style={{ gap: 4 }}>
          <View style={styles.between}><Text style={{ color: c.text, fontSize: FontSize.xs }}>{label(profile.areas, k)}</Text><Text style={{ color: c.muted, fontSize: FontSize.xs }}>{v}% {ur ? 'درست' : 'right'}</Text></View>
          <Bar value={v} color="#3f6f65" />
        </View>
      ))}
    </View>
  );
}

interface Props { onDone: () => void; forceStart?: boolean; onNavigate?: (route: string) => void; /** Called once the result is saved (unlocks the rest of the app). */ onSaved?: () => void }

export function AssessmentScreen({ onDone, forceStart, onNavigate, onSaved }: Props) {
  const { colors: c } = useTheme();
  const { language } = useLanguage();
  const ur = language === 'ur';
  const [profile, setProfile] = useState<any>(null);
  const [phase, setPhase] = useState<'loading' | 'intro' | 'quiz' | 'result'>('loading');
  const [attempt, setAttempt] = useState(0);
  const [questions, setQuestions] = useState<{ kind: Kind; q: any }[]>([]);
  const [packMeta, setPackMeta] = useState<{ traits: any; areas: any }>({ traits: {}, areas: {} });
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [result, setResult] = useState<QuizResult | null>(null);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [matches, setMatches] = useState<any[]>([]);

  const level: string | null = profile?.education?.level || null;
  const levelName = level ? (ur ? LEVEL_BY_ID[level]?.labelUr : LEVEL_BY_ID[level]?.label) : '';
  const quizOpts = useCallback((p: any) => ({
    level: p?.education?.level || null,
    stream: p?.education?.stream || p?.preferredStream || null,
    interest: String(p?.topRiasecCluster || '').match(/[RIASEC]/)?.[0] || null,
  }), []);

  const beginQuiz = useCallback(async (nextAttempt: number, p: any) => {
    setPhase('loading'); setError('');
    try {
      const pack = await fetchQuizPack(nextAttempt, quizOpts(p));
      if (!pack.riasec.length) throw new Error('empty');
      setQuestions([
        ...pack.riasec.slice(0, 30).map((q) => ({ kind: 'riasec' as Kind, q })),
        ...pack.psychology.map((q) => ({ kind: 'psych' as Kind, q })),
        ...pack.technical.map((q) => ({ kind: 'tech' as Kind, q })),
      ]);
      setPackMeta({ traits: pack.traits, areas: pack.areas });
      setAnswers({}); setStep(0); setPhase('quiz');
    } catch {
      setError(ur ? 'سوالات لوڈ نہیں ہو سکے۔' : 'Could not load quiz questions.');
      setPhase('intro');
    }
  }, [quizOpts, ur]);

  // Show the last saved result if there is one (same rule as the website).
  useEffect(() => {
    let alive = true;
    (async () => {
      const [p, rows] = await Promise.all([fetchProfile().catch(() => null), fetchQuizResults().catch(() => [])]);
      if (!alive) return;
      setProfile(p);
      setAttempt(rows.length);
      const last = rows.find((x: any) => x.fullScores?.result) || null;
      if (forceStart) await beginQuiz(rows.length, p);
      else if (last) { setResult(last.fullScores.result); setSavedAt(last.date || last.createdAt || null); setPhase('result'); }
      else setPhase('intro');
    })();
    return () => { alive = false; };
  }, [forceStart, beginQuiz]);

  useEffect(() => {
    if (phase !== 'result') return;
    fetchCareerMatches('balanced').then((r) => setMatches(r.matches.slice(0, 3))).catch(() => setMatches([]));
  }, [phase, savedAt]);

  const current = questions[step];
  const keyOf = (s: { kind: Kind; q: any }) => `${s.kind}:${s.q.id}`;
  const answered = current ? answers[keyOf(current)] != null : false;
  const pct = Math.round((Object.keys(answers).length / Math.max(questions.length, 1)) * 100);

  const answer = (value: number) => {
    setAnswers((a) => ({ ...a, [keyOf(current)]: value }));
    setTimeout(() => setStep((s) => Math.min(questions.length - 1, s + 1)), 180);
  };

  const finish = async () => {
    const missing = questions.findIndex((s) => answers[keyOf(s)] == null);
    if (missing >= 0) { setStep(missing); setError(ur ? 'براہ کرم تمام سوالات کے جواب دیں۔' : 'Please answer every question — this one was skipped.'); return; }
    setError('');
    const part = (kind: Kind) => Object.fromEntries(questions.filter((s) => s.kind === kind).map((s) => [s.q.id, answers[keyOf(s)]]));
    const riasecQs = questions.filter((s) => s.kind === 'riasec').map((s) => s.q);
    const r: QuizResult & { profile?: any } = scoreQuiz(part('riasec'), riasecQs);
    setSaving(true);
    // Parts 2 and 3: the server scores them (it keeps the technical answer key) and runs the career-field model.
    if (questions.some((s) => s.kind === 'psych') && questions.some((s) => s.kind === 'tech')) {
      try {
        const profileResult = await scoreQuizProfile({ riasecPct: r.riasecPct, psych: part('psych'), tech: part('tech') });
        if (profileResult) r.profile = { ...profileResult, traits: packMeta.traits, areas: packMeta.areas };
      } catch { /* the RIASEC result still stands */ }
    }
    setResult(r); setPhase('result');
    const rec = RECOMMENDATIONS[recommendationGroup(level)][r.ranked[0]];
    const interest = `${r.code} - ${r.code.split('').map((l) => RIASEC_TYPES[l].en).join(', ')}`;
    try {
      await saveQuizResult({
        code: r.code,
        topTrait: `${RIASEC_TYPES[r.code[0]].en} · ${AREAS[r.ranked[0]].en}`,
        streamRecommendation: rec.title,
        fullScores: { version: 3, level, stream: quizOpts(profile).stream, source: 'api', result: r, answers: { riasec: part('riasec'), subject: {}, psych: part('psych'), tech: part('tech') } },
      });
      await updateProfile({ topRiasecCluster: interest });
      onSaved?.();
      setAttempt((n) => n + 1);
      setSavedAt(new Date().toISOString());
    } catch { setError(ur ? 'نتیجہ محفوظ نہیں ہو سکا۔' : 'Your result could not be saved. It is shown below — try again later.'); }
    finally { setSaving(false); }
  };

  const go = (id: string) => (onNavigate ? onNavigate(toRoute(id)) : onDone());
  const allowed = (id: string) => !level || isPageAllowedForLevel(toRoute(id), level);
  const navLabel = (id: string) => { const n = NAV_ITEMS[toRoute(id)]; return n ? (ur ? n.labelUr : n.label) : id; };
  const card = [styles.card, { backgroundColor: c.surface, borderColor: c.border }];
  const marks = Math.max(Number(profile?.marks?.matricPct ?? profile?.matricPct) || 0, Number(profile?.marks?.fscPct ?? profile?.fscPct) || 0);

  return (
    <ScrollView style={{ backgroundColor: c.bg }} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={styles.row}><ListChecks size={22} color={Colors.primary} /><Text style={[styles.title, { color: c.text }]}>{ur ? 'دلچسپی کوئز' : 'Interest quiz'}</Text></View>
      <Text style={{ color: c.muted, fontSize: FontSize.sm, lineHeight: 20 }}>{ur ? 'تین حصے: 30 دلچسپی کے سوالات، 12 نفسیات، 12 تکنیکی — پھر AI ماڈل موزوں شعبے بتاتا ہے اور نمبروں کے ساتھ ملا کر کیریئر تجویز کرتا ہے۔' : 'Three parts: 30 interest statements, 12 on psychology and 12 technical questions. An AI model then picks the fields that fit you, combined with your marks.'}</Text>

      {!!error && <View style={styles.warn} accessibilityRole="alert"><AlertCircle size={15} color="#855413" /><Text style={{ color: '#855413', fontSize: FontSize.sm, flex: 1 }}>{error}</Text></View>}

      {phase === 'loading' ? (
        <View style={{ paddingVertical: 60, alignItems: 'center' }}><ActivityIndicator color={c.muted} /></View>
      ) : phase === 'intro' ? (
        <View style={card}>
          {([
            [ListChecks, ur ? '54 سوالات، 3 حصے' : '54 questions, 3 parts', ur ? 'دلچسپیاں (RIASEC)، نفسیات، تکنیکی صلاحیت' : 'Interests (RIASEC), psychology and technical aptitude'],
            [Clock, ur ? 'تقریباً 10 منٹ' : 'About 10 minutes', ur ? 'نتیجہ پروفائل میں محفوظ ہوتا ہے' : 'Your result is saved on your profile'],
            [Sparkles, ur ? 'ذاتی رہنمائی' : 'Personal next steps', level ? `${ur ? 'برائے' : 'For'} ${levelName}` : (ur ? 'آپ کی جماعت کے مطابق' : 'Matched to your class')],
          ] as [LucideIcon, string, string][]).map(([I, t, d]) => (
            <View key={t} style={[styles.tile, { backgroundColor: c.surface2 }]}>
              <I size={20} color={Colors.primary} />
              <Text style={{ color: c.text, fontWeight: FontWeight.semibold, fontSize: FontSize.sm, marginTop: 6 }}>{t}</Text>
              <Text style={{ color: c.muted, fontSize: FontSize.xs, marginTop: 2 }}>{d}</Text>
            </View>
          ))}
          <Text style={{ color: c.text, fontSize: FontSize.sm, lineHeight: 20 }}>{ur ? 'پہلے دو حصوں میں کوئی جواب صحیح یا غلط نہیں — وہی چنیں جو آپ کے بارے میں سچ ہو۔ تیسرے حصے کے ہر سوال کا ایک درست جواب ہے۔' : 'In the first two parts there are no right or wrong answers — choose what is true for you. Each question in the third part has one right answer.'}</Text>
          <TouchableOpacity onPress={() => void beginQuiz(attempt, profile)} style={styles.primary}><Text style={styles.primaryText}>{ur ? 'کوئز شروع کریں' : 'Start the quiz'}</Text><ChevronRight size={16} color="#fff" /></TouchableOpacity>
          {!!profile?.topRiasecCluster && <TouchableOpacity onPress={() => void beginQuiz(attempt, profile)} style={[styles.ghost, { borderColor: c.border }]}><RotateCcw size={16} color={c.text} /><Text style={{ color: c.text, fontWeight: FontWeight.medium }}>{ur ? 'دلچسپی تبدیل کریں' : 'Change my interest'}</Text></TouchableOpacity>}
        </View>
      ) : phase === 'quiz' && current ? (
        <View style={card}>
          <View style={styles.between}>
            <Text style={{ color: c.muted, fontSize: FontSize.xs, flex: 1 }}>{ur ? SECTION[current.kind].ur : SECTION[current.kind].en}</Text>
            <Text style={{ color: c.muted, fontSize: FontSize.xs }}>{ur ? 'سوال' : 'Question'} {step + 1} / {questions.length}</Text>
          </View>
          <Bar value={pct} />
          <Text style={{ color: c.text, fontSize: FontSize.lg, fontWeight: FontWeight.semibold, lineHeight: 26 }}>{ur ? current.q.textUr : current.q.textEn}</Text>
          <View style={{ gap: 8 }} accessibilityRole="radiogroup" accessibilityLabel={current.kind === 'tech' ? 'Choose one answer' : 'How much do you agree?'}>
            {current.kind === 'tech' ? (current.q.options || []).map((o: any, i: number) => {
              const sel = answers[keyOf(current)] === i;
              return (
                <TouchableOpacity key={i} onPress={() => answer(i)} accessibilityRole="radio" accessibilityState={{ checked: sel }}
                  style={[styles.option, { borderColor: sel ? Colors.primary : c.border, backgroundColor: sel ? (Colors.primary + '18') : 'transparent' }]}>
                  <Text style={{ color: sel ? '#0e4f3c' : c.text, fontSize: FontSize.sm, fontWeight: FontWeight.medium }}>{ur ? o.ur : o.en}</Text>
                </TouchableOpacity>
              );
            }) : LIKERT.map((o) => {
              const sel = answers[keyOf(current)] === o.value;
              return (
                <TouchableOpacity key={o.value} onPress={() => answer(o.value)} accessibilityRole="radio" accessibilityState={{ checked: sel }}
                  style={[styles.option, { borderColor: sel ? Colors.primary : c.border, backgroundColor: sel ? (Colors.primary + '18') : 'transparent' }]}>
                  <Text style={{ color: sel ? '#0e4f3c' : c.text, fontSize: FontSize.sm, fontWeight: FontWeight.medium }}>{ur ? o.ur : o.en}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
          <View style={styles.between}>
            <TouchableOpacity onPress={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0} style={[styles.ghost, { borderColor: c.border, opacity: step === 0 ? 0.5 : 1 }]}>
              <ChevronLeft size={16} color={c.text} /><Text style={{ color: c.text, fontWeight: FontWeight.medium }}>{ur ? 'پچھلا' : 'Back'}</Text>
            </TouchableOpacity>
            {step === questions.length - 1 ? (
              <TouchableOpacity onPress={() => void finish()} disabled={!answered || saving} style={[styles.primary, { opacity: !answered || saving ? 0.5 : 1 }]}>
                {saving && <ActivityIndicator size="small" color="#fff" />}<Text style={styles.primaryText}>{ur ? 'نتیجہ دیکھیں' : 'See my result'}</Text><CheckCircle2 size={16} color="#fff" />
              </TouchableOpacity>
            ) : (
              <TouchableOpacity onPress={() => setStep((s) => Math.min(questions.length - 1, s + 1))} disabled={!answered} style={[styles.primary, { opacity: answered ? 1 : 0.5 }]}>
                <Text style={styles.primaryText}>{ur ? 'اگلا' : 'Next'}</Text><ChevronRight size={16} color="#fff" />
              </TouchableOpacity>
            )}
          </View>
        </View>
      ) : result ? (
        <>
          <View style={card}>
            <Text style={styles.overline}>{ur ? 'آپ کا کلسٹر' : 'YOUR CAREER CLUSTER'}</Text>
            <Text style={{ color: c.text, fontSize: FontSize.xl, fontWeight: FontWeight.semibold }}>
              {ur ? RIASEC_TYPES[result.code[0]].ur : RIASEC_TYPES[result.code[0]].en}<Text style={{ color: c.muted, fontSize: FontSize.base, fontWeight: FontWeight.medium }}>  ({result.code[0]})</Text>
            </Text>
            <Text style={{ color: c.muted, fontSize: FontSize.xs }}>{ur ? 'کوڈ' : 'Code'} {result.code} — {ur ? 'چھ ہالینڈ کلسٹرز میں سے ایک' : 'one of the six Holland clusters'}</Text>
            <Text style={{ color: c.text, fontSize: FontSize.sm }}>{result.code.split('').map((l) => (ur ? RIASEC_TYPES[l].ur : RIASEC_TYPES[l].en)).join(' · ')}</Text>
            {!!savedAt && <Text style={{ color: c.muted, fontSize: FontSize.xs }}>{ur ? 'محفوظ کیا گیا' : 'Saved'} {new Date(savedAt).toLocaleDateString('en-US')}</Text>}
            <TouchableOpacity onPress={() => void beginQuiz(attempt, profile)} style={[styles.ghost, { borderColor: c.border, alignSelf: 'flex-start' }]}><RotateCcw size={16} color={c.text} /><Text style={{ color: c.text, fontWeight: FontWeight.medium }}>{ur ? 'دوبارہ دیں' : 'Retake quiz'}</Text></TouchableOpacity>
            <Text style={{ color: c.text, fontSize: FontSize.sm, lineHeight: 20 }}>{ur ? RIASEC_TYPES[result.code[0]].descUr : RIASEC_TYPES[result.code[0]].desc}</Text>
            {Object.entries(result.riasecPct).sort((a, b) => b[1] - a[1]).map(([k, v]) => (
              <View key={k} style={{ gap: 4 }}>
                <View style={styles.between}><Text style={{ color: c.text, fontSize: FontSize.xs, fontWeight: FontWeight.medium }}>{ur ? RIASEC_TYPES[k].ur : RIASEC_TYPES[k].en} ({k})</Text><Text style={{ color: c.muted, fontSize: FontSize.xs }}>{v}%</Text></View>
                <Bar value={v} />
              </View>
            ))}
          </View>

          <ProfileResults profile={(result as any).profile} ur={ur} />

          <Text style={{ color: c.text, fontSize: FontSize.base, fontWeight: FontWeight.semibold }}>
            {ur ? 'آپ کے لیے موزوں شعبے' : 'Fields that suit you'}{level ? <Text style={{ color: c.muted, fontWeight: FontWeight.normal }}> — {ur ? 'برائے' : 'for'} {levelName}</Text> : null}
          </Text>
          {result.ranked.slice(0, 3).map((areaId, i) => {
            const area = AREAS[areaId];
            const Icon = ICONS[area.icon] || Sparkles;
            const rec = RECOMMENDATIONS[recommendationGroup(level)][areaId];
            const links = rec.links.filter(allowed);
            return (
              <View key={areaId} style={[styles.card, { backgroundColor: c.surface, borderColor: i === 0 ? Colors.primary : c.border, borderWidth: i === 0 ? 2 : 1 }]}>
                <View style={[styles.row, { alignItems: 'flex-start' }]}>
                  <View style={styles.areaIcon}><Icon size={20} color="#0d6349" /></View>
                  <View style={{ flex: 1, gap: 6 }}>
                    <View style={styles.between}>
                      <Text style={{ color: c.text, fontWeight: FontWeight.semibold, fontSize: FontSize.sm, flex: 1 }}>{i + 1}. {ur ? area.ur : area.en}</Text>
                      <Text style={{ color: c.muted, fontSize: FontSize.xs, fontWeight: FontWeight.medium }}>{result.areaPct[areaId]}% {ur ? 'مطابقت' : 'match'}</Text>
                    </View>
                    <Bar value={result.areaPct[areaId]} />
                  </View>
                </View>
                <View style={[styles.recBox, { backgroundColor: c.surface2 }]}>
                  <Text style={{ color: c.text, fontWeight: FontWeight.semibold, fontSize: FontSize.sm }}>{rec.title}</Text>
                  <Text style={{ color: c.muted, fontSize: FontSize.sm, marginTop: 4, lineHeight: 19 }}>{rec.text}</Text>
                </View>
                {links.length > 0 && (
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                    {links.map((id) => (
                      <TouchableOpacity key={id} onPress={() => go(id)} style={[styles.linkBtn, { borderColor: c.border }]}>
                        <Text style={{ color: c.text, fontSize: FontSize.sm }}>{navLabel(id)}</Text><ArrowRight size={13} color={c.text} />
                      </TouchableOpacity>
                    ))}
                  </View>
                )}
              </View>
            );
          })}

          <View style={card}>
            <Text style={{ color: c.text, fontSize: FontSize.sm, fontWeight: FontWeight.semibold }}>{ur ? 'تمام شعبے' : 'All study areas'}</Text>
            {result.ranked.map((a) => (
              <View key={a} style={{ gap: 4 }}>
                <View style={styles.between}><Text style={{ color: c.text, fontSize: FontSize.xs }}>{ur ? AREAS[a].ur : AREAS[a].en}</Text><Text style={{ color: c.muted, fontSize: FontSize.xs }}>{result.areaPct[a]}%</Text></View>
                <Bar value={result.areaPct[a]} color="#3f6f65" />
              </View>
            ))}
            <Text style={{ color: c.muted, fontSize: FontSize.xs, lineHeight: 18 }}>
              {marks > 0
                ? (ur ? `یہ کیریئر آپ کے ${RIASEC_TYPES[result.code[0]].ur} نتیجے اور ${marks}% نمبروں کو ملا کر بنے ہیں۔` : `These careers combine your ${RIASEC_TYPES[result.code[0]].en} result with your ${marks}% marks.`)
                : (ur ? 'نمبر پروفائل میں شامل کریں تاکہ یہ نتیجہ نمبروں کے ساتھ ملایا جا سکے۔' : 'Add your marks on your profile so this result is combined with your academic marks.')}
            </Text>
            {matches.map((m, i) => (
              <View key={m.id || i} style={[styles.between, styles.matchRow, { backgroundColor: c.surface2 }]}>
                <Text numberOfLines={1} style={{ color: c.text, fontSize: FontSize.sm, fontWeight: FontWeight.medium, flex: 1 }}>{i + 1}. {m.title}</Text>
                <Text style={{ color: '#0d6349', fontSize: FontSize.xs }}>{m.matchScore}%</Text>
              </View>
            ))}
            <TouchableOpacity onPress={() => go('dashboard')} style={styles.primary}><Text style={styles.primaryText}>{ur ? 'ڈیش بورڈ پر جائیں' : 'Continue to dashboard'}</Text><ArrowRight size={16} color="#fff" /></TouchableOpacity>
            {allowed('careerAi') && <TouchableOpacity onPress={() => go('careerAi')} style={[styles.ghost, { borderColor: c.border }]}><Sparkles size={16} color={c.text} /><Text style={{ color: c.text, fontWeight: FontWeight.medium }}>{ur ? 'میرے کیریئر میچز دیکھیں' : 'See my career matches'}</Text></TouchableOpacity>}
          </View>
        </>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content:   { padding: Spacing.lg, paddingBottom: 100, gap: Spacing.md },
  title:     { fontFamily: Fonts.display, fontSize: FontSize['2xl'], fontWeight: FontWeight.semibold },
  row:       { flexDirection: 'row', alignItems: 'center', gap: 8 },
  between:   { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  card:      { borderWidth: 1, borderRadius: Radius['2xl'], padding: Spacing.lg, gap: Spacing.md },
  tile:      { borderRadius: Radius.lg, padding: Spacing.md },
  warn:      { flexDirection: 'row', gap: 8, padding: Spacing.md, borderRadius: Radius.lg, backgroundColor: '#fcf6ea' },
  overline:  { color: '#0d6349', fontSize: FontSize.xs, fontWeight: FontWeight.semibold, letterSpacing: 0.5 },
  option:    { minHeight: 48, borderWidth: 1, borderRadius: Radius.lg, paddingHorizontal: Spacing.md, justifyContent: 'center' },
  primary:   { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, height: 42, paddingHorizontal: Spacing.lg, borderRadius: Radius.lg, backgroundColor: Colors.primaryHover },
  primaryText: { color: '#fff', fontWeight: FontWeight.medium, fontSize: FontSize.sm },
  ghost:     { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, height: 42, paddingHorizontal: Spacing.lg, borderRadius: Radius.lg, borderWidth: 1 },
  areaIcon:  { width: 40, height: 40, borderRadius: Radius.lg, backgroundColor: '#ecfdf5', alignItems: 'center', justifyContent: 'center' },
  recBox:    { borderRadius: Radius.lg, paddingHorizontal: Spacing.md, paddingVertical: Spacing.md },
  linkBtn:   { flexDirection: 'row', alignItems: 'center', gap: 5, height: 36, paddingHorizontal: 12, borderRadius: Radius.lg, borderWidth: 1 },
  matchRow:  { borderRadius: Radius.lg, paddingHorizontal: 12, paddingVertical: 8 },
});
