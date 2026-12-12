import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Text, TextInput, TouchableOpacity, View, StyleSheet } from 'react-native';
import { LEVELS, LEVEL_BY_ID, streamsForLevel, normalizeStream, type EducationLevel } from '../config/access';
import { saveEducation, updateProfile, fetchProfile } from '../api/careers';
import { useLanguage } from '../context/LanguageContext';
import { useTheme } from '../context/ThemeContext';
import { Colors, FontSize, FontWeight, Radius, Spacing } from '../utils/theme';
import { percentProblem, passingPercentProblem } from '../auth/accountRules';
import { passProblem } from '../utils/passMarks';
import { InstitutionField } from './InstitutionField';

const NEXT: Record<string, EducationLevel | null> = {
  class8: 'class9', class9: 'class10', class10: 'class11', class11: 'class12',
  class12: 'university', dae: 'university', university: null,
};

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

interface Props {
  initialLevel?: string | null;
  initialStream?: string | null;
  initialInstitution?: string | null;
  submitLabel?: string;
  onSaved: (level: string, extras?: { stream?: string; institution?: string }) => void;
}

/** School, college, polytechnic or university: which institution list a class uses. */
const institutionStage = (lvl: string) => (['class8', 'class9', 'class10'].includes(lvl) ? 'school' : ['class11', 'class12'].includes(lvl) ? 'college' : lvl === 'dae' ? 'polytechnic' : 'university');

export function EducationLevelForm({ initialLevel, initialStream, initialInstitution, submitLabel, onSaved }: Props) {
  const { colors: c } = useTheme();
  const { language } = useLanguage();
  const isUr = language === 'ur';
  const [level, setLevel] = useState(initialLevel || '');
  const [stream, setStream] = useState(normalizeStream(initialStream) || initialStream || '');
  const [institution, setInstitution] = useState(initialInstitution || '');
  const [matricPct, setMatricPct] = useState('');
  const [fscPct, setFscPct] = useState('');
  const [entryTestScore, setEntryTestScore] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!level && initialLevel) setLevel(initialLevel);
    if (!stream && initialStream) setStream(normalizeStream(initialStream) || initialStream);
    if (!institution && initialInstitution) setInstitution(initialInstitution);
  }, [initialLevel, initialStream, initialInstitution]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    fetchProfile().then((p) => {
      if (!p) return;
      if (!level && p.education?.level) setLevel(p.education.level);
      const savedStream = normalizeStream(p.preferredStream || p.education?.stream || '');
      if (!stream && savedStream) setStream(savedStream);
      if (!institution && (p.institution || p.education?.institution)) setInstitution(p.institution || p.education?.institution || '');
      if (!matricPct && p.marks?.matricPct) setMatricPct(String(p.marks.matricPct));
      if (!fscPct && p.marks?.fscPct) setFscPct(String(p.marks.fscPct));
      if (!entryTestScore && p.marks?.entryTestScore) setEntryTestScore(String(p.marks.entryTestScore));
    }).catch(() => {});
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const info = LEVEL_BY_ID[level];
  const streams = streamsForLevel(level);
  const needsMatric = Boolean(level);
  const needsFsc = ['class11', 'class12', 'university'].includes(level);
  const needsEntry = ['class12', 'university'].includes(level);
  // 1st-year students have no FSc result yet: the field is only for someone repeating 1st year.
  const fscRequired = ['class12', 'university'].includes(level);
  // University students have already sat their entry test, so the score is required there.
  const entryRequired = level === 'university';
  // Pass criteria (40% pass mark; 45% Intermediate for university): a failed result cannot select the class.
  const failNote = level ? passProblem(level, { matricPct, fscPct }) : null;
  const canSave = !failNote && Boolean(level && (!streams.length || stream) && institution.trim() && (!needsMatric || Number(matricPct) > 0)
    && (!fscRequired || Number(fscPct) > 0) && (!entryRequired || entryTestScore.trim() !== ''));

  const pickLevel = (id: string) => {
    setLevel(id);
    // A school name makes no sense for a college class (and so on): clear it so the new list shows.
    if (level && institutionStage(level) !== institutionStage(id)) setInstitution('');
    if (!LEVEL_BY_ID[id]?.streams.includes(normalizeStream(stream) || stream)) setStream('');
    setError('');
  };

  const save = async () => {
    if (!canSave) return;
    const marksProblem = percentProblem(matricPct, isUr ? 'میٹرک فیصد' : 'Matric %') || percentProblem(fscPct, isUr ? 'ایف ایس سی فیصد' : 'FSc %')
      || passingPercentProblem(entryTestScore, isUr ? 'اینٹری ٹیسٹ' : 'Entry test score', 'entryTest')
      || passProblem(level, { matricPct, fscPct });
    if (marksProblem) { setError(marksProblem); Alert.alert(isUr ? 'نمبر چیک کریں' : 'Check your marks', marksProblem); return; }
    setBusy(true);
    setError('');
    try {
      await saveEducation({
        level,
        stream: normalizeStream(stream) || stream || null,
        institution: institution.trim() || null,
        startedAt: todayIso(),
        promotionDate: null,
        marks: { matricPct: Number(matricPct) || 0, fscPct: Number(fscPct) || 0, entryTestScore: Number(entryTestScore) || 0 },
      });
      await updateProfile({
        preferredStream: normalizeStream(stream) || stream || undefined,
        institution: institution.trim() || undefined,
        gradeLevel: info?.label || level,
      }).catch(() => {});
      Alert.alert(
        isUr ? 'ڈیٹا محفوظ ہو گیا' : 'Data updated and saved',
        isUr ? 'آپ کی جماعت، گروپ اور ادارہ محفوظ ہو گئے ہیں۔' : 'Your class, stream and institute have been saved. They will stay selected when you come back.',
        [{ text: isUr ? 'آگے بڑھیں' : 'Continue', onPress: () => onSaved(level, { stream: stream || undefined, institution: institution.trim() || undefined }) }],
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : (isUr ? 'محفوظ نہیں ہو سکا۔' : 'Could not save.');
      setError(message);
      Alert.alert(isUr ? 'محفوظ نہیں ہوا' : 'Could not save', message);
    } finally {
      setBusy(false);
    }
  };

  const next = level ? NEXT[level] : null;
  const nextLabel = next ? (isUr ? LEVEL_BY_ID[next]?.labelUr : LEVEL_BY_ID[next]?.label) : '';

  const tiles = useMemo(() => LEVELS, []);

  return (
    <View style={styles.wrap}>
      <Text style={[styles.legend, { color: c.text }]}>{isUr ? 'آپ کس جماعت میں ہیں؟' : 'Which class are you in?'}</Text>
      <View style={styles.grid}>
        {tiles.map((item) => {
          const active = level === item.id;
          return (
            <TouchableOpacity
              key={item.id}
              onPress={() => pickLevel(item.id)}
              style={[styles.tile, { borderColor: active ? Colors.primary : c.border, backgroundColor: active ? Colors.primary + '14' : c.surface }]}
            >
              <Text style={[styles.tileTitle, { color: c.text }]}>{isUr ? item.labelUr : item.label}</Text>
              <Text style={[styles.tileSub, { color: c.muted }]}>{item.sub}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {level && streams.length > 0 && (
        <View style={{ gap: Spacing.sm }}>
          <Text style={[styles.legend, { color: c.text }]}>{isUr ? 'آپ کا گروپ' : 'Your group / stream'}</Text>
          <View style={styles.chipRow}>
            {streams.map((item) => {
              const active = (normalizeStream(stream) || stream) === item;
              return (
                <TouchableOpacity
                  key={item}
                  onPress={() => setStream(item)}
                  style={[styles.chip, { backgroundColor: active ? Colors.primary : c.surface2, borderColor: active ? Colors.primary : c.border }]}
                >
                  <Text style={[styles.chipText, { color: active ? '#ffffff' : c.text }]}>{item}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      )}

      {level ? <InstitutionField level={level} value={institution} onChange={setInstitution} /> : null}

      {level ? (
        <View style={{ gap: Spacing.sm }}>
          <Text style={[styles.legend, { color: c.text }]}>{isUr ? 'بنیادی نمبر / فیصد' : 'Your latest marks / %'}</Text>
          <Text style={[styles.fieldLabel, { color: c.muted }]}>{['class8', 'class9'].includes(level) ? (isUr ? 'آخری امتحان %' : 'Last exam %') : (isUr ? 'میٹرک / او لیول %' : 'Matric / O-Level %')}</Text>
          <TextInput
            value={matricPct}
            onChangeText={setMatricPct}
            keyboardType="numeric"
            placeholder={['class8', 'class9'].includes(level) ? (isUr ? 'آخری امتحان %' : 'Last exam %') : (isUr ? 'میٹرک %' : 'Matric / O-Level %')}
            placeholderTextColor={c.muted}
            style={[styles.input, { color: c.text, borderColor: c.border, backgroundColor: c.surface }]}
          />
          {needsFsc ? (
            <Text style={[styles.fieldLabel, { color: c.muted }]}>
              {level === 'class11'
                ? (isUr ? 'ایف ایس سی پارٹ 1 % (اختیاری — صرف اگر آپ پہلا سال دہرا رہے ہیں)' : 'FSc Part 1 % (optional — only if repeating 1st year)')
                : (isUr ? 'ایف ایس سی / انٹر %' : 'FSc / Inter %')}
            </Text>
          ) : null}
          {needsFsc ? (
            <TextInput
              value={fscPct}
              onChangeText={setFscPct}
              keyboardType="numeric"
              placeholder={isUr ? 'ایف ایس سی / انٹر %' : 'FSc / Inter %'}
              placeholderTextColor={c.muted}
              style={[styles.input, { color: c.text, borderColor: c.border, backgroundColor: c.surface }]}
            />
          ) : null}
          {needsEntry ? (
            <Text style={[styles.fieldLabel, { color: c.muted }]}>
              {entryRequired ? (isUr ? 'اینٹری ٹیسٹ %' : 'Entry test %') : (isUr ? 'اینٹری ٹیسٹ % (اختیاری)' : 'Entry test % (optional)')}
            </Text>
          ) : null}
          {needsEntry ? (
            <TextInput
              value={entryTestScore}
              onChangeText={setEntryTestScore}
              keyboardType="numeric"
              placeholder={isUr ? 'ای کیٹ، ایم ڈی کیٹ، نیٹ یا یونیورسٹی ٹیسٹ' : 'ECAT, MDCAT, NAT or university test'}
              placeholderTextColor={c.muted}
              style={[styles.input, { color: c.text, borderColor: c.border, backgroundColor: c.surface }]}
            />
          ) : null}
          {entryRequired && entryTestScore.trim() === '' ? (
            <Text style={[styles.hint, { color: c.muted }]}>{isUr ? 'یونیورسٹی کے لیے اینٹری ٹیسٹ کے نمبر ضروری ہیں۔' : 'Entry test score is required at university level.'}</Text>
          ) : null}
        </View>
      ) : null}

      {level && next && nextLabel ? (
        <Text style={[styles.hint, { color: c.muted }]}>
          {isUr ? `اگلی جماعت: ${nextLabel}` : `You will move to ${nextLabel} after this class.`}
        </Text>
      ) : null}

      {failNote ? <Text style={styles.error} accessibilityRole="alert">{failNote}</Text> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}

      <TouchableOpacity
        onPress={save}
        disabled={!canSave || busy}
        style={[styles.save, { opacity: !canSave || busy ? 0.5 : 1 }]}
      >
        {busy ? <ActivityIndicator color="#fff" /> : (
          <Text style={styles.saveText}>{submitLabel || (isUr ? 'آگے بڑھیں' : 'Continue')}</Text>
        )}
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.lg },
  legend: { fontSize: FontSize.sm, fontWeight: FontWeight.bold },
  fieldLabel: { fontSize: FontSize.xs, fontWeight: FontWeight.bold, marginBottom: -4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  tile: { width: '48%', minHeight: 78, borderWidth: 1, borderRadius: Radius.lg, padding: Spacing.md, gap: 4 },
  tileTitle: { fontSize: FontSize.sm, fontWeight: FontWeight.bold },
  tileSub: { fontSize: FontSize.xs },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.xs },
  chip: { paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm, borderRadius: Radius.md, borderWidth: 1 },
  chipText: { fontSize: FontSize.xs, fontWeight: FontWeight.bold },
  hint: { fontSize: FontSize.sm },
  error: { color: Colors.danger, fontSize: FontSize.sm },
  save: { height: 48, borderRadius: Radius.lg, backgroundColor: Colors.primary, alignItems: 'center', justifyContent: 'center' },
  saveText: { color: '#fff', fontWeight: FontWeight.bold, fontSize: FontSize.sm },
  input: { height: 46, borderWidth: 1, borderRadius: Radius.md, paddingHorizontal: Spacing.md, fontSize: FontSize.sm },
});
