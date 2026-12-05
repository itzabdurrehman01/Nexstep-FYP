const MAIN = [
  { id: 'class8', label: 'Class 8' },
  { id: 'class9', label: 'Matric I' },
  { id: 'class10', label: 'Matric II' },
  { id: 'class11', label: 'FSc I' },
  { id: 'class12', label: 'FSc II' },
  { id: 'university', label: 'University' },
];

const DAE = [
  { id: 'class8', label: 'Class 8' },
  { id: 'class9', label: 'Matric I' },
  { id: 'class10', label: 'Matric II' },
  { id: 'dae', label: 'DAE' },
  { id: 'university', label: 'University' },
];

function nextAnnual(month, day) {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let when = new Date(now.getFullYear(), month - 1, day);
  if (when < start) when = new Date(now.getFullYear() + 1, month - 1, day);
  return {
    date: when.toLocaleDateString('en-PK', { day: 'numeric', month: 'short', year: 'numeric' }),
    days: Math.round((when - start) / 86400000),
  };
}

/** Class 8 → university (or DAE), with the student’s current stage marked. */
export function academicJourney(level) {
  const stages = level === 'dae' ? DAE : MAIN;
  const idx = Math.max(0, stages.findIndex((s) => s.id === level));
  const known = stages.some((s) => s.id === level);
  return stages.map((s, i) => ({
    ...s,
    state: !known ? 'upcoming' : i < idx ? 'done' : i === idx ? 'current' : 'upcoming',
  }));
}

/** Reminders that fit the class: board exams and test prep at school, entry tests at college, jobs and interviews at university. */
export function deadlineReminders(profile) {
  const level = profile?.education?.level || '';
  const stream = String(profile?.preferredStream || profile?.education?.stream || '').toLowerCase();
  const medical = /medical|bio|pre-med|mbbs|dentist|pharm|nurs/.test(stream);
  const engineering = /engineer|ics|computer|software|dae|pre-eng/.test(stream);
  const items = [];
  const add = (title, month, day, kind) => items.push({ title, kind, ...nextAnnual(month, day) });

  if (level === 'class8' || level === 'class9' || level === 'class10') {
    // School: board exams and test preparation.
    if (level === 'class8') {
      add('PEC Class 8 assessment preparation', 2, 1, 'test-prep');
      add('Choose your Matric group (Science / Arts / Computer)', 4, 1, 'application');
    } else {
      add('Matric board exam registration', 10, 15, 'board-exam');
      add('Start full-syllabus revision and past papers', 1, 15, 'test-prep');
      add('Matric annual exams begin', 3, 1, 'board-exam');
      if (level === 'class10') add('Choose your FSc / ICS / DAE group and apply to colleges', 7, 15, 'application');
    }
  } else if (level === 'university') {
    // University: jobs, internships and interviews.
    add('Summer internship applications open', 3, 1, 'internship');
    add('University job fair season', 4, 15, 'job');
    add('Graduate trainee / management trainee programmes open', 9, 1, 'job');
    add('Practise for job interviews (mock interview)', 10, 1, 'interview');
    add('GAT / postgraduate test registration', 5, 1, 'entry-test');
  } else if (level === 'dae') {
    add('DAE board registration', 3, 1, 'board-exam');
    add('ECAT registration (for B.Sc Engineering after DAE)', 6, 1, 'entry-test');
    add('University lateral-entry applications', 8, 15, 'application');
  } else {
    // College (FSc / ICS / A-levels) and unknown levels: entry tests and admissions.
    if (medical && !engineering) {
      add('MDCAT registration opens', 7, 15, 'entry-test');
    } else if (engineering && !medical) {
      add('ECAT registration opens', 6, 1, 'entry-test');
      add('NUST NET registration opens', 11, 1, 'entry-test');
    } else if (stream) {
      add('NTS NAT registration opens', 5, 1, 'entry-test');
    } else {
      add('MDCAT registration opens', 7, 15, 'entry-test');
      add('ECAT registration opens', 6, 1, 'entry-test');
      add('NUST NET registration opens', 11, 1, 'entry-test');
    }
    if (level === 'class11') add('FSc Part 1 board exams', 5, 1, 'board-exam');
    if (level === 'class12') add('FSc Part 2 board exams', 4, 15, 'board-exam');
    add('University application window', 8, 1, 'application');
  }
  return items.sort((a, b) => a.days - b.days);
}

/** Short label for each reminder type. */
export const DEADLINE_KIND_LABEL = {
  'test-prep': 'Test prep',
  'board-exam': 'Board exam',
  'entry-test': 'Entry test',
  application: 'Admissions',
  internship: 'Internship',
  job: 'Jobs',
  interview: 'Interview',
};

export function journeyMilestones(profile, recommendations = []) {
  const level = profile?.education?.level;
  const saved = profile?.guidance?.recommendations || [];
  const steps = [
    { done: !!level, label: 'Current class saved', tab: 'pathway' },
    { done: !!profile?.topRiasecCluster, label: 'Interest quiz result saved', tab: 'quiz' },
    // No board result exists before Class 10.
    ...(level === 'class8' || level === 'class9' ? [] : [{ done: !!(profile?.marks?.matricPct || profile?.marks?.fscPct), label: 'Marks saved', tab: 'onboarding' }]),
    { done: !!(profile?.preferredStream || profile?.education?.stream), label: 'Stream or group chosen', tab: 'pathway' },
    { done: !!profile?.targetCareer || saved.length > 0 || recommendations.length > 0, label: 'Career recommendations saved', tab: 'careerAi' },
  ];
  if (level === 'class11' || level === 'class12' || level === 'university') {
    steps.push({ done: Number(profile?.marks?.entryTestScore) > 0, label: 'Entry-test score recorded', tab: 'entryTestPrep' });
  }
  return steps;
}

/** Writes quiz result, career recommendations, and deadline reminders onto the student profile. */
export async function saveGuidance(profile, recommendations) {
  const list = (recommendations || []).map((t) => String(t || '').trim()).filter(Boolean).slice(0, 3);
  const cluster = profile?.topRiasecCluster || '';
  const deadlines = deadlineReminders(profile).map((d) => ({ title: d.title, date: d.date, kind: d.kind }));
  const payload = { recommendations: list, cluster, deadlines };
  const stored = profile?.guidance || {};
  const same = JSON.stringify(stored.recommendations || []) === JSON.stringify(list)
    && (stored.cluster || '') === cluster
    && JSON.stringify(stored.deadlines || []) === JSON.stringify(deadlines);
  if (same) return true;
  const key = JSON.stringify(payload);
  try {
    if (sessionStorage.getItem('ns_guidance_saved') === key) return true;
  } catch { /* ignore */ }
  try {
    const res = await fetch('/api/profile', {
      method: 'PUT',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ guidance: payload }),
    });
    if (res.ok) {
      try { sessionStorage.setItem('ns_guidance_saved', key); } catch { /* ignore */ }
    }
    return res.ok;
  } catch {
    return false;
  }
}
