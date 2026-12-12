import React, { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useTheme } from '../../context/ThemeContext';
import { Colors, FontSize, FontWeight, Radius, Spacing, Fonts } from '../../utils/theme';
import { Card } from '../../components/Card';
import { apiClient } from '../../api/client';
import { passResult } from '../../auth/accountRules';
import { useLanguage } from '../../context/LanguageContext';

/** One test option from /api/mock-test/options (same list the website shows). */
type TestOption = { id: string; label: string; desc: string; subjects: string[]; kind: 'placement' | 'entry'; questionCount: number; predictedScore?: number | null };

const prettyTestType = (id: string) => (String(id).startsWith('PLACEMENT_') ? 'Starting test' : id);

type ViewName = 'home' | 'setup' | 'test' | 'result';

export function EntryTestPrepScreen() {
  const { dark, colors: c } = useTheme();
  const [view, setView] = useState<ViewName>('home');
  const { language } = useLanguage();
  const ur = language === 'ur';
  const [test, setTest] = useState<TestOption | null>(null);
  const [tests, setTests] = useState<TestOption[] | null>(null);
  const [placement, setPlacement] = useState<{ completed: boolean; lastScore: number | null } | null>(null);
  const [subject, setSubject] = useState('');
  const [questionCount, setQuestionCount] = useState(10);
  const [session, setSession] = useState<any>(null);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [history, setHistory] = useState<any[]>([]);
  const [result, setResult] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [startedAt, setStartedAt] = useState<number>(0);

  useEffect(() => {
    apiClient.get('/api/mock-test/options').then(({ data }) => {
      setTests(Array.isArray(data?.data) ? data.data : []);
      setPlacement(data?.placement ?? null);
    }).catch(() => setTests([]));
    apiClient.get('/api/mock-test/history').then(({ data }) => setHistory(Array.isArray(data?.data) ? data.data : [])).catch(() => {});
  }, [view]);

  const openTest = (item: TestOption) => {
    setTest(item);
    setSubject('');
    setError('');
    setQuestionCount(Math.min(item.kind === 'placement' ? item.questionCount : 10, item.questionCount || 10));
    setView('setup');
  };

  const start = async () => {
    if (!test) return;
    setLoading(true);
    setError('');
    try {
      const { data } = await apiClient.post('/api/mock-test/start', {
        testType: test.id, questionCount, ...(subject ? { subject } : {}),
      });
      setSession(data);
      setStartedAt(Date.now());
      setAnswers({});
      setIndex(0);
      setView('test');
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Could not start this practice test.');
    } finally { setLoading(false); }
  };

  const finish = async () => {
    if (!session) return;
    setLoading(true);
    try {
      const payload = session.questions.map((question: any) => ({ questionId: question.id, chosen: answers[question.id] || null }));
      const { data } = await apiClient.post(`/api/mock-test/${session.sessionId}/finish`, { answers: payload, timeTakenSecs: startedAt ? Math.round((Date.now() - startedAt) / 1000) : undefined });
      setResult(data);
      setView('result');
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Could not score this test.');
    } finally { setLoading(false); }
  };

  if (view === 'setup' && test) {
    return (
      <ScrollView style={{ backgroundColor: c.bg }} contentContainerStyle={styles.content}>
        <TouchableOpacity onPress={() => setView('home')}><Text style={{ color: Colors.primary }}>Back</Text></TouchableOpacity>
        <Text style={[styles.title, { color: c.text }]}>{test.label}</Text>
        <Text style={{ color: c.muted }}>{test.desc}</Text>
        <Text style={[styles.label, { color: c.text }]}>Subject</Text>
        <View style={styles.chips}>
          <TouchableOpacity onPress={() => setSubject('')} style={[styles.chip, { backgroundColor: subject === '' ? Colors.primary : c.surface2 }]}>
            <Text style={{ color: subject === '' ? '#06110d' : c.text, fontWeight: FontWeight.bold, fontSize: FontSize.xs }}>Mixed</Text>
          </TouchableOpacity>
          {test.subjects.map((item) => (
            <TouchableOpacity key={item} onPress={() => setSubject(item)} style={[styles.chip, { backgroundColor: subject === item ? Colors.primary : c.surface2 }]}>
              <Text style={{ color: subject === item ? '#06110d' : c.text, fontWeight: FontWeight.bold, fontSize: FontSize.xs }}>{item}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <Text style={[styles.label, { color: c.text }]}>Questions: {questionCount}</Text>
        <View style={styles.chips}>
          {/* Never offer more questions than the bank has for this test. */}
          {Array.from(new Set([5, 10, 20, test.questionCount].filter((n) => n > 0 && n <= Math.max(5, test.questionCount)))).sort((a, b) => a - b).map((count) => (
            <TouchableOpacity key={count} onPress={() => setQuestionCount(count)} style={[styles.chip, { backgroundColor: questionCount === count ? Colors.primary : c.surface2 }]}>
              <Text style={{ color: questionCount === count ? '#06110d' : c.text, fontWeight: FontWeight.bold }}>{count}</Text>
            </TouchableOpacity>
          ))}
        </View>
        {!!error && <Text style={{ color: Colors.danger }}>{error}</Text>}
        <TouchableOpacity onPress={start} disabled={loading} style={[styles.button, { backgroundColor: Colors.primary }]}>
          {loading ? <ActivityIndicator color="#06110d" /> : <Text style={styles.buttonText}>Start practice test</Text>}
        </TouchableOpacity>
      </ScrollView>
    );
  }

  if (view === 'test' && session?.questions?.length) {
    const question = session.questions[index];
    const chosen = answers[question.id];
    return (
      <ScrollView style={{ backgroundColor: c.bg }} contentContainerStyle={styles.content}>
        <Text style={{ color: c.muted }}>{index + 1} / {session.questions.length} · {question.subject}</Text>
        {(question as any).source === 'ai' && <Text style={{ color: c.muted, fontSize: 11 }}>AI-generated · past-paper style</Text>}
        <Text style={[styles.question, { color: c.text }]}>{question.question}</Text>
        {Object.entries(question.options || {}).map(([key, value]) => (
          <TouchableOpacity key={key} onPress={() => setAnswers((prev) => ({ ...prev, [question.id]: key }))} style={[styles.option, { borderColor: chosen === key ? Colors.primary : c.border, backgroundColor: chosen === key ? Colors.primary + '22' : c.surface }]}>
            <Text style={{ color: c.text }}>{key}. {String(value)}</Text>
          </TouchableOpacity>
        ))}
        {!!error && <Text style={{ color: Colors.danger }}>{error}</Text>}
        <View style={styles.row}>
          <TouchableOpacity disabled={index === 0} onPress={() => setIndex(index - 1)} style={[styles.button, { backgroundColor: c.surface2, flex: 1 }]}>
            <Text style={{ color: c.text, fontWeight: FontWeight.bold, textAlign: 'center' }}>Previous</Text>
          </TouchableOpacity>
          {index < session.questions.length - 1 ? (
            <TouchableOpacity onPress={() => setIndex(index + 1)} style={[styles.button, { backgroundColor: Colors.primary, flex: 1 }]}>
              <Text style={styles.buttonText}>Next</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity onPress={finish} disabled={loading} style={[styles.button, { backgroundColor: Colors.primary, flex: 1 }]}>
              <Text style={styles.buttonText}>{loading ? 'Scoring…' : 'Finish'}</Text>
            </TouchableOpacity>
          )}
        </View>
      </ScrollView>
    );
  }

  if (view === 'result' && result) {
    return (
      <ScrollView style={{ backgroundColor: c.bg }} contentContainerStyle={styles.content}>
        <Text style={[styles.title, { color: c.text }]}>{result.scorePct}%</Text>
        {(() => {
          const outcome = typeof result.passed === 'boolean'
            ? { passed: result.passed, passMark: result.passMark, label: result.passed ? 'Pass' : 'Fail' }
            : passResult(result.scorePct, result.testType || session?.testType);
          return <Text style={{ color: outcome.passed ? Colors.success : Colors.danger, fontWeight: FontWeight.bold }}>{outcome.label} · pass mark {outcome.passMark}%</Text>;
        })()}
        <Text style={{ color: c.muted }}>{result.message}</Text>
        <Text style={{ color: c.text }}>Correct {result.correct} · Incorrect {result.incorrect} · Skipped {result.skipped}</Text>
        <TouchableOpacity onPress={() => { setView('home'); setSession(null); setResult(null); }} style={[styles.button, { backgroundColor: Colors.primary }]}>
          <Text style={styles.buttonText}>Back to tests</Text>
        </TouchableOpacity>
      </ScrollView>
    );
  }

  return (
    <ScrollView style={{ backgroundColor: c.bg }} contentContainerStyle={styles.content}>
      <Text style={styles.eyebrow}>{ur ? 'موک ٹیسٹ' : 'MOCK TESTS'}</Text>
      <Text style={[styles.title, { color: c.text }]}>{ur ? 'اپنی جماعت کے مطابق ٹیسٹ دیں' : 'Mock tests for your class'}</Text>
      <Text style={{ color: c.muted }}>{ur ? 'پہلے آغاز کا ٹیسٹ دیں، پھر اپنے گروپ کے داخلہ ٹیسٹ کی مشق کریں۔' : "Start with your class's starting test, then practise the entry tests that fit your group. Results are saved for your class."}</Text>
      {tests === null && <ActivityIndicator color={Colors.primary} />}

      {/* Starting test — always first */}
      {(tests || []).filter((item) => item.kind === 'placement').map((item) => (
        <TouchableOpacity key={item.id} onPress={() => openTest(item)}>
          <Card dark={dark} elevated style={[styles.card, { borderWidth: 2, borderColor: Colors.primary }]}>
            <Text style={[styles.cardTitle, { color: c.text }]}>{item.label}</Text>
            <Text style={{ color: c.muted, fontSize: FontSize.sm }}>{item.desc} {item.questionCount} questions · {item.subjects.join(', ')}</Text>
            {placement?.completed && <Text style={{ color: Colors.primary, fontSize: FontSize.xs, fontWeight: FontWeight.bold }}>Last score: {Math.round(Number(placement.lastScore))}%</Text>}
            <Text style={{ color: Colors.primary, fontWeight: FontWeight.bold, marginTop: Spacing.xs }}>{placement?.completed ? 'Retake starting test →' : 'Start starting test →'}</Text>
          </Card>
        </TouchableOpacity>
      ))}

      {tests && tests.some((item) => item.kind === 'entry') && <Text style={[styles.label, { color: c.text }]}>{ur ? 'آپ کے گروپ کے داخلہ ٹیسٹ' : 'Entry tests for your group'}</Text>}
      {tests && !tests.some((item) => item.kind === 'entry') && (
        <Text style={{ color: c.muted, fontSize: FontSize.sm }}>{ur ? 'داخلہ ٹیسٹ جماعت 11 اور 12، ڈی اے ای اور یونیورسٹی کے لیے ہیں۔' : 'Entry-test practice opens in Class 11. Until then, the starting test shows where to focus.'}</Text>
      )}
      {(tests || []).filter((item) => item.kind === 'entry').map((item) => (
        <TouchableOpacity key={item.id} onPress={() => openTest(item)}>
          <Card dark={dark} elevated style={styles.card}>
            <Text style={[styles.cardTitle, { color: c.text }]}>{item.label}</Text>
            <Text style={{ color: c.muted, fontSize: FontSize.sm }}>{item.desc}</Text>
            {typeof item.predictedScore === 'number' && <Text style={{ color: '#0d6349', fontSize: FontSize.xs, fontWeight: FontWeight.semibold }}>Predicted score: about {item.predictedScore}%</Text>}
            <Text style={{ color: c.muted, fontSize: FontSize.xs }}>{item.subjects.join(' · ')}</Text>
          </Card>
        </TouchableOpacity>
      ))}
      {history.length > 0 && <Text style={[styles.label, { color: c.text }]}>Recent Sessions</Text>}
      {history.slice(0, 5).map((sessionRow, i) => {
        const pct = Math.round(Number(sessionRow.score_pct) || 0);
        return (
          <View key={sessionRow.id || i} style={[styles.sessionRow, { backgroundColor: c.surface, borderColor: c.border }]}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: c.text, fontWeight: FontWeight.semibold }}>
                {prettyTestType(sessionRow.test_type)}
                {sessionRow.subject_filter ? <Text style={{ color: c.muted, fontSize: FontSize.xs }}>{`  · ${sessionRow.subject_filter}`}</Text> : null}
              </Text>
              <Text style={{ color: c.muted, fontSize: FontSize.xs }}>
                {sessionRow.total_questions} questions{sessionRow.started_at ? ` · ${new Date(sessionRow.started_at).toLocaleDateString('en-PK')}` : ''}
              </Text>
            </View>
            <Text style={{ fontSize: FontSize.xl, fontWeight: FontWeight.extrabold, color: pct >= 70 ? Colors.primary : pct >= 50 ? Colors.warning : Colors.danger }}>{pct}%</Text>
          </View>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing['2xl'], paddingBottom: 80, gap: Spacing.sm },
  eyebrow: { color: Colors.primary, fontSize: FontSize.xs, letterSpacing: 1.2, fontWeight: FontWeight.extrabold },
  title: { fontFamily: Fonts.display, fontSize: FontSize['2xl'], fontWeight: FontWeight.extrabold },
  label: { marginTop: Spacing.sm, fontWeight: FontWeight.bold },
  sessionRow: { flexDirection: 'row', alignItems: 'center', padding: Spacing.md, borderRadius: Radius.lg, borderWidth: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.xs },
  chip: { paddingHorizontal: Spacing.md, paddingVertical: 8, borderRadius: Radius.lg },
  button: { marginTop: Spacing.md, borderRadius: Radius.xl, padding: Spacing.md, alignItems: 'center' },
  buttonText: { color: '#06110d', fontWeight: FontWeight.bold, textAlign: 'center' },
  card: { padding: Spacing.lg },
  cardTitle: { fontWeight: FontWeight.bold, fontSize: FontSize.base },
  question: { fontSize: FontSize.lg, fontWeight: FontWeight.bold, lineHeight: 26 },
  option: { borderWidth: 1, borderRadius: Radius.lg, padding: Spacing.md },
  row: { flexDirection: 'row', gap: Spacing.sm },
});
