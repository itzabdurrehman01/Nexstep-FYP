/**
 * analyticsService.js
 * ─────────────────────────────────────────────────────────────────────────────
 * Derives real analytics values from live application data.
 *
 * DATA SOURCES (no fake numbers):
 *   1. profile                  — skills, marks, RIASEC, stream
 *   2. /api/career-ai/matches   — the server's career ranking (same as dashboard and mobile)
 *   3. /api/roadmap             — task completion % (local copy only when offline)
 *   4. /api/interviews          — interview history (localStorage copy when offline)
 *   5. /api/applications  — applied jobs, courses, universities
 *   6. /api/quiz-results  — RIASEC history
 *
 * ARCHITECTURE:
 *   - All pure-function helpers are synchronous (no fetches).
 *   - loadAnalyticsData() is async — fetches the backend-persisted tables
 *     and returns the full merged analytics payload.
 *   - The AnalyticsTab calls loadAnalyticsData() once on mount and re-calls
 *     when profile changes.
 *   - No hardcoded numbers. If data is absent, functions return null / [].
 */

import { loadRoadmapAsync, computeRoadmapProgress } from './roadmapService.js';

export const INTERVIEW_HISTORY_KEY = 'nexstep_interview_history_v1';

// ─────────────────────────────────────────────────────────────────────────────
// 1. CAREER MATCHES  (server Career AI ranking — same list as the dashboard,
//    the Career AI page and the mobile app)
// ─────────────────────────────────────────────────────────────────────────────

export async function loadCareerMatches() {
  try {
    const res = await fetch('/api/career-ai/matches?sort=balanced', { credentials: 'include' });
    if (!res.ok) return [];
    const json = await res.json();
    return (Array.isArray(json?.data) ? json.data : []).map((row) => ({
      title: row.career?.title || '',
      shortTitle: String(row.career?.title || '').split(' ').slice(0, 3).join(' '),
      score: Math.round(Number(row.score) || 0),
      demandLevel: row.career?.demandLevel || null,
      have: Array.isArray(row.have) ? row.have : [],
      missing: Array.isArray(row.missing) ? row.missing : [],
    }));
  } catch {
    return [];
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 2. SKILL ANALYSIS  (skills the top match needs: have vs missing)
// ─────────────────────────────────────────────────────────────────────────────

const shortSkill = (s) => (s.length > 22 ? s.slice(0, 22) + '…' : s);

export function getSkillReadinessData(matches) {
  const top = matches[0];
  if (!top) return [];
  return [
    ...top.have.map((s) => ({ skill: shortSkill(s), fullSkill: s, value: 100, status: 'have' })),
    ...top.missing.map((s) => ({ skill: shortSkill(s), fullSkill: s, value: 0, status: 'missing' })),
  ];
}

export function getSkillGapSummary(matches) {
  const top = matches[0];
  if (!top) return { skillMatchPct: 0, totalHave: 0, totalRequired: 0, targetCareer: '—' };
  const totalRequired = top.have.length + top.missing.length;
  return {
    skillMatchPct: totalRequired ? Math.round((top.have.length / totalRequired) * 100) : 0,
    totalHave: top.have.length,
    totalRequired,
    targetCareer: top.title,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// 3. ROADMAP PROGRESS  (server roadmap, local copy when offline)
// ─────────────────────────────────────────────────────────────────────────────

export function getRoadmapAnalytics(saved) {
  if (!saved?.milestones) return null;

  const prog = computeRoadmapProgress(saved.milestones);
  const perMilestone = saved.milestones.map(m => {
    const tasks = Array.isArray(m.tasks) ? m.tasks : [];
    const done = tasks.filter(t => t.done).length;
    return {
      name: String(m.title || '').split(' ').slice(0, 3).join(' '),
      fullTitle: m.title,
      completed: done,
      total: tasks.length,
      pct: tasks.length > 0 ? Math.round((done / tasks.length) * 100) : 0,
      status: m.status,
    };
  });

  return {
    overallPct: prog.pct,
    doneTasks: prog.doneTasks,
    totalTasks: prog.totalTasks,
    completedMilestones: prog.completedMilestones,
    totalMilestones: prog.totalMilestones,
    perMilestone,
    lastUpdated: saved.lastUpdated ?? null,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. INTERVIEW HISTORY
//    Write:  POST /api/interviews (authenticated backend) + localStorage mirror
//    Read:   GET  /api/interviews (authenticated)  →  fallback to localStorage
// ─────────────────────────────────────────────────────────────────────────────

/** Load interview history from localStorage (sync, for offline fallback). */
export function loadInterviewHistory() {
  try {
    const raw = localStorage.getItem(INTERVIEW_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/**
 * Save a completed interview session.
 * - Always writes to localStorage immediately (instant, no auth required).
 * - Best-effort POST to /api/interviews so data is server-scoped per user.
 * - Failures are silently ignored — localStorage copy is the reliable fallback.
 */
export async function saveInterviewSession(session) {
  // 1. Persist locally first (synchronous, instant)
  try {
    const existing = loadInterviewHistory();
    const updated  = [session, ...existing].slice(0, 20);
    localStorage.setItem(INTERVIEW_HISTORY_KEY, JSON.stringify(updated));
  } catch {
    // localStorage unavailable — silent
  }

  // 2. Mirror to authenticated backend (async, best-effort)
  try {
    await fetch('/api/interviews', {
      method:      'POST',
      credentials: 'include',
      headers:     { 'Content-Type': 'application/json' },
      body:        JSON.stringify({
        category:          session.category,
        difficulty:        session.difficulty,
        overallScore:      session.overallScore,
        grade:             session.grade,
        totalQuestions:    session.totalQuestions,
        topStrengths:      session.topStrengths      ?? [],
        areasToImprove:    session.areasToImprove    ?? [],
        recommendedTopics: session.recommendedTopics ?? [],
        perQuestion:       session.perQuestion       ?? [],
      }),
    });
  } catch {
    // Network / auth failure — localStorage copy already saved
  }
}

/**
 * Load interview history — prefers authenticated backend, falls back to localStorage.
 * Returns an array of sessions sorted newest-first.
 */
export async function loadInterviewHistoryAsync() {
  try {
    const res = await fetch('/api/interviews', { credentials: 'include' });
    if (res.ok) {
      const json = await res.json();
      if (Array.isArray(json.data) && json.data.length > 0) {
        // Mirror to localStorage so analytics works offline too
        try {
          const normalised = json.data.map(s => ({
            ...s,
            overallScore: s.overallScore ?? 0,
            category:     s.category     ?? 'General',
          }));
          localStorage.setItem(INTERVIEW_HISTORY_KEY, JSON.stringify(normalised));
          return normalised;
        } catch {}
        return json.data;
      }
    }
  } catch {
    // Network unavailable — fall through
  }
  return loadInterviewHistory();
}

/**
 * Aggregate interview analytics from history.
 * Returns null if no history exists.
 */
export function getInterviewAnalytics(history) {
  // Accept either a pre-loaded array or load from localStorage
  const hist = Array.isArray(history) ? history : loadInterviewHistory();
  if (!hist.length) return null;

  const scores = hist.map(s => s.overallScore).filter(s => typeof s === 'number');
  if (!scores.length) return null;

  const avg   = Math.round(scores.reduce((a, b) => a + b, 0) / scores.length);
  const best  = Math.max(...scores);
  const last  = scores[0];
  const trend = scores.length >= 2 ? last - scores[1] : 0;

  const chartData = hist.slice(0, 8).reverse().map((s, i) => ({
    session:  `S${i + 1}`,
    score:    s.overallScore,
    category: s.category ?? 'General',
    date:     s.date      ?? s.createdAt ?? '',
  }));

  return { avg, best, last, trend, totalSessions: hist.length, chartData };
}

// ─────────────────────────────────────────────────────────────────────────────
// 5. APPLICATION STATS  (async — fetches from authenticated backend)
// ─────────────────────────────────────────────────────────────────────────────

export async function getApplicationStats() {
  try {
    const res = await fetch('/api/applications', { credentials: 'include' });
    if (!res.ok) return null;
    const data = await res.json();
    const apps = Array.isArray(data.data) ? data.data : [];

    const byType   = {};
    const byStatus = {};
    for (const a of apps) {
      const t = a.type   ?? 'Other';
      const s = a.status ?? 'Submitted';
      byType[t]   = (byType[t]   ?? 0) + 1;
      byStatus[s] = (byStatus[s] ?? 0) + 1;
    }

    return {
      total:               apps.length,
      byType:              Object.entries(byType).map(([name, value]) => ({ name, value })),
      byStatus:            Object.entries(byStatus).map(([name, value]) => ({ name, value })),
      recentApplications:  apps.slice(0, 5),
      all:                 apps,
    };
  } catch {
    return null;
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 6. ACADEMIC MARKS OVERVIEW  (synchronous, from profile)
// ─────────────────────────────────────────────────────────────────────────────

export function getAcademicMarksData(profile) {
  const marks = profile?.marks ?? {};
  const items = [];

  if (marks.matricPct) items.push({ subject: 'Matric', score: Number(marks.matricPct), fill: '#10b981' });
  if (marks.fscPct)    items.push({ subject: 'FSc / Inter', score: Number(marks.fscPct), fill: '#3b82f6' });
  if (marks.entryTestScore) items.push({ subject: 'Entry Test', score: Number(marks.entryTestScore), fill: '#8b5cf6' });

  return items;
}

// ─────────────────────────────────────────────────────────────────────────────
// 7. PROFILE COMPLETION  (synchronous, from profile)
// ─────────────────────────────────────────────────────────────────────────────

export function getProfileCompletion(profile) {
  // Same nine fields as the dashboard's Profile Completion card.
  const checks = [
    { label: 'Full Name', done: !!profile?.name },
    { label: 'City', done: !!profile?.city },
    { label: 'Academic Stream', done: !!profile?.preferredStream },
    { label: 'RIASEC Cluster', done: !!profile?.topRiasecCluster },
    { label: 'Matric Marks', done: !!profile?.marks?.matricPct },
    { label: 'FSc / Inter Marks', done: !!profile?.marks?.fscPct },
    { label: 'Skills List', done: Array.isArray(profile?.skills) && profile.skills.length > 0 },
    { label: 'Target Career', done: !!profile?.targetCareer },
    { label: 'Goals & Vision', done: !!profile?.goals },
  ];
  const done = checks.filter(c => c.done).length;
  const pct = Math.round((done / checks.length) * 100);
  return { pct, done, total: checks.length, checks };
}

// ─────────────────────────────────────────────────────────────────────────────
// 8. MASTER LOADER  (async — aggregates all sources)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Loads all analytics data and returns a single merged object.
 * Call this from AnalyticsTab on mount and when profile changes.
 * Uses authenticated backend where available, falls back to localStorage.
 */
export async function loadAnalyticsData(profile) {
  const [appStats, interviewHistory, matches, roadmap] = await Promise.all([
    getApplicationStats(),
    loadInterviewHistoryAsync(),
    loadCareerMatches(),
    loadRoadmapAsync().catch(() => null),
  ]);

  return {
    careerMatches:      matches.slice(0, 5),
    bestCareerScore:    matches[0]?.score ?? 0,
    skillReadiness:     getSkillReadinessData(matches),
    skillGapSummary:    getSkillGapSummary(matches),
    roadmap:            getRoadmapAnalytics(roadmap),
    interviewAnalytics: getInterviewAnalytics(interviewHistory),
    applications:       appStats,
    academicMarks:      getAcademicMarksData(profile),
    profileCompletion:  getProfileCompletion(profile),
    allCareerMatches:   matches,
    interviewSessions:  Array.isArray(interviewHistory) ? interviewHistory : [],
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// EXPORT — every number on the Analytics page, as one CSV file
// ─────────────────────────────────────────────────────────────────────────────

const csvCell = (v) => {
  const s = v == null ? '' : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const fmtDate = (d) => {
  if (!d) return '';
  const t = new Date(d);
  return Number.isNaN(t.getTime()) ? String(d) : t.toLocaleDateString('en-PK', { day: 'numeric', month: 'short', year: 'numeric' });
};

/** Builds a CSV with all analytics sections: summary, profile, marks, careers, skills, roadmap, interviews, applications. */
export function buildAnalyticsCsv(data, profile) {
  const d = data || {};
  const rows = [];
  const section = (title, header, list) => {
    rows.push([title]);
    rows.push(header);
    if (list.length) list.forEach((r) => rows.push(r));
    else rows.push(['No data yet']);
    rows.push([]);
  };
  const pc = d.profileCompletion || { pct: 0, done: 0, total: 0, checks: [] };
  const gap = d.skillGapSummary || {};
  const rm = d.roadmap;
  const iv = d.interviewAnalytics;
  const apps = d.applications;

  rows.push(['NexStep — Progress Analytics export']);
  rows.push(['Student', profile?.name || '']);
  rows.push(['Exported on', new Date().toLocaleString('en-PK')]);
  rows.push([]);

  section('Summary', ['Measure', 'Value', 'Detail'], [
    ['Profile completion', `${pc.pct}%`, `${pc.done}/${pc.total} fields complete`],
    ['Skill match', `${gap.skillMatchPct ?? 0}%`, `${gap.totalHave ?? 0}/${gap.totalRequired ?? 0} skills for ${gap.targetCareer || '—'}`],
    ['Roadmap progress', `${rm?.overallPct ?? 0}%`, `${rm?.doneTasks ?? 0}/${rm?.totalTasks ?? 0} tasks, ${rm?.completedMilestones ?? 0}/${rm?.totalMilestones ?? 0} milestones`],
    ['Interview average', `${iv?.avg ?? 0}%`, `${iv?.totalSessions ?? 0} sessions, best ${iv?.best ?? 0}%, trend ${iv?.trend ?? 0}`],
    ['Best career match', `${d.bestCareerScore ?? 0}%`, d.allCareerMatches?.[0]?.title || ''],
    ['Applications', apps?.total ?? 0, ''],
  ]);
  section('Profile completion', ['Field', 'Complete'], (pc.checks || []).map((c) => [c.label, c.done ? 'Yes' : 'No']));
  section('Academic marks', ['Subject', 'Score'], (d.academicMarks || []).map((m) => [m.subject, m.score]));
  section('Career matches', ['Career', 'Match %', 'Demand', 'Skills you have', 'Skills missing'],
    (d.allCareerMatches || d.careerMatches || []).map((m) => [m.title, m.score, m.demandLevel || '', (m.have || []).join('; '), (m.missing || []).join('; ')]));
  section('Skill readiness (top career)', ['Skill', 'Status'], (d.skillReadiness || []).map((s) => [s.fullSkill || s.skill, s.status === 'have' ? 'Have' : 'Missing']));
  section('Roadmap milestones', ['Milestone', 'Tasks done', 'Total tasks', 'Progress %', 'Status'],
    (rm?.perMilestone || []).map((m) => [m.fullTitle || m.name, m.completed, m.total, m.pct, m.status || '']));
  section('Interview sessions', ['Date', 'Category', 'Score %', 'Grade', 'Scored by'],
    (d.interviewSessions || []).map((s) => [fmtDate(s.date || s.createdAt), s.category || 'General', s.overallScore ?? '', s.grade || '', s.source === 'mentor' ? 'Mentor' : 'Practice']));
  section('Applications', ['Date', 'Type', 'Title', 'Status'],
    (apps?.all || []).map((a) => [fmtDate(a.appliedDate || a.createdAt || a.date), a.type || '', a.title || a.company || '', a.status || '']));
  section('Applications by status', ['Status', 'Count'], (apps?.byStatus || []).map((x) => [x.name, x.value]));

  return rows.map((r) => r.map(csvCell).join(',')).join('\r\n');
}
