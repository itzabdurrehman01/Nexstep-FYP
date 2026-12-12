import React, { useState, useEffect, useMemo } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  Target, FileText, GraduationCap, Mic, Bot, ArrowRight, ArrowUpRight, Check, Search, Lightbulb,
} from 'lucide-react';
import { translations }          from '../../data/translations.js';
import { DashboardSkeleton }      from '../common/Skeletons.jsx';
import { JourneyPanel }           from '../dashboard/JourneyPanel.jsx';
import { RouteNote }              from '../career/RouteNote.jsx';
import { computeRoadmapProgress, loadRoadmapAsync } from '../../services/roadmapService.js';
import { useLiveRefresh } from '../../utils/liveData.js';
import { isPageAllowedForLevel, normalizeStream, levelLabel } from '../../config/educationLevels.js';
import { quickActionsForLevel } from '../../config/classSuggestions.js';
import { NAV_ITEMS, navLabel } from '../../config/navigation.js';
import { useAuth } from '../../context/AuthContext.jsx';

/** Ten segments that fill in: a calmer readiness meter than a ring. */
function SegmentMeter({ value }) {
  const reduce = useReducedMotion();
  const filled = Math.round(Math.max(0, Math.min(100, value)) / 10);
  return (
    <div className="dash-meter" role="img" aria-label={`${value} out of 100`}>
      {Array.from({ length: 10 }, (_, i) => (
        <motion.span key={i} className={i < filled ? 'is-on' : ''}
          initial={reduce ? false : { scaleY: 0.2, opacity: 0 }} animate={{ scaleY: 1, opacity: 1 }}
          transition={{ duration: 0.35, delay: 0.25 + i * 0.05 }} />
      ))}
    </div>
  );
}

/** A thin bar that draws itself in. */
function Bar({ pct, tone = 'green' }) {
  const reduce = useReducedMotion();
  return (
    <div className="dash-bar" aria-hidden="true">
      <motion.span className={`tone-${tone}`} initial={reduce ? false : { width: 0 }} animate={{ width: `${Math.max(0, Math.min(100, pct))}%` }} transition={{ duration: 0.8, ease: [0.2, 0.7, 0.2, 1] }} />
    </div>
  );
}

const todayLabel = (lang) => new Date().toLocaleDateString(lang === 'ur' ? 'ur-PK' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long' });

export function DashboardTab({ profile, onNavigate, lang }) {
  const t = translations[lang];
  const [loading]                        = useState(false);
  const [roadmapData, setRoadmapData]    = useState(null);
  const [interviews,  setInterviews]     = useState([]);
  const [serverProgress, setServerProgress] = useState(null);
  const [placement,   setPlacement]      = useState(null);

  // The server's Career AI ranking: the same list the Career AI page and the mobile app show.
  const [matches, setMatches] = useState([]);
  const loadMatches = () => {
    fetch('/api/career-ai/matches?sort=balanced', { credentials: 'include' })
      .then(r => r.ok ? r.json() : null)
      .then(d => { if (Array.isArray(d?.data)) setMatches(d.data); })
      .catch(() => {});
  };
  useEffect(() => { loadMatches(); }, [profile]); // eslint-disable-line react-hooks/exhaustive-deps

  // DAE / TEVTA students: degrees that fit their trade, from NexStep's career-fit model (O*NET knowledge profiles).
  const [degreeFit, setDegreeFit] = useState(null);
  useEffect(() => {
    let alive = true;
    fetch('/api/career-ai/degrees', { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (alive) setDegreeFit(d?.trade && Array.isArray(d.data) && d.data.length ? d : null); })
      .catch(() => {});
    return () => { alive = false; };
  }, [profile]);

  const topCareers = useMemo(() => matches.slice(0, 3).map((row) => ({
    ...(row.career || {}),
    score: Math.round(Number(row.score) || 0),
    factors: Array.isArray(row.factors) ? row.factors : [],
    have: Array.isArray(row.have) ? row.have : [],
    missing: Array.isArray(row.missing) ? row.missing : [],
  })), [matches]);
  const topCareer = topCareers[0] ?? null;

  const careerScore   = topCareer?.score ?? 0;
  const missingSkills = topCareer?.missing ?? [];
  const matchingSkills = topCareer?.have ?? [];
  const skillTotal = matchingSkills.length + missingSkills.length;
  const skillMatchPct = skillTotal ? Math.round((matchingSkills.length / skillTotal) * 100) : 0;
  // skill match only means something once the student has added skills
  const hasSkills = Array.isArray(profile?.skills) && profile.skills.length > 0;
  const factors = topCareer?.factors?.length ? topCareer.factors : null;

  const profilePct = useMemo(() => {
    const checks = [
      profile?.name, profile?.city, profile?.preferredStream,
      profile?.topRiasecCluster, profile?.marks?.matricPct,
      profile?.marks?.fscPct,    profile?.targetCareer, profile?.goals,
      Array.isArray(profile?.skills) && profile.skills.length > 0,
    ];
    return Math.round(checks.filter(Boolean).length / checks.length * 100);
  }, [profile]);

  const profileChecks = useMemo(() => ([
    { label: 'Full Name',         done: !!profile?.name },
    { label: 'City',              done: !!profile?.city },
    { label: 'Academic Stream',   done: !!profile?.preferredStream },
    { label: 'RIASEC Cluster',    done: !!profile?.topRiasecCluster },
    { label: 'Matric Marks',      done: !!profile?.marks?.matricPct },
    { label: 'FSc / Inter Marks', done: !!profile?.marks?.fscPct },
    { label: 'Skills List',       done: Array.isArray(profile?.skills) && profile.skills.length > 0 },
    { label: 'Target Career',     done: !!profile?.targetCareer },
    { label: 'Goals & Vision',    done: !!profile?.goals },
  ]), [profile]);

  // Server first (same roadmap the mobile app edits), local copy only when offline.
  const loadRoadmapProgress = () => {
    loadRoadmapAsync()
      .then((saved) => setRoadmapData(saved?.milestones ? computeRoadmapProgress(saved.milestones) : null))
      .catch(() => {});
  };
  useEffect(() => { loadRoadmapProgress(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Has the student taken their class's starting test yet?
  useEffect(() => {
    fetch('/api/mock-test/options')
      .then(r => r.ok ? r.json() : null)
      .then(d => setPlacement(d?.placement ?? null))
      .catch(() => {});
  }, [profile?.education?.level]);

  useEffect(() => {
    fetch('/api/interviews', { credentials: 'include' })
      .then(r => r.ok ? r.json() : null)
      .then(d => { if (Array.isArray(d?.data)) setInterviews(d.data.slice(0, 3)); })
      .catch(() => {});
  }, []);

  // The server's readiness is the one number the mobile app and Progress page show too.
  const loadServerProgress = () => {
    fetch('/api/progress', { credentials: 'include' })
      .then(r => r.ok ? r.json() : null)
      .then(d => { if (d?.current) setServerProgress(d.current); })
      .catch(() => {});
  };
  useEffect(() => { loadServerProgress(); }, [profile]); // eslint-disable-line react-hooks/exhaustive-deps

  // Live refresh: roadmap, starting test and interviews follow saves made anywhere.
  useLiveRefresh(() => {
    loadServerProgress();
    loadMatches();
    loadRoadmapProgress();
    fetch('/api/mock-test/options')
      .then(r => r.ok ? r.json() : null)
      .then(d => setPlacement(d?.placement ?? null))
      .catch(() => {});
    fetch('/api/interviews', { credentials: 'include' })
      .then(r => r.ok ? r.json() : null)
      .then(d => { if (Array.isArray(d?.data)) setInterviews(d.data.slice(0, 3)); })
      .catch(() => {});
  });

  const readinessScore = typeof serverProgress?.readinessScore === 'number' ? serverProgress.readinessScore : Math.round(
    careerScore * 0.4 + profilePct * 0.3 + (roadmapData?.pct ?? 0) * 0.3
  );

  const { user: authUser } = useAuth();
  const greet = () => {
    const h = new Date().getHours();
    if (h < 12) return lang === 'ur' ? 'صبح بخیر' : 'Good morning';
    if (h < 17) return lang === 'ur' ? 'دوپہر بخیر' : 'Good afternoon';
    return lang === 'ur' ? 'شام بخیر' : 'Good evening';
  };

  const firstName = profile?.name?.split(' ')[0] || authUser?.firstName || authUser?.name?.split(' ')[0] || 'Student';

  const studentLevel = profile?.education?.level || null;
  const hasBoardMarks = !['class8', 'class9'].includes(studentLevel); // no Matric result before Class 10
  const setupSteps = [
    { done: !!(profile?.education?.level || profile?.educationLevel), label: 'Grade / class saved', action: 'Set your class', tab: 'pathway' },
    ...(studentLevel ? [{ done: !!placement?.completed, label: 'Starting test taken', action: 'Take your starting test', tab: 'entryTestPrep' }] : []),
    { done: !!profile?.city, label: 'City saved', action: 'Add your city', tab: 'onboarding' },
    ...(hasBoardMarks ? [{ done: !!(profile?.marks?.matricPct || profile?.marks?.fscPct), label: 'Marks saved', action: 'Add your marks', tab: 'onboarding' }] : []),
    { done: Number(profile?.budgetAnnualPkr) > 0, label: 'Budget saved', action: 'Add your annual budget', tab: 'onboarding' },
    { done: Array.isArray(profile?.interests) && profile.interests.length > 0, label: 'Interests saved', action: 'Add your interests', tab: 'onboarding' },
    { done: !!profile?.topRiasecCluster, label: 'Interest quiz completed', action: 'Take the 30-question quiz', tab: 'quiz' },
  ];
  const upcomingActions = setupSteps.filter((s) => !s.done).map((s) => ({ title: s.action, tab: s.tab }));
  if (profile?.topRiasecCluster && (studentLevel === 'class8')) upcomingActions.push({ title: 'Choose your Matric group using your quiz result', tab: 'grade8Matric' });
  if (profile?.topRiasecCluster && (studentLevel === 'class9' || studentLevel === 'class10')) upcomingActions.push({ title: 'Check which FSc stream your marks and quiz allow', tab: 'grade8Matric' });
  if (studentLevel === 'class11' || studentLevel === 'class12') upcomingActions.push({ title: 'Map your FSc marks to careers and universities', tab: 'fscMapper' });
  const can = (tab) => isPageAllowedForLevel(tab, studentLevel);

  const recommendedActions = [
    {
      icon: Lightbulb, iconBg: 'bg-amber-100 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400',
      title: 'Take the interest quiz',
      desc: profile?.topRiasecCluster ? 'Retake it any time to refresh your recommended fields' : 'Find the fields that suit you in about 8 minutes',
      tab: 'quiz', cta: 'Start Now',
      done: !!profile?.topRiasecCluster,
    },
    {
      icon: FileText, iconBg: 'bg-blue-100 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400',
      title: 'Build Your Professional Resume',
      desc: 'Create a polished CV with our AI resume builder',
      tab: 'resume', cta: 'Build Resume',
      done: false,
    },
    {
      icon: GraduationCap, iconBg: 'bg-emerald-100 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400',
      title: 'Browse Top Scholarships',
      desc: '50+ scholarships matching your profile — worth exploring',
      tab: 'scholarships', cta: 'Explore',
      done: false,
    },
    {
      icon: Mic, iconBg: 'bg-blue-100 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400',
      title: 'Practice 1 Mock Interview',
      desc: interviews.length > 0 ? 'Build on your last score and improve' : 'Get AI-powered feedback on your interview skills',
      tab: 'mockInterview', cta: 'Start Interview',
      done: false,
    },
    {
      icon: Search, iconBg: 'bg-emerald-100 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400',
      title: 'Explore Career Options',
      desc: topCareer ? `See 5+ careers similar to ${topCareer.title.split(' ').slice(0, 2).join(' ')}` : 'Discover top careers matching your profile',
      tab: 'careerAi', cta: 'Browse Careers',
      done: false,
    },
  ];

  const readinessLabel = readinessScore >= 70 ? 'Career-Ready' : readinessScore >= 40 ? 'On Track' : 'Getting Started';
  const readinessNote = readinessScore >= 70
    ? 'Strong profile — focus on skill mastery and roadmap execution.'
    : readinessScore >= 40
      ? 'Good foundation — complete your profile and build your roadmap.'
      : 'Start by completing your profile to unlock personalized guidance.';


  if (loading) return <DashboardSkeleton />;

  // ── What to do next: one clear step, then the two after it ──
  const nextSteps = [
    ...(studentLevel && placement && !placement.completed
      ? [{ title: lang === 'ur' ? 'اپنی جماعت کا آغاز کا ٹیسٹ دیں' : 'Take your starting test', note: lang === 'ur' ? 'تقریباً 12 سوال — پتہ چلے گا کس مضمون پر توجہ دیں۔' : 'About 12 questions. It shows which subjects need your attention first.', tab: 'entryTestPrep', cta: lang === 'ur' ? 'ٹیسٹ شروع کریں' : 'Start the test' }]
      : []),
    ...upcomingActions.map((a) => ({ title: a.title, note: '', tab: a.tab, cta: 'Do it now' })),
    ...(topCareer && can('careerRoadmap') && !roadmapData ? [{ title: `Plan your way to ${topCareer.title}`, note: 'Turn your top match into a roadmap of tasks and deadlines.', tab: 'careerRoadmap', cta: 'Build roadmap' }] : []),
  ].filter((s) => can(s.tab));
  const focus = nextSteps[0] || { title: topCareer ? `Keep going towards ${topCareer.title}` : 'Explore careers that fit you', note: 'Your profile is complete. Compare careers, universities and scholarships.', tab: can('careerAi') ? 'careerAi' : 'universities', cta: 'Open' };
  const then = nextSteps.slice(1, 3);

  const ledger = [
    { label: 'Best career match', value: careerScore, suffix: '%', sub: topCareer?.title ?? 'Take the quiz to see matches', tab: 'careerAi' },
    { label: 'Profile complete', value: profilePct, suffix: '%', sub: `${profileChecks.filter((c) => c.done).length} of ${profileChecks.length} details`, tab: 'onboarding' },
    { label: 'Roadmap done', value: roadmapData?.pct ?? 0, suffix: '%', sub: roadmapData ? `${roadmapData.doneTasks} of ${roadmapData.totalTasks} tasks` : 'Not started', tab: 'careerRoadmap' },
    { label: 'Skills you have', value: topCareer ? skillMatchPct : 0, suffix: '%', sub: `${missingSkills.length} to learn`, tab: 'skillGap', needsSkills: true },
  ].filter((s) => can(s.tab) && (hasSkills || !s.needsSkills));

  const shortcuts = [...new Set([...quickActionsForLevel(studentLevel), ...recommendedActions.map((a) => a.tab)])]
    .filter((tab) => can(tab) && NAV_ITEMS[tab]).slice(0, 7);

  const levelName = studentLevel ? levelLabel(studentLevel, lang) : null;
  const stream = profile?.preferredStream || profile?.education?.stream;
  const context = [levelName, stream ? normalizeStream(stream) : null, profile?.city].filter(Boolean).join(' · ');
  const doneSteps = setupSteps.filter((s) => s.done).length;
  const reveal = { hidden: { opacity: 0, y: 14 }, show: { opacity: 1, y: 0, transition: { duration: 0.45, ease: [0.2, 0.7, 0.2, 1] } } };

  return (
    <motion.div variants={{ hidden: {}, show: { transition: { staggerChildren: 0.07 } } }} initial="hidden" animate="show" className="dash pb-10">

      {/* ── Header: where the student stands, in one sentence ── */}
      <motion.header variants={reveal} className="dash-head">
        <div className="min-w-0">
          <p className="dash-date">{todayLabel(lang)}</p>
          <h1 className="dash-title">{greet()}, <em>{firstName}</em>.</h1>
          <p className="dash-context">
            {context || (lang === 'ur' ? 'اپنی جماعت اور شہر شامل کریں تاکہ رہنمائی آپ کے مطابق ہو۔' : 'Add your class and city so NexStep can tailor everything to you.')}
            {context && <> — {readinessNote.charAt(0).toLowerCase() + readinessNote.slice(1)}</>}
          </p>
        </div>
        <div className="dash-ready" aria-label={`Career readiness ${readinessScore} of 100`}>
          <div className="flex items-baseline gap-1.5">
            <span className="dash-ready-n">{readinessScore}</span>
            <span className="dash-ready-of">/ 100</span>
          </div>
          <SegmentMeter value={readinessScore} />
          <p className="dash-ready-label">Readiness · <b>{readinessLabel}</b></p>
        </div>
      </motion.header>

      {/* ── The one next step ── */}
      <motion.section variants={reveal} className="dash-focus">
        <div className="min-w-0">
          <p className="dash-kicker">{lang === 'ur' ? 'آپ کا اگلا قدم' : 'Your next step'}</p>
          <h2 className="dash-focus-title">{focus.title}</h2>
          {focus.note && <p className="dash-focus-note">{focus.note}</p>}
          <div className="flex flex-wrap items-center gap-3 mt-5">
            <button type="button" className="dash-focus-cta" onClick={() => onNavigate(focus.tab)}>
              {focus.cta} <span><ArrowRight className="w-4 h-4" strokeWidth={2.2} /></span>
            </button>
            {can('aiChatbot') && (
              <button type="button" className="dash-focus-link" onClick={() => onNavigate('aiChatbot')}>
                <Bot className="w-4 h-4" strokeWidth={1.75} /> Ask the counsellor
              </button>
            )}
          </div>
        </div>
        {then.length > 0 && (
          <ol className="dash-then" aria-label="After that">
            <li className="dash-then-head">After that</li>
            {then.map((s, i) => (
              <li key={s.title}>
                <button type="button" onClick={() => onNavigate(s.tab)}>
                  <span className="dash-then-n">{String(i + 2).padStart(2, '0')}</span>
                  <span className="flex-1">{s.title}</span>
                  <ArrowUpRight className="w-4 h-4 opacity-60" />
                </button>
              </li>
            ))}
          </ol>
        )}
      </motion.section>

      {/* ── Ledger: the few numbers that matter ── */}
      {ledger.length > 0 && (
        <motion.div variants={reveal} className="dash-ledger" style={{ '--cols': ledger.length }}>
          {ledger.map((s) => (
            <button key={s.label} type="button" onClick={() => onNavigate(s.tab)} className="dash-ledger-cell">
              <span className="dash-ledger-label">{s.label}</span>
              <span className="dash-ledger-n">{s.value}<small>{s.suffix}</small></span>
              <span className="dash-ledger-sub">{s.sub}</span>
            </button>
          ))}
        </motion.div>
      )}

      <div className="dash-grid">
        <div className="space-y-6 min-w-0">

          {/* ── Careers that fit ── */}
          {topCareers.length > 0 && (
            <motion.section variants={reveal} className="dash-panel">
              <div className="dash-panel-head">
                <h2>{lang === 'ur' ? 'آپ کے لیے موزوں کیریئر' : 'Careers that fit you'}</h2>
                {can('careerAi') && <button type="button" onClick={() => onNavigate('careerAi')} className="dash-more">All matches <ArrowRight className="w-3.5 h-3.5" /></button>}
              </div>
              <ol className="dash-careers">
                {topCareers.map((career, i) => (
                  <li key={career.id || career.title}>
                    <div className="dash-career-row">
                      <span className="dash-rank">{String(i + 1).padStart(2, '0')}</span>
                      <div className="min-w-0 flex-1">
                        <p className="dash-career-title">{lang === 'ur' && career.titleUr ? career.titleUr : career.title}</p>
                        <p className="dash-career-meta">
                          {matches[i]?.route && <><RouteNote route={matches[i].route} compact />{' '}</>}
                          {[career.category, Number(career.avgSalaryPkr) > 0 ? `PKR ${Number(career.avgSalaryPkr).toLocaleString()}/month` : null, career.demandLevel ? `${career.demandLevel} demand` : null].filter(Boolean).join(' · ')}
                        </p>
                      </div>
                      <div className="dash-career-score">
                        <b>{career.score}%</b>
                        <Bar pct={career.score} tone={i === 0 ? 'green' : 'ink'} />
                      </div>
                    </div>

                    {i === 0 && (
                      <div className="dash-why">
                        {matches[0]?.route && (matches[0].route.kind === 'bridge' || matches[0].route.kind === 'switch') && <RouteNote route={matches[0].route} />}
                        {factors && (
                          <div className="dash-factors">
                            <p className="dash-sublabel">Why it fits</p>
                            {factors.map((f) => (
                              <div key={f.key || f.label} className="dash-factor">
                                <span>{f.label}</span>
                                <Bar pct={Math.round(((Number(f.score) || 0) / (Number(f.max) || 1)) * 100)} tone="marigold" />
                                <b>{Number(f.score) || 0}/{Number(f.max) || 1}</b>
                              </div>
                            ))}
                          </div>
                        )}
                        <div>
                          <p className="dash-sublabel">Skills</p>
                          {hasSkills ? (
                            <div className="flex flex-wrap gap-1.5">
                              {matchingSkills.slice(0, 6).map((sk) => <span key={`h-${sk}`} className="dash-chip is-have"><Check className="w-3 h-3" />{sk}</span>)}
                              {missingSkills.slice(0, 6).map((sk) => <span key={`m-${sk}`} className="dash-chip is-missing">{sk}</span>)}
                              {missingSkills.length === 0 && <span className="text-xs text-[color:var(--ns-text-subtle)]">No gaps for this career.</span>}
                            </div>
                          ) : (
                            <p className="text-sm text-[color:var(--ns-text-muted)]">
                              Add your skills to see which ones you already have for {career.title}.{' '}
                              {can('onboarding') && <button type="button" className="dash-inline-link" onClick={() => onNavigate('onboarding')}>Add skills</button>}
                            </p>
                          )}
                        </div>
                        <div className="flex flex-wrap gap-x-5 gap-y-2 pt-1">
                          {[['careerAi', 'Full analysis'], ['careerRoadmap', 'Build a roadmap'], ['skillGap', 'Skill gap']].filter(([tab]) => can(tab)).map(([tab, label]) => (
                            <button key={tab} type="button" className="dash-inline-link" onClick={() => onNavigate(tab)}>{label} <ArrowRight className="w-3.5 h-3.5" /></button>
                          ))}
                        </div>
                      </div>
                    )}
                  </li>
                ))}
              </ol>
            </motion.section>
          )}

          {/* ── Degrees that fit a DAE trade ── */}
          {degreeFit && (
            <motion.section variants={reveal} className="dash-panel">
              <div className="dash-panel-head">
                <h2>{lang === 'ur' ? `آپ کے DAE ${degreeFit.trade} کے لیے موزوں ڈگریاں` : `Degrees that fit your DAE ${degreeFit.trade}`}</h2>
                {can('degreeCareer') && <button type="button" onClick={() => onNavigate('degreeCareer')} className="dash-more">All degrees <ArrowRight className="w-3.5 h-3.5" /></button>}
              </div>
              <ol className="dash-careers">
                {degreeFit.data.slice(0, 3).map((d, i) => (
                  <li key={d.id}>
                    <div className="dash-career-row">
                      <span className="dash-rank">{String(i + 1).padStart(2, '0')}</span>
                      <div className="min-w-0 flex-1">
                        <p className="dash-career-title">{d.name}</p>
                        <p className="dash-career-meta">
                          {d.daeRoute && <span className="dash-chip is-have mr-1.5"><Check className="w-3 h-3" />DAE route</span>}
                          {d.reason}
                        </p>
                      </div>
                      <div className="dash-career-score">
                        <b>{d.fitPct}%</b>
                        <Bar pct={d.fitPct} tone={i === 0 ? 'green' : 'ink'} />
                      </div>
                    </div>
                  </li>
                ))}
              </ol>
              <p className="text-xs text-[color:var(--ns-text-subtle)] mt-2">Fit worked out by NexStep's career-fit model from O*NET 31.0 knowledge ratings (U.S. Department of Labor). Check each university's DAE quota and merit before applying.</p>
            </motion.section>
          )}

          {/* ── Roadmap ── */}
          {can('careerRoadmap') && (
            <motion.section variants={reveal} className="dash-panel">
              <div className="dash-panel-head">
                <h2>Your roadmap</h2>
                <button type="button" onClick={() => onNavigate('careerRoadmap')} className="dash-more">Open <ArrowRight className="w-3.5 h-3.5" /></button>
              </div>
              {roadmapData ? (
                <>
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="text-sm text-[color:var(--ns-text-muted)]">{roadmapData.doneTasks} of {roadmapData.totalTasks} tasks done</p>
                    <b className="dash-big">{roadmapData.pct}%</b>
                  </div>
                  <Bar pct={roadmapData.pct} />
                  <ul className="dash-tasks">
                    {roadmapData.upcomingTasks?.slice(0, 3).map((task, i) => <li key={i}><span className="dash-box" />{task.text}</li>)}
                    {(!roadmapData.upcomingTasks || roadmapData.upcomingTasks.length === 0) && <li className="is-done">Every task is done. Well done.</li>}
                  </ul>
                </>
              ) : (
                <div className="dash-empty">
                  <p>No roadmap yet. A roadmap breaks a career into tasks with dates, so you always know what this week is for.</p>
                  <button type="button" className="dash-inline-link" onClick={() => onNavigate('careerRoadmap')}>Start a roadmap <ArrowRight className="w-3.5 h-3.5" /></button>
                </div>
              )}
            </motion.section>
          )}

          <motion.div variants={reveal} className="dash-journey">
            <JourneyPanel profile={profile} onNavigate={onNavigate} careerTitles={topCareers.map((c) => c.title).filter(Boolean)} />
          </motion.div>
        </div>

        {/* ── Side rail ── */}
        <aside className="space-y-6 min-w-0">
          <motion.section variants={reveal} className="dash-panel">
            <div className="dash-panel-head">
              <h2>Getting set up</h2>
              <span className="dash-count">{doneSteps}/{setupSteps.length}</span>
            </div>
            <Bar pct={setupSteps.length ? (doneSteps / setupSteps.length) * 100 : 0} />
            <ul className="dash-checklist">
              {setupSteps.map((s) => (
                <li key={s.label} className={s.done ? 'is-done' : ''}>
                  {s.done ? <span className="dash-tick"><Check className="w-3 h-3" strokeWidth={3} /></span> : <span className="dash-box" />}
                  {s.done ? <span>{s.label}</span> : <button type="button" onClick={() => onNavigate(s.tab)}>{s.action}</button>}
                </li>
              ))}
            </ul>
          </motion.section>

          <motion.section variants={reveal} className="dash-panel">
            <div className="dash-panel-head"><h2>Go to</h2></div>
            <ul className="dash-links">
              {shortcuts.map((tab) => {
                const Icon = NAV_ITEMS[tab].icon;
                return (
                  <li key={tab}>
                    <button type="button" onClick={() => onNavigate(tab)}>
                      <Icon className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                      <span className="flex-1">{navLabel(NAV_ITEMS[tab], lang)}</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
            </ul>
          </motion.section>

          {can('mockInterview') && (
            <motion.section variants={reveal} className="dash-panel">
              <div className="dash-panel-head">
                <h2>Interview practice</h2>
                {interviews.length > 0 && <button type="button" onClick={() => onNavigate('analytics')} className="dash-more">History <ArrowRight className="w-3.5 h-3.5" /></button>}
              </div>
              {interviews.length > 0 ? (
                <ul className="dash-scores">
                  {interviews.map((iv, i) => {
                    const score = Number(iv.overallScore) || 0;
                    return (
                      <li key={i}>
                        <span className="flex-1 truncate">{iv.category || 'General'}</span>
                        <Bar pct={score} tone={score >= 70 ? 'green' : score >= 40 ? 'marigold' : 'clay'} />
                        <b>{score}</b>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="text-sm text-[color:var(--ns-text-muted)]">Practise answering out loud; your mentor can review the recording.</p>
              )}
              <button type="button" className="dash-inline-link mt-3" onClick={() => onNavigate('mockInterview')}><Mic className="w-3.5 h-3.5" /> {interviews.length ? 'Practise again' : 'Start a practice interview'}</button>
            </motion.section>
          )}
        </aside>
      </div>
    </motion.div>
  );
}
