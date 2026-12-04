import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Alert } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Mic, Send, Sparkles, Award, CheckCircle2, RefreshCw } from 'lucide-react-native';
import { useTheme } from '../../context/ThemeContext';
import { Colors, FontSize, FontWeight, Radius, Spacing } from '../../utils/theme';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { FeatureGate } from '../../components/FeatureGate';
import { evaluateInterview, fetchMockInterviewHistory, fetchProfile } from '../../api/careers';
import { createMockInterview, fetchMyMentors, submitMockInterview } from '../../api/features';
import { getQuestionsForCategory, interviewCategoriesFor } from '../../config/interviewQuestions';

const RefreshCwIcon: any = RefreshCw;
const AwardIcon: any = Award;


export function MockInterviewScreen() {
  const { dark, colors: c } = useTheme();
  const [qIndex, setQIndex] = useState(0);
  const [userAnswer, setUserAnswer] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<any>(null);
  const [history, setHistory] = useState<any[]>([]);
  const [answers, setAnswers] = useState<{ question: string; transcript: string }[]>([]);
  // Interview types that fit this class and group (same list as the website).
  const [categories, setCategories] = useState<string[]>(interviewCategoriesFor(null, null));
  const [category, setCategory] = useState<string>(categories[0]);
  const questions = getQuestionsForCategory(category, 5);
  const INTERVIEW_QUESTIONS = questions.map((q) => q.q);

  React.useEffect(() => {
    fetchMockInterviewHistory().then(setHistory).catch(() => {});
    fetchProfile().then((p) => {
      const list = interviewCategoriesFor(p?.education?.level, p?.education?.stream || p?.preferredStream);
      setCategories(list);
      setCategory(list[0]);
    }).catch(() => {});
  }, []);

  const chooseCategory = (next: string) => {
    setCategory(next);
    setQIndex(0);
    setAnswers([]);
    setFeedback(null);
    setUserAnswer('');
  };

  const handleSubmitAnswer = async () => {
    if (!userAnswer.trim()) {
      Alert.alert('Empty Answer', 'Please type or record your interview response.');
      return;
    }
    setIsSubmitting(true);
    try {
      const profile = await fetchProfile().catch(() => null);
      const result = await evaluateInterview({
        question: INTERVIEW_QUESTIONS[qIndex],
        answer: userAnswer.trim(),
        category,
        difficulty: 'Medium',
        profile,
      });
      const nextAnswers = [...answers, { question: INTERVIEW_QUESTIONS[qIndex], transcript: userAnswer.trim() }];
      setAnswers(nextAnswers);
      setFeedback({
        score: `${result.score ?? 0}%`,
        clarityScore: `${result.clarity ?? 0}%`,
        technicalAccuracy: `${result.relevance ?? 0}%`,
        strengths: Array.isArray(result.strengths) ? result.strengths.join(' • ') : result.feedback,
        improvements: Array.isArray(result.weaknesses) ? result.weaknesses.join(' • ') : result.improvedAnswer,
      });
      if (nextAnswers.length >= 2) {
        const mentors = await fetchMyMentors().catch(() => []);
        if (mentors[0]?.id) {
          const saved = await createMockInterview({ mentorId: mentors[0].id, category, answers: nextAnswers }).catch(() => null);
          if (saved?.id) await submitMockInterview(saved.id).catch(() => {});
          fetchMockInterviewHistory().then(setHistory).catch(() => {});
        }
      }
    } catch (error: any) {
      Alert.alert('Evaluation unavailable', error?.response?.data?.error ?? 'Please check your connection and try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleNextQuestion = () => {
    setFeedback(null);
    setUserAnswer('');
    setQIndex((prev) => (prev + 1) % INTERVIEW_QUESTIONS.length);
  };

  return (
    <FeatureGate
      requiredPlan="pro"
      featureName="AI Mock Interview Simulator"
      featureDesc="Practice live interviews with real-time AI evaluation, scoring, and custom feedback."
    >
      <ScrollView style={[styles.container, { backgroundColor: c.bg }]} contentContainerStyle={styles.content}>
        <Animated.View entering={FadeInDown.duration(350)} style={styles.header}>
          <Text style={styles.eyebrow}>AI INTERVIEW SIMULATOR</Text>
          <Text style={[styles.title, { color: c.text }]}>Mock Interview AI</Text>
          <Text style={[styles.subtitle, { color: c.muted }]}>
            Practise the interviews that fit your class, with instant AI scoring.
          </Text>
        </Animated.View>

        <View style={styles.chips}>
          {categories.map((item) => (
            <TouchableOpacity key={item} onPress={() => chooseCategory(item)} style={[styles.chip, { backgroundColor: category === item ? Colors.primary : c.surface2 }]}>
              <Text style={{ color: category === item ? '#06110d' : c.text, fontSize: FontSize.xs, fontWeight: FontWeight.bold }}>{item}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <Card dark={dark} elevated style={styles.card}>
          <Text style={[styles.qBadge, { color: Colors.primary }]}>QUESTION {qIndex + 1} OF {INTERVIEW_QUESTIONS.length}</Text>
          <Text style={[styles.qText, { color: c.text }]}>{INTERVIEW_QUESTIONS[qIndex]}</Text>
          {!!questions[qIndex]?.hint && <Text style={{ color: c.muted, fontSize: FontSize.xs }}>Tip: {questions[qIndex].hint}</Text>}

          <Text style={[styles.label, { color: c.text, marginTop: Spacing.sm }]}>Your Answer Response:</Text>
          <TextInput
            value={userAnswer}
            onChangeText={setUserAnswer}
            placeholder="Type your response here..."
            placeholderTextColor={c.muted}
            multiline
            numberOfLines={4}
            style={[styles.input, { backgroundColor: c.surface2, color: c.text, borderColor: c.border }]}
          />

          <View style={styles.btnRow}>
            <Button
              title={isSubmitting ? "Evaluating..." : "Submit Answer"}
              onPress={handleSubmitAnswer}
              disabled={isSubmitting}
              style={{ flex: 1 }}
            />
            <TouchableOpacity onPress={handleNextQuestion} style={[styles.nextBtn, { backgroundColor: c.surface2, borderColor: c.border }]}>
              <RefreshCwIcon size={18} color={c.text} />
            </TouchableOpacity>
          </View>
        </Card>

        {feedback && (
          <Card dark={dark} elevated style={styles.card}>
            <View style={styles.feedbackHeader}>
              <AwardIcon color={Colors.primary} size={24} />
              <Text style={[styles.feedbackTitle, { color: c.text }]}>AI Evaluation Feedback</Text>
            </View>
            <Text style={[styles.scoreText, { color: Colors.primary }]}>Overall Match Score: {feedback.score}</Text>

            <View style={styles.btnRow}>
              <View style={[styles.metricChip, { backgroundColor: c.surface2 }]}>
                <Text style={[styles.label, { color: c.muted }]}>Clarity</Text>
                <Text style={[styles.qText, { color: c.text }]}>{feedback.clarityScore}</Text>
              </View>
              <View style={[styles.metricChip, { backgroundColor: c.surface2 }]}>
                <Text style={[styles.label, { color: c.muted }]}>Technical</Text>
                <Text style={[styles.qText, { color: c.text }]}>{feedback.technicalAccuracy}</Text>
              </View>
            </View>

            <Text style={[styles.label, { color: c.text, marginTop: 4 }]}>Strengths:</Text>
            <Text style={[styles.fbRow, { color: c.muted }]}>{feedback.strengths}</Text>

            <Text style={[styles.label, { color: c.text, marginTop: 4 }]}>Areas for Improvement:</Text>
            <Text style={[styles.fbRow, { color: c.muted }]}>{feedback.improvements}</Text>
            
            <Button title="Next Interview Question" onPress={handleNextQuestion} variant="secondary" />
          </Card>
        )}
        {history.length > 0 && (
          <Card dark={dark} elevated style={styles.card}>
            <Text style={[styles.feedbackTitle, { color: c.text }]}>Saved interviews</Text>
            {history.map((h) => (
              <Text key={h.id} style={{ color: c.muted }}>{h.category || 'Interview'} · {h.status || 'submitted'}</Text>
            ))}
          </Card>
        )}
      </ScrollView>
    </FeatureGate>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: Spacing['2xl'], paddingBottom: 60, gap: Spacing.lg },
  header: { gap: Spacing.xs },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.xs },
  chip: { paddingHorizontal: Spacing.md, paddingVertical: 8, borderRadius: Radius.lg },
  eyebrow: { color: Colors.primary, fontSize: FontSize.xs, letterSpacing: 1.2, fontWeight: FontWeight.extrabold },
  title: { fontSize: FontSize['3xl'], fontWeight: FontWeight.extrabold },
  subtitle: { fontSize: FontSize.sm, lineHeight: 20 },
  card: { padding: Spacing.xl, borderRadius: Radius['2xl'], gap: Spacing.sm },
  questionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  qBadge: { color: Colors.primary, fontSize: FontSize.xs, fontWeight: FontWeight.extrabold },
  qText: { fontSize: FontSize.base, fontWeight: FontWeight.bold, lineHeight: 24 },
  label: { fontSize: FontSize.xs, fontWeight: FontWeight.bold },
  input: { borderWidth: 1, borderRadius: Radius.lg, paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm, fontSize: FontSize.sm },
  textarea: { minHeight: 110, textAlignVertical: 'top' },
  btnRow: { flexDirection: 'row', gap: Spacing.sm, alignItems: 'center' },
  nextBtn: { width: 44, height: 44, borderRadius: Radius.lg, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  metricChip: { flex: 1, padding: Spacing.sm, borderRadius: Radius.md, gap: 2, alignItems: 'center' },
  feedbackHeader: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
  feedbackTitle: { fontSize: FontSize.base, fontWeight: FontWeight.bold },
  scoreText: { fontSize: FontSize.sm, fontWeight: FontWeight.bold },
  feedbackBox: { padding: Spacing.md, borderRadius: Radius.lg, gap: Spacing.xs },
  fbRow: { fontSize: FontSize.xs, lineHeight: 18 },
});
