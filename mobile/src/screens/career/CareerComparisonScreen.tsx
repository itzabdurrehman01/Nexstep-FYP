/**
 * Career Comparison — the mobile version of the website's career/CareerComparisonTool.jsx.
 * Same careers and figures (config/careersData.ts), same presets, the same three views
 * (charts, matrix, AI advisor). Charts are drawn as bars because mobile has no chart library.
 */
import React, { useMemo, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator } from 'react-native';
import { ArrowRightLeft, TrendingUp, Layers, Sparkles, DollarSign, Brain, Globe, Code2, Check, CheckCircle2 } from 'lucide-react-native';
import { useTheme } from '../../context/ThemeContext';
import { FontSize, FontWeight, Radius, Spacing } from '../../utils/theme';
import { SelectField } from '../../components/SelectField';
import { apiClient } from '../../api/client';
import { useCareers } from '../../utils/catalog';
import { PlanBadge, UpgradeCard, usePlan } from '../../components/Premium';
import type { Career } from '../../utils/degreeMatch';

const A = '#179068';
const B = '#e3a03a';
type Cmp = Career;

const PRESETS = [
  { label: 'AI Engineering vs Medicine', a: 'car-1', b: 'car-2' },
  { label: 'Data Science vs CA/Finance', a: 'car-3', b: 'car-5' },
  { label: 'Software vs UI/UX Design', a: 'car-1', b: 'car-7' },
  { label: 'Electrical Eng. vs Medicine', a: 'car-4', b: 'car-2' },
];

type Verdict = { summary: string; idealForA: string; pathAHighlights: string[]; idealForB: string; pathBHighlights: string[] };

interface Props { embedded?: boolean; onNavigate?: (route: string) => void }

/** Career profiles come from the API; only those with comparison metrics can be compared. */
export function CareerComparisonScreen(props: Props) {
  const { colors: c } = useTheme();
  const { plan, isPremium } = usePlan();
  const { data, loading, error, retry } = useCareers();
  const list = useMemo(() => data.filter((x) => x.shortName), [data]);
  // Comparing careers is a Premium feature, as the plans on the payment screen say.
  if (!plan) return <ActivityIndicator color={A} style={{ marginVertical: Spacing.xl }} />;
  if (!isPremium) {
    return (
      <ScrollView style={{ flex: 1, backgroundColor: c.bg }} contentContainerStyle={{ padding: Spacing.md, gap: Spacing.sm }}>
        <PlanBadge plan={plan} />
        <UpgradeCard title="Comparing careers is a Premium feature"
          text="Upgrade to Premium to put two careers side by side: starting pay in PKR, growth, remote work, the skills each needs and an AI verdict."
          onUpgrade={() => props.onNavigate?.('pricing')} />
      </ScrollView>
    );
  }
  if (loading || error) {
    return (
      <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border, alignItems: 'center' }]}>
        {loading ? <ActivityIndicator color={A} /> : (
          <>
            <Text style={{ color: c.text, fontWeight: FontWeight.bold }} accessibilityRole="alert">{error}</Text>
            <TouchableOpacity onPress={retry} accessibilityRole="button"><Text style={{ color: A, fontWeight: FontWeight.bold }}>Try again</Text></TouchableOpacity>
          </>
        )}
      </View>
    );
  }
  return <ComparisonView {...props} COMPARABLE={list} />;
}

function ComparisonView({ embedded = false, COMPARABLE }: Props & { COMPARABLE: Cmp[] }) {
  const { colors: c } = useTheme();
  const [aId, setAId] = useState(COMPARABLE[0]?.id || '');
  const [bId, setBId] = useState(COMPARABLE[1]?.id || '');
  const [usd, setUsd] = useState(false);
  const [tab, setTab] = useState<'charts' | 'matrix' | 'aiVerdict'>('charts');
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const careerA = useMemo(() => COMPARABLE.find((x) => x.id === aId) || COMPARABLE[0], [aId, COMPARABLE]);
  const careerB = useMemo(() => COMPARABLE.find((x) => x.id === bId) || COMPARABLE[1], [bId, COMPARABLE]);
  const presets = PRESETS.filter((p) => COMPARABLE.some((x) => x.id === p.a) && COMPARABLE.some((x) => x.id === p.b));

  if (COMPARABLE.length < 2) {
    return (
      <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border, alignItems: 'center' }]}>
        <Text style={{ color: c.text, fontWeight: FontWeight.bold }}>No careers to compare yet</Text>
        <Text style={{ color: c.muted, fontSize: FontSize.sm, textAlign: 'center' }}>Career comparison needs at least two careers with salary and growth data. Careers will appear here once they are added.</Text>
      </View>
    );
  }

  const conv = (pkr = 0) => (usd ? Math.round((pkr * 12) / 280) : pkr);
  const fmt = (pkr = 0) => (usd ? `$${conv(pkr).toLocaleString()} / yr` : `PKR ${pkr.toLocaleString()} / mo`);
  const card = [styles.card, { backgroundColor: c.surface, borderColor: c.border }];

  const generateVerdict = async () => {
    setAiBusy(true); setAiError(null); setVerdict(null); setTab('aiVerdict');
    try {
      const ask = (x: Cmp) => apiClient.post('/api/career/explain', {
        careerId: x.id, careerTitle: x.title, matchScore: x.avgSalaryPkrMonth ? 75 : 70, factors: {}, explanation: {}, profile: null,
      }).then((r) => r.data);
      const [ra, rb] = await Promise.all([ask(careerA), ask(careerB)]);
      setVerdict({
        summary: `Comparing ${careerA.title} and ${careerB.title} reveals two distinct career vectors tailored for different strengths and contexts.`,
        idealForA: ra.whyThisCareer || `${careerA.title} suits students with strong analytical and technical interests.`,
        pathAHighlights: ra.nextSteps?.length ? ra.nextSteps : ['Complete relevant entry tests', 'Build core technical skills', 'Apply to top universities'],
        idealForB: rb.whyThisCareer || `${careerB.title} suits students with strong interpersonal and scientific aptitude.`,
        pathBHighlights: rb.nextSteps?.length ? rb.nextSteps : ['Prepare for admission requirements', 'Develop specialised knowledge', 'Build practical experience'],
      });
    } catch {
      setAiError('AI comparison failed. Please ensure you are logged in and try again.');
    } finally {
      setAiBusy(false);
    }
  };

  const body = (
    <View style={{ gap: Spacing.lg }}>
      <View style={[styles.card, { backgroundColor: '#12201a', borderColor: '#1e293b' }]}>
        <View style={styles.pill}><ArrowRightLeft size={12} color="#4cc497" /><Text style={{ color: '#4cc497', fontSize: 11, fontWeight: FontWeight.bold }}>Interactive Career Match Engine</Text></View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <Text style={{ color: '#94a3b8', fontSize: 11 }}>Display Salary In:</Text>
          {([[false, 'PKR / Month'], [true, 'USD / Year']] as const).map(([v, l]) => (
            <TouchableOpacity key={l} onPress={() => setUsd(v)} style={[styles.cur, usd === v && { backgroundColor: '#0f7a58' }]}>
              <Text style={{ color: usd === v ? '#fff' : '#94a3b8', fontSize: 11, fontWeight: FontWeight.extrabold }}>{l}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <Text style={{ color: '#fff', fontSize: FontSize.xl, fontWeight: FontWeight.extrabold }}>Career Comparison & Growth Visualizer</Text>
        <Text style={{ color: '#cbd5e1', fontSize: FontSize.sm, lineHeight: 20 }}>Compare salary trajectories, technical skill requirements, market growth projections, and remote work potential side-by-side to make data-backed academic decisions.</Text>
        <Text style={{ color: '#94a3b8', fontSize: 11, fontWeight: FontWeight.bold }}>Popular Comparisons:</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {presets.map((p) => {
            const on = aId === p.a && bId === p.b;
            return (
              <TouchableOpacity key={p.label} onPress={() => { setAId(p.a); setBId(p.b); }} style={[styles.preset, on && { backgroundColor: 'rgba(16,185,129,0.2)', borderColor: 'rgba(16,185,129,0.5)' }]}>
                <Text style={{ color: on ? '#4cc497' : '#cbd5e1', fontSize: 11, fontWeight: FontWeight.bold }}>{p.label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      <Snapshot x={careerA} tag="Career Path A" color={A} money={fmt} onChange={setAId} options={COMPARABLE.filter((o) => o.id !== bId)} label="Select Primary Career:" />
      <TouchableOpacity onPress={() => { setAId(bId); setBId(aId); }} accessibilityLabel="Swap Career A and Career B" style={[styles.swap, { backgroundColor: c.surface, borderColor: c.border }]}>
        <ArrowRightLeft size={16} color={c.text} /><Text style={{ color: c.muted, fontSize: 11, fontWeight: FontWeight.extrabold }}>VS</Text>
      </TouchableOpacity>
      <Snapshot x={careerB} tag="Career Path B" color={B} money={fmt} onChange={setBId} options={COMPARABLE.filter((o) => o.id !== aId)} label="Select Secondary Career:" />

      <View style={{ gap: 6 }}>
        {([['charts', 'Interactive Data Charts', TrendingUp], ['matrix', 'Side-by-Side Matrix & Skills', Layers]] as const).map(([id, l, Icon]) => (
          <TouchableOpacity key={id} onPress={() => setTab(id)} style={[styles.tabBtn, { borderColor: c.border, backgroundColor: tab === id ? '#12201a' : c.surface }]}>
            <Icon size={14} color={tab === id ? '#fff' : c.muted} /><Text style={{ color: tab === id ? '#fff' : c.muted, fontSize: FontSize.xs, fontWeight: FontWeight.extrabold }}>{l}</Text>
          </TouchableOpacity>
        ))}
        <TouchableOpacity onPress={generateVerdict} style={[styles.tabBtn, { borderColor: '#a7f3d0', backgroundColor: tab === 'aiVerdict' ? '#0f7a58' : 'rgba(16,185,129,0.1)' }]}>
          <Sparkles size={14} color={tab === 'aiVerdict' ? '#fff' : '#0d6349'} /><Text style={{ color: tab === 'aiVerdict' ? '#fff' : '#0d6349', fontSize: FontSize.xs, fontWeight: FontWeight.extrabold }}>AI Advisor Recommendation</Text>
        </TouchableOpacity>
      </View>

      {tab === 'charts' && (
        <>
          <View style={card}>
            <Heading Icon={DollarSign} text="Salary Trajectory Comparison" />
            <Text style={{ color: c.muted, fontSize: FontSize.xs }}>Comparing estimated monthly/annual earnings from entry level to senior executive roles</Text>
            {(() => {
              const stages = [
                ['Entry (0-2 yrs)', careerA.avgSalaryPkrMonth, careerB.avgSalaryPkrMonth],
                ['Mid (3-5 yrs)', careerA.avgMidSalaryPkr, careerB.avgMidSalaryPkr],
                ['Senior (6-10 yrs)', careerA.avgSalaryPkrSenior, careerB.avgSalaryPkrSenior],
                ['Executive / Lead', careerA.avgLeadSalaryPkr, careerB.avgLeadSalaryPkr],
              ] as const;
              const max = Math.max(...stages.flatMap(([, x, y]) => [conv(x), conv(y)]));
              const money = (n: number) => (usd ? `$${Math.round(n / 1000)}k` : `${Math.round(n / 1000)}k`);
              return stages.map(([l, x = 0, y = 0]) => <PairBar names={[careerA.shortName || '', careerB.shortName || '']} key={l} label={l} a={conv(x)} b={conv(y)} max={max} fmtVal={money} />);
            })()}
          </View>
          <View style={card}>
            <Heading Icon={Brain} text="Competency & Skill Radar" />
            <Text style={{ color: c.muted, fontSize: FontSize.xs }}>Comparing required strengths across 6 core technical & intellectual dimensions</Text>
            {(careerA.skillsRadar || []).map((s, i) => (
              <PairBar names={[careerA.shortName || '', careerB.shortName || '']} key={s.subject} label={s.subject} a={s.score} b={careerB.skillsRadar?.[i]?.score ?? 50} max={100} />
            ))}
          </View>
          <View style={card}>
            <Heading Icon={Globe} text="Market Growth & AI Resilience Index" />
            <Text style={{ color: c.muted, fontSize: FontSize.xs }}>Key indicators evaluating future stability, automation risk, and global mobility</Text>
            <PairBar names={[careerA.shortName || '', careerB.shortName || '']} label="5-Year Job Demand Growth" a={careerA.fiveYrGrowthPct || 0} b={careerB.fiveYrGrowthPct || 0} max={50} fmtVal={(n) => `+${n}%`} />
            <PairBar names={[careerA.shortName || '', careerB.shortName || '']} label="Remote Work & Freelancing Index" a={careerA.remoteWorkPct || 0} b={careerB.remoteWorkPct || 0} max={100} suffix="%" />
            <PairBar names={[careerA.shortName || '', careerB.shortName || '']} label="AI Replacement Resistance" a={careerA.automationResistance || 0} b={careerB.automationResistance || 0} max={100} suffix="%" />
            <PairBar names={[careerA.shortName || '', careerB.shortName || '']} label="Overseas Visa & Migration Rating" a={careerA.globalMobilityScore || 0} b={careerB.globalMobilityScore || 0} max={100} suffix="/100" />
          </View>
        </>
      )}

      {tab === 'matrix' && (
        <>
          <View style={card}>
            <Heading Icon={Layers} text="Full Attribute Comparison Matrix" />
            <View style={[styles.mRow, { borderBottomColor: c.border }]}>
              <Text style={[styles.mHead, { color: c.muted }]}>Feature / Parameter</Text>
              <Text style={[styles.mCell, { color: A, fontWeight: FontWeight.bold }]}>{careerA.title}</Text>
              <Text style={[styles.mCell, { color: B, fontWeight: FontWeight.bold }]}>{careerB.title}</Text>
            </View>
            {([
              ['Required FSc / Stream', careerA.streamRequired, careerB.streamRequired],
              ['Starting Monthly Salary (PKR)', fmt(careerA.avgSalaryPkrMonth), fmt(careerB.avgSalaryPkrMonth)],
              ['Senior Level Salary (PKR)', fmt(careerA.avgSalaryPkrSenior), fmt(careerB.avgSalaryPkrSenior)],
              ['Avg Tuition Cost (4-5 Yrs)', `PKR ${careerA.tuitionCostPkr}`, `PKR ${careerB.tuitionCostPkr}`],
              ['Degree Time-to-ROI', `${careerA.avgTimeRoIYrs} Years`, `${careerB.avgTimeRoIYrs} Years`],
              ['Work-Life Balance Rating', `${careerA.workLifeBalanceScore} / 10`, `${careerB.workLifeBalanceScore} / 10`],
              ['Remote & USD Earning', `${careerA.remoteWorkPct}% Flexibility`, `${careerB.remoteWorkPct}% Flexibility`],
            ] as const).map(([k, x, y]) => (
              <View key={k} style={[styles.mRow, { borderBottomColor: c.border }]}>
                <Text style={[styles.mHead, { color: c.text }]}>{k}</Text>
                <Text style={[styles.mCell, { color: c.text }]}>{x}</Text>
                <Text style={[styles.mCell, { color: c.text }]}>{y}</Text>
              </View>
            ))}
          </View>
          {[careerA, careerB].map((x, i) => (
            <View key={x.id} style={card}>
              <Heading Icon={Code2} text={`Core Technical Tools: ${x.title}`} />
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {(x.technicalSkills || []).map((s) => (
                  <View key={s} style={[styles.chip, { backgroundColor: c.surface2 }]}><Check size={11} color={i ? B : A} /><Text style={{ color: c.text, fontSize: 11 }}>{s}</Text></View>
                ))}
              </View>
              <Text style={{ color: c.muted, fontSize: 11, fontWeight: FontWeight.extrabold, textTransform: 'uppercase' }}>Key Advantages:</Text>
              {(x.pros || []).map((p) => (
                <View key={p} style={{ flexDirection: 'row', gap: 6 }}><View style={[styles.dot, { backgroundColor: i ? B : A }]} /><Text style={{ color: c.text, fontSize: FontSize.xs, flex: 1 }}>{p}</Text></View>
              ))}
            </View>
          ))}
        </>
      )}

      {tab === 'aiVerdict' && (
        <View style={card}>
          <Heading Icon={Sparkles} text="Gemini AI Career Advisor Synthesis" />
          <Text style={{ color: c.muted, fontSize: FontSize.xs }}>Personalized decision framework analyzing your academic fit between {careerA.title} and {careerB.title}</Text>
          {aiBusy ? (
            <View style={{ alignItems: 'center', gap: 8, paddingVertical: Spacing.lg }}>
              <ActivityIndicator color={A} /><Text style={{ color: c.muted, fontSize: FontSize.xs }}>Synthesizing career comparison using Gemini AI…</Text>
            </View>
          ) : aiError ? (
            <View style={{ gap: 8 }}>
              <Text style={{ color: '#9c4430', fontSize: FontSize.sm }}>{aiError}</Text>
              <TouchableOpacity onPress={generateVerdict} style={[styles.cur, { backgroundColor: '#9c4430', alignSelf: 'flex-start' }]}><Text style={{ color: '#fff', fontWeight: FontWeight.bold }}>Retry</Text></TouchableOpacity>
            </View>
          ) : verdict ? (
            <View style={{ gap: Spacing.md }}>
              <Text style={{ color: c.text, fontSize: FontSize.sm, lineHeight: 20 }}>{verdict.summary}</Text>
              {([[careerA, verdict.idealForA, verdict.pathAHighlights, A], [careerB, verdict.idealForB, verdict.pathBHighlights, B]] as const).map(([x, ideal, list, col]) => (
                <View key={x.id} style={[styles.box, { backgroundColor: c.surface2 }]}>
                  <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}><CheckCircle2 size={14} color={col} /><Text style={{ color: c.text, fontWeight: FontWeight.bold, flex: 1 }}>Choose {x.title} If:</Text></View>
                  <Text style={{ color: c.muted, fontSize: FontSize.xs, lineHeight: 18 }}>{ideal}</Text>
                  {list.map((h) => <Text key={h} style={{ color: c.text, fontSize: FontSize.xs }}><Text style={{ color: col }}>• </Text>{h}</Text>)}
                </View>
              ))}
            </View>
          ) : null}
        </View>
      )}
    </View>
  );

  if (embedded) return body;
  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.bg }} contentContainerStyle={{ padding: Spacing.lg, paddingBottom: 60 }}>
      {body}
    </ScrollView>
  );
}

function PairBar({ names, label, a, b, max, suffix = '', fmtVal }: { names: [string, string]; label: string; a: number; b: number; max: number; suffix?: string; fmtVal?: (n: number) => string }) {
  const { colors: c } = useTheme();
  return (
    <View style={{ gap: 4 }}>
      <Text style={{ color: c.text, fontSize: FontSize.xs, fontWeight: FontWeight.bold }}>{label}</Text>
      {([[names[0], a, A], [names[1], b, B]] as const).map(([name, v, col]) => (
        <View key={col} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <View style={[styles.track, { backgroundColor: c.surface2 }]}>
            <View style={{ width: `${Math.min(100, max ? (v / max) * 100 : 0)}%`, height: '100%', backgroundColor: col, borderRadius: 999 }} />
          </View>
          <Text style={{ color: c.muted, fontSize: 11, width: 118, textAlign: 'right' }} numberOfLines={1}>{name}: {fmtVal ? fmtVal(v) : `${v}${suffix}`}</Text>
        </View>
      ))}
    </View>
  );
}

function Snapshot({ x, tag, color, money, onChange, options, label }: { x: Cmp; tag: string; color: string; money: (n?: number) => string; onChange: (v: string) => void; options: Cmp[]; label: string }) {
  const { colors: c } = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border, borderTopWidth: 3, borderTopColor: color }]}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={{ color, fontSize: 11, fontWeight: FontWeight.extrabold, textTransform: 'uppercase' }}>{tag}</Text>
        <Text style={{ color: c.muted, fontSize: 11 }}>{x.category}</Text>
      </View>
      <SelectField label={label} value={x.id} onChange={onChange} searchPlaceholder="Search careers…"
        options={options.map((o) => ({ value: o.id, label: o.title, hint: o.category }))} />
      {[['Starting Salary:', money(x.avgSalaryPkrMonth)], ['5-Yr Market Demand:', `+${x.fiveYrGrowthPct}% Growth`], ['Remote Work Potential:', `${x.remoteWorkPct}%`], ['Required Stream:', x.streamRequired]].map(([k, v]) => (
        <View key={k} style={styles.kv}>
          <Text style={{ color: c.muted, fontSize: FontSize.xs }}>{k}</Text>
          <Text style={{ color: c.text, fontSize: FontSize.xs, fontWeight: FontWeight.bold, flexShrink: 1, textAlign: 'right' }}>{v}</Text>
        </View>
      ))}
    </View>
  );
}

function Heading({ Icon, text }: { Icon: any; text: string }) {
  const { colors: c } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <Icon size={16} color={A} />
      <Text style={{ color: c.text, fontSize: FontSize.base, fontWeight: FontWeight.bold, flex: 1 }}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: Radius['2xl'], borderWidth: 1, padding: Spacing.lg, gap: Spacing.md },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999, backgroundColor: 'rgba(16,185,129,0.15)' },
  cur: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: Radius.md },
  preset: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: Radius.lg, borderWidth: 1, borderColor: '#334155', backgroundColor: 'rgba(30,41,59,0.8)' },
  kv: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  swap: { alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, borderWidth: 1 },
  tabBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, paddingVertical: 10, borderRadius: Radius.xl, borderWidth: 1 },
  track: { flex: 1, height: 10, borderRadius: 999, overflow: 'hidden' },
  mRow: { flexDirection: 'row', gap: 6, paddingVertical: 8, borderBottomWidth: 1 },
  mHead: { flex: 1.1, fontSize: 11, fontWeight: FontWeight.bold },
  mCell: { flex: 1, fontSize: 11 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999 },
  dot: { width: 6, height: 6, borderRadius: 3, marginTop: 6 },
  box: { borderRadius: Radius.xl, padding: Spacing.md, gap: 6 },
});
