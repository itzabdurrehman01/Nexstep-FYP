/**
 * Mock users with realistic, recent activity so dashboards, admin analytics,
 * mentor lists, the forum and recruiter pages look like a live platform.
 *
 *   npm run data:seed-users          # (re)create demo users + history
 *   npm run data:demo-live           # keep adding activity every few seconds
 *   npx tsx scripts/seed_demo_users.ts --live --interval=5
 *
 * Every demo account uses an @demo.nexstep.pk email and a `demo_` Clerk id,
 * so nobody can sign in as one and they never collide with real accounts.
 * Remove them with: npx tsx scripts/remove_demo_data.ts --confirm
 */
import { pool } from '../src/routes/db.js';

export const DEMO_DOMAIN = 'demo.nexstep.pk';

const LIVE = process.argv.includes('--live');
const INTERVAL_S = Math.max(2, Number(process.argv.find((a) => a.startsWith('--interval='))?.split('=')[1]) || 8);

// Deterministic PRNG so every run builds the same population.
let seed = 20261202;
const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
const pick = <T,>(a: readonly T[]): T => a[Math.floor(rand() * a.length)];
const int = (min: number, max: number) => min + Math.floor(rand() * (max - min + 1));
const sample = <T,>(a: readonly T[], n: number): T[] => [...a].sort(() => rand() - 0.5).slice(0, Math.min(n, a.length));
const DAY = 86_400_000;
const daysAgo = (d: number) => new Date(Date.now() - d * DAY);
/** A moment between `from` and now, skewed towards recent so activity looks live. */
const recentSince = (from: Date) => new Date(Date.now() - (1 - Math.sqrt(rand())) * Math.max(0, Date.now() - from.getTime()));

const MALE = ['Ahmed', 'Ali', 'Hamza', 'Usman', 'Bilal', 'Hassan', 'Zain', 'Abdullah', 'Saad', 'Fahad', 'Hamid', 'Talha', 'Shahzaib', 'Danish', 'Waleed', 'Ibrahim', 'Rehan', 'Junaid', 'Asad', 'Kamran'];
const FEMALE = ['Ayesha', 'Fatima', 'Zainab', 'Maryam', 'Hira', 'Sana', 'Iqra', 'Amna', 'Mahnoor', 'Eman', 'Areeba', 'Laiba', 'Noor', 'Kinza', 'Rabia', 'Sidra', 'Mehwish', 'Anum', 'Hafsa', 'Aleena'];
const LAST = ['Khan', 'Ahmed', 'Malik', 'Butt', 'Qureshi', 'Sheikh', 'Chaudhry', 'Raza', 'Siddiqui', 'Javed', 'Iqbal', 'Hussain', 'Shah', 'Abbasi', 'Baig', 'Mirza', 'Rana', 'Awan', 'Bhatti', 'Memon'];
const PLACES: [string, string][] = [
  ['Lahore', 'Punjab'], ['Karachi', 'Sindh'], ['Islamabad', 'Islamabad'], ['Rawalpindi', 'Punjab'], ['Faisalabad', 'Punjab'],
  ['Multan', 'Punjab'], ['Peshawar', 'Khyber Pakhtunkhwa'], ['Quetta', 'Balochistan'], ['Hyderabad', 'Sindh'], ['Sialkot', 'Punjab'],
  ['Gujranwala', 'Punjab'], ['Abbottabad', 'Khyber Pakhtunkhwa'], ['Sukkur', 'Sindh'], ['Bahawalpur', 'Punjab'],
];
const LEVELS: Record<string, { streams: string[]; schools: string[]; weight: number }> = {
  class8: { streams: ['Science (Biology)', 'Science (Computer Science)', 'Humanities / Arts'], schools: ['Beaconhouse School', 'The City School', 'Govt. Model High School'], weight: 2 },
  class9: { streams: ['Science (Biology)', 'Science (Computer Science)', 'Humanities / Arts', 'O-Levels'], schools: ['Govt. Pilot Secondary School', 'Allied School', 'Dar-e-Arqam School'], weight: 3 },
  class10: { streams: ['Science (Biology)', 'Science (Computer Science)', 'Humanities / Arts'], schools: ['Govt. Comprehensive High School', 'The Educators', 'Beaconhouse School'], weight: 4 },
  class11: { streams: ['FSc Pre-Medical', 'FSc Pre-Engineering', 'ICS', 'ICom'], schools: ['Punjab College', 'Govt. College for Boys', 'Aspire College', 'Kips College'], weight: 4 },
  class12: { streams: ['FSc Pre-Medical', 'FSc Pre-Engineering', 'ICS', 'ICom', 'FA / Humanities'], schools: ['Punjab Group of Colleges', 'Govt. Degree College', 'Superior College'], weight: 6 },
  dae: { streams: ['Civil', 'Electrical', 'Mechanical', 'Computer / IT'], schools: ['Govt. College of Technology', 'Swedish Institute of Technology', 'Govt. Polytechnic Institute'], weight: 3 },
  university: { streams: ['Computer Science', 'Engineering', 'Medical / Health', 'Business', 'Arts / Social Sciences'], schools: ['FAST-NUCES', 'COMSATS University', 'UET Lahore', 'University of the Punjab', 'NUST', 'Air University', 'IBA Karachi'], weight: 8 },
};
const LEVEL_BAG = Object.entries(LEVELS).flatMap(([k, v]) => Array(v.weight).fill(k) as string[]);
const RIASEC = ['R', 'I', 'A', 'S', 'E', 'C'] as const;
const AREAS = ['medical', 'engineering', 'computing', 'business', 'humanities', 'creative', 'technical', 'social'];
const STREAM_RIASEC: Record<string, string> = {
  'FSc Pre-Medical': 'ISR', 'FSc Pre-Engineering': 'RIC', ICS: 'ICR', ICom: 'ECS', 'FA / Humanities': 'SAE',
  'Computer Science': 'ICR', Engineering: 'RIC', 'Medical / Health': 'ISR', Business: 'ECS', 'Arts / Social Sciences': 'ASE',
  Civil: 'RCI', Electrical: 'RIC', Mechanical: 'RIC', 'Computer / IT': 'ICR',
};
const SKILLS_BY_AREA: Record<string, string[]> = {
  computing: ['Python', 'JavaScript', 'HTML & CSS', 'SQL', 'Git', 'React', 'Problem Solving'],
  engineering: ['AutoCAD', 'Excel', 'Problem Solving', 'Teamwork', 'Power Systems'],
  medical: ['Patient Care', 'Laboratory Skills', 'Communication', 'Biology'],
  business: ['Excel', 'Accounting', 'Digital Marketing', 'Sales', 'Communication'],
  creative: ['Graphic Design', 'Figma', 'Video Editing', 'Urdu & English Writing'],
  technical: ['Electrical Wiring', 'Preventive Maintenance', 'Welding', 'Teamwork'],
  general: ['Communication', 'Teamwork', 'Time Management', 'Public Speaking', 'Critical Thinking', 'Leadership'],
};
const MENTORS = [
  { first: 'Imran', last: 'Haider', city: 'Lahore', headline: 'Senior Software Engineer', org: 'Systems Limited', expertise: ['Software Engineering', 'Career Switching'], subjects: ['Computer Science', 'ICS'], years: 9 },
  { first: 'Saima', last: 'Nadeem', city: 'Karachi', headline: 'Consultant Physician', org: 'Aga Khan University Hospital', expertise: ['MDCAT', 'Medical Careers'], subjects: ['Biology', 'Chemistry'], years: 12 },
  { first: 'Farhan', last: 'Rashid', city: 'Islamabad', headline: 'Electrical Engineer', org: 'NTDC', expertise: ['ECAT', 'Engineering Careers'], subjects: ['Physics', 'Mathematics'], years: 11 },
  { first: 'Nadia', last: 'Aslam', city: 'Lahore', headline: 'Brand Manager', org: 'Unilever Pakistan', expertise: ['Business Careers', 'Interview Prep'], subjects: ['Commerce', 'Economics'], years: 8 },
  { first: 'Tariq', last: 'Mehmood', city: 'Peshawar', headline: 'Chief Instructor', org: 'KP TEVTA', expertise: ['DAE', 'Technical Trades'], subjects: ['Electrical', 'Mechanical'], years: 15 },
  { first: 'Sara', last: 'Farooq', city: 'Islamabad', headline: 'Scholarship & Admissions Counsellor', org: 'Fulbright Alumna', expertise: ['Scholarships', 'Study Abroad', 'SOP Writing'], subjects: ['English', 'Humanities'], years: 7 },
];
const RECRUITERS = [
  { first: 'Omer', last: 'Saeed', company: 'Arbisoft', city: 'Lahore' },
  { first: 'Rida', last: 'Zafar', company: '10Pearls', city: 'Karachi' },
];
const FORUM: [string, string, string, string[]][] = [
  ['MDCAT 2026: how many hours a day did toppers study?', 'I am in FSc Part 2 and feel behind. How should I split time between board exams and MDCAT prep?', 'Entry Tests', ['Start with past papers, 2–3 hours daily alongside board prep is enough until March.', 'Make a mistakes notebook for biology MCQs — it helped me a lot.']],
  ['ICS vs Pre-Engineering for software engineering?', 'I want to do BS Computer Science later. Which is better after Matric?', 'Streams', ['Both work for BSCS. ICS gives early programming; Pre-Engineering keeps ECAT open.', 'Most universities accept both — check NUST and FAST criteria.']],
  ['Is DAE a good option after Matric?', 'My family cannot afford FSc + university. Is DAE Electrical worth it?', 'Technical Education', ['Yes — DAE gets you employable in 3 years and you can do B.Tech or BSc Engineering later via lateral entry.']],
  ['How did you get your first internship?', 'I am in 5th semester BSCS. Companies ask for experience even for internships.', 'Jobs & Internships', ['Build 2–3 solid GitHub projects and apply directly on company careers pages.', 'Arbisoft and 10Pearls open summer internships around March–April.']],
  ['Ehsaas scholarship interview experience', 'Has anyone had the Ehsaas undergraduate scholarship interview? What do they ask?', 'Scholarships', ['They mostly verify family income documents and ask about your study plans. Keep originals ready.']],
  ['Freelancing as a student — Upwork or Fiverr?', 'I finished the DigiSkills graphic design course. Where should I start?', 'Freelancing', ['Fiverr is easier for beginners; build reviews first, then move to Upwork.']],
  ['Best resources for ECAT maths?', 'Looking for free resources for ECAT mathematics practice.', 'Entry Tests', ['Khan Academy for concepts, then UET past papers.']],
  ['Commerce students: CA or ACCA?', 'I am in ICom. Confused between CA and ACCA.', 'Careers', ['CA is stronger locally, ACCA is more flexible internationally. Both need commitment.']],
];
const CHAT_TOPICS: [string, string, string][] = [
  ['Which career suits me?', 'My RIASEC code is ISR and I am in FSc Pre-Medical. What careers should I consider besides MBBS?', 'With an ISR profile, consider Pharm-D, Doctor of Physical Therapy, Medical Laboratory Technology, Nutrition, and Biotechnology. Each has a different entry test and merit — I can compare them for you.'],
  ['Scholarships for BS', 'What scholarships can I apply for if my family income is below 45,000 PKR?', 'You may qualify for the Ehsaas Undergraduate Scholarship, HEC Need-Based Scholarship and provincial funds like PEEF. Apply after admission through your university\'s financial aid office.'],
  ['Internship tips', 'How do I find a software internship in Lahore?', 'Apply on company careers pages (Systems Limited, Arbisoft, NETSOL), keep a GitHub portfolio, and watch university job fairs in spring.'],
];
const ROADMAP: [string, string, string[]][] = [
  ['Build foundations', 'Months 1–3', ['Finish core subjects revision', 'Complete RIASEC assessment', 'Shortlist 3 careers']],
  ['Prepare for admission', 'Months 4–6', ['Register for entry test', 'Attempt 10 past papers', 'Prepare documents']],
  ['Apply & secure funding', 'Months 7–9', ['Apply to 5 universities', 'Apply for 2 scholarships', 'Attend counselling session']],
  ['Start the degree', 'Months 10–12', ['Join a society', 'Learn one practical skill', 'Plan first internship']],
];

type Catalog = { careers: string[]; jobs: any[]; scholarships: any[]; universities: any[]; courses: any[]; plans: Record<string, string> };

async function loadCatalog(): Promise<Catalog> {
  const [careers, jobs, scholarships, universities, courses, plans] = await Promise.all([
    pool.query(`SELECT title FROM careers ORDER BY title`),
    pool.query(`SELECT id, title, company, application_url AS url, is_internship FROM jobs`),
    pool.query(`SELECT id, name AS title, provider, COALESCE(application_url, official_url) AS url FROM scholarships`),
    pool.query(`SELECT id, name AS title, city, COALESCE(admissions_url, official_website) AS url FROM universities`),
    pool.query(`SELECT id, title, provider, enrollment_url AS url FROM courses`),
    pool.query(`SELECT id, slug FROM plans`),
  ]);
  return {
    careers: careers.rows.map((r) => r.title),
    jobs: jobs.rows, scholarships: scholarships.rows, universities: universities.rows, courses: courses.rows,
    plans: Object.fromEntries(plans.rows.map((r) => [r.slug, r.id])),
  };
}

async function createUser(u: { first: string; last: string; role: string; createdAt: Date; n: number }) {
  const local = `${u.first}.${u.last}.${u.n}`.toLowerCase();
  const { rows } = await pool.query(
    `INSERT INTO users (email, password_hash, first_name, last_name, role, is_verified, is_active, auth_provider,
       clerk_user_id, last_login, created_at, updated_at)
     VALUES ($1, '', $2, $3, $4, TRUE, TRUE, 'DEMO', $5, $6, $7, $7) RETURNING id`,
    [`${local}@${DEMO_DOMAIN}`, u.first, u.last, u.role, `demo_${local}`, recentSince(daysAgo(3)), u.createdAt],
  );
  return rows[0].id as string;
}

function quizResult(level: string, stream: string) {
  const base = STREAM_RIASEC[stream] || pick(['ISR', 'RIC', 'SAE', 'ECS', 'AIS', 'CER']);
  const riasecPct: Record<string, number> = {};
  for (const l of RIASEC) {
    const pos = base.indexOf(l);
    riasecPct[l] = Math.min(100, (pos === -1 ? int(28, 55) : [int(80, 96), int(66, 82), int(58, 72)][pos]));
  }
  const code = [...RIASEC].sort((a, b) => riasecPct[b] - riasecPct[a]).slice(0, 3).join('');
  const areaPct = Object.fromEntries(AREAS.map((a) => [a, int(20, 100)]));
  const ranked = [...AREAS].sort((a, b) => areaPct[b] - areaPct[a]);
  return { code, result: { riasecPct, code, areaPct, ranked, pathway: null }, level, stream };
}

async function seedStudent(i: number, cat: Catalog, mentorIds: string[]) {
  const female = rand() < 0.5;
  const first = pick(female ? FEMALE : MALE);
  const last = pick(LAST);
  const level = pick(LEVEL_BAG);
  const stream = pick(LEVELS[level].streams);
  const [city, province] = pick(PLACES);
  const createdAt = daysAgo(int(2, 120));
  const id = await createUser({ first, last, role: 'STUDENT', createdAt, n: i });
  const quiz = quizResult(level, stream);
  const area = /comput|ics|it/i.test(stream) ? 'computing' : /medic|bio/i.test(stream) ? 'medical'
    : /engin|electr|mechan|civil/i.test(stream) ? (level === 'dae' ? 'technical' : 'engineering')
    : /com|business/i.test(stream) ? 'business' : /art|human/i.test(stream) ? 'creative' : 'general';
  const matric = level === 'class8' || level === 'class9' ? null : int(620, 1080) / 11;
  const fsc = ['university', 'class12'].includes(level) ? int(600, 1050) / 11 : null;

  await pool.query(
    `INSERT INTO profiles (user_id, grade_level, education_level, education_stream, preferred_stream, city, province,
       institution, matric_pct, fsc_pct, entry_test_score, top_riasec_cluster, target_career, family_monthly_income_pkr,
       budget_annual_pkr, graduation_year, interests, languages, goals, bio, level_started_at, created_at, updated_at)
     VALUES ($1,$2,$2,$3,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21)`,
    [id, level, stream, city, province, pick(LEVELS[level].schools), matric?.toFixed(1) ?? null, fsc?.toFixed(1) ?? null,
      level === 'university' ? int(55, 88) : null, quiz.code, pick(cat.careers) ?? null, pick([25000, 40000, 60000, 90000, 150000, 250000]),
      pick([50000, 120000, 300000, 600000]), new Date().getFullYear() + int(0, 5),
      JSON.stringify(sample(['Coding', 'Medicine', 'Business', 'Design', 'Robotics', 'Teaching', 'Freelancing', 'Sports', 'Research'], 3)),
      JSON.stringify(['Urdu', 'English']), `Get into a good ${level === 'university' ? 'job' : 'programme'} in ${area === 'general' ? 'my field' : area}.`,
      `${LEVELS[level].schools[0] === 'FAST-NUCES' ? 'University' : 'Student'} from ${city} interested in ${area}.`,
      createdAt, createdAt, recentSince(createdAt)],
  );

  for (const s of sample([...(SKILLS_BY_AREA[area] || []), ...SKILLS_BY_AREA.general], int(2, 6))) {
    await pool.query(`INSERT INTO user_skills (user_id, name, level, category, created_at) VALUES ($1,$2,$3,$4,$5)`,
      [id, s, pick(['Beginner', 'Intermediate', 'Advanced']), area, recentSince(createdAt)]);
  }

  const quizzes = rand() < 0.85 ? int(1, 2) : 0;
  for (let q = 0; q < quizzes; q++) {
    await pool.query(
      `INSERT INTO quiz_results (user_id, code, top_trait, stream_recommendation, full_scores, created_at) VALUES ($1,$2,$3,$4,$5,$6)`,
      [id, quiz.code, `${quiz.code[0]} · ${quiz.result.ranked[0]}`, `Recommended path for ${stream}`,
        JSON.stringify({ version: 2, level, stream, source: 'static', result: quiz.result }), recentSince(createdAt)],
    );
  }

  // Bookmarks and applications point at real catalog rows and their official links.
  const pools: [string, any[]][] = [['job', cat.jobs], ['scholarship', cat.scholarships], ['university', cat.universities], ['course', cat.courses]];
  for (const [type, rows] of pools) {
    for (const item of sample(rows, int(0, 2))) {
      await pool.query(
        `INSERT INTO bookmarks (user_id, item_id, type, title, metadata, created_at) VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT DO NOTHING`,
        [id, item.id, type, item.title, JSON.stringify({ provider: item.company || item.provider || item.city, officialUrl: item.url }), recentSince(createdAt)],
      );
    }
  }
  const appTargets: [string, any][] = [
    ...sample(cat.jobs, level === 'university' || level === 'dae' ? int(0, 3) : 0).map((j) => [j.is_internship ? 'Job / Internship' : 'Job / Internship', j] as [string, any]),
    ...sample(cat.scholarships, int(0, 2)).map((s) => ['Scholarship', s] as [string, any]),
    ...sample(cat.universities, ['class12', 'university'].includes(level) ? int(0, 3) : 0).map((u) => ['University', u] as [string, any]),
    ...sample(cat.courses, int(0, 2)).map((c) => ['Course', c] as [string, any]),
  ];
  for (const [type, t] of appTargets) {
    const at = recentSince(createdAt);
    await pool.query(
      `INSERT INTO applications (user_id, type, title, target_name, status, applied_date, official_url, notes, created_at, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$9)`,
      [id, type, t.title, t.company || t.provider || t.city || t.title, pick(['Submitted', 'Submitted', 'Under Review', 'Shortlisted', 'Accepted', 'Rejected']),
        at, t.url, 'Applied on the official website.', at],
    );
  }

  const notes: [string, string, string, string][] = [
    ['DEADLINE', 'Scholarship deadline approaching', 'A scholarship you saved closes in 7 days. Open it to apply on the official portal.', '/scholarships'],
    ['SYSTEM', 'New internships near you', `New internships were posted in ${city}. Check the Jobs portal.`, '/jobs'],
    ['SYSTEM', 'Complete your RIASEC assessment', 'Get personalised career matches by finishing the interest test.', '/quiz'],
    ['MENTORSHIP', 'Mentor replied', 'Your mentor responded to your session request.', '/mentorship'],
    ['APPLICATION', 'Application status updated', 'One of your tracked applications moved to Under Review.', '/applications'],
  ];
  for (const [type, title, body, link] of sample(notes, int(1, 4))) {
    const at = recentSince(createdAt);
    await pool.query(`INSERT INTO notifications (user_id, type, title, body, link, is_read, sent_at, created_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$7)`,
      [id, type, title, body, link, rand() < 0.5, at]);
  }

  if (rand() < 0.5) {
    const { rows: [rm] } = await pool.query(`INSERT INTO roadmaps (user_id, selected_career_id, last_updated) VALUES ($1,$2,$3) RETURNING id`,
      [id, pick(['car-1', 'car-2', 'car-3']), recentSince(createdAt)]);
    const done = int(0, 2);
    for (const [pos, [title, period, tasks]] of ROADMAP.entries()) {
      const status = pos < done ? 'completed' : pos === done ? 'current' : 'upcoming';
      const { rows: [ms] } = await pool.query(
        `INSERT INTO roadmap_milestones (roadmap_id, position, title, period, status) VALUES ($1,$2,$3,$4,$5) RETURNING id`,
        [rm.id, pos, title, period, status]);
      for (const [k, text] of tasks.entries()) {
        await pool.query(`INSERT INTO roadmap_tasks (milestone_id, task_key, text, done, updated_at) VALUES ($1,$2,$3,$4,NOW())`,
          [ms.id, `m${pos}t${k}`, text, status === 'completed' || (status === 'current' && rand() < 0.4)]);
      }
    }
  }

  for (const [title, q, a] of sample(CHAT_TOPICS, rand() < 0.6 ? int(1, 2) : 0)) {
    const at = recentSince(createdAt);
    const { rows: [conv] } = await pool.query(`INSERT INTO ai_conversations (user_id, title, created_at, updated_at) VALUES ($1,$2,$3,$3) RETURNING id`, [id, title, at]);
    await pool.query(`INSERT INTO ai_messages (conversation_id, role, content, created_at) VALUES ($1,'user',$2,$3), ($1,'assistant',$4,$5)`,
      [conv.id, q, at, a, new Date(at.getTime() + 4000)]);
  }

  for (let k = 0; k < int(1, 5); k++) {
    const career = rand() < 0.6;
    const label = career ? pick(cat.careers) : pick(cat.universities)?.title;
    if (label) await pool.query(`INSERT INTO usage_events (kind, entity_label, user_id, created_at) VALUES ($1,$2,$3,$4)`,
      [career ? 'career_search' : 'university_view', label, id, recentSince(createdAt)]);
  }

  for (let w = int(1, 4); w >= 1; w--) {
    const date = daysAgo(w * 7).toISOString().slice(0, 10);
    const readiness = Math.min(95, 30 + (4 - w) * 12 + int(0, 15));
    await pool.query(
      `INSERT INTO progress_snapshots (user_id, snapshot_date, skills_count, courses_enrolled, applications_count, roadmap_pct,
         interview_sessions, avg_interview_score, mock_test_sessions, avg_mock_test_score, riasec_completed, readiness_score)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) ON CONFLICT DO NOTHING`,
      [id, date, int(2, 8), int(0, 3), int(0, 5), int(0, 75), int(0, 3), int(55, 85), int(0, 4), int(45, 90), quizzes > 0, readiness]);
  }

  if (rand() < 0.4) {
    await pool.query(`INSERT INTO user_alerts (user_id, type, title, note, alert_at, remind_before_minutes, repeat, status) VALUES ($1,$2,$3,$4,$5,$6,'none','active')`,
      [id, pick(['exam', 'deadline', 'admission', 'scholarship', 'study']), pick(['MDCAT registration', 'Scholarship form due', 'Board exam', 'University admission closes', 'Revise physics']),
        'Added from NexStep', new Date(Date.now() + int(2, 40) * DAY), pick([60, 1440, 2880])]);
  }
  if (rand() < 0.3) {
    await pool.query(`INSERT INTO pilot_feedback (user_id, feedback_type, entity_type, rating, comments, created_at) VALUES ($1,$2,$3,$4,$5,$6)`,
      [id, pick(['recommendation', 'general', 'ui']), pick(['career', 'scholarship', 'app']), int(3, 5),
        pick(['Career matches feel accurate.', 'Scholarship links were really helpful.', 'Please add more internships in my city.', 'The RIASEC test was fun!', 'Urdu translation helps my parents.']), recentSince(createdAt)]);
  }
  if (rand() < 0.2 && cat.plans['premium']) {
    const start = recentSince(createdAt);
    await pool.query(`INSERT INTO subscriptions (user_id, plan_id, status, provider, started_at, expires_at, auto_renew) VALUES ($1,$2,'ACTIVE',$3,$4,$5,TRUE)`,
      [id, pick([cat.plans['premium'], cat.plans['premium-yearly'] || cat.plans['premium']]), pick(['JAZZCASH', 'EASYPAISA', 'CARD']), start, new Date(start.getTime() + 30 * DAY)]);
  }

  // Mentorship: about half the students have a mentor, some with sessions / mock interviews.
  if (mentorIds.length && rand() < 0.5) {
    const mentor = pick(mentorIds);
    await pool.query(`INSERT INTO mentor_assignments (student_id, mentor_id, note, created_at) VALUES ($1,$2,'Matched by subject',$3) ON CONFLICT DO NOTHING`, [id, mentor, recentSince(createdAt)]);
    for (let s = 0; s < int(0, 2); s++) {
      const upcoming = rand() < 0.4;
      const when = upcoming ? new Date(Date.now() + int(1, 14) * DAY) : recentSince(createdAt);
      await pool.query(
        `INSERT INTO mentor_sessions (mentor_id, student_id, topic, scheduled_at, duration_minutes, status, meeting_link, request_message, request_kind, created_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'session',$9)`,
        [mentor, id, pick(['Choosing a university', 'Entry test strategy', 'CV review', 'Scholarship application', 'Internship hunting']), when, pick([30, 45, 60]),
          upcoming ? pick(['upcoming', 'requested']) : pick(['completed', 'completed', 'cancelled']), 'https://meet.google.com/', 'Would love guidance on next steps.', recentSince(createdAt)]);
    }
    if (rand() < 0.4) {
      const reviewed = rand() < 0.6;
      await pool.query(
        `INSERT INTO mock_interviews (student_id, mentor_id, category, status, overall_score, mentor_feedback, submitted_at, reviewed_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [id, mentor, pick(['University Admission', 'Software Engineering', 'Scholarship Interview', 'Medical College']), reviewed ? 'reviewed' : 'submitted',
          reviewed ? int(55, 92) : null, reviewed ? 'Clear answers. Add specific examples from your projects.' : null, recentSince(createdAt), reviewed ? new Date() : null]);
    }
  }
  return id;
}

async function seedMentor(i: number, m: (typeof MENTORS)[number]) {
  const createdAt = daysAgo(int(60, 160));
  const id = await createUser({ first: m.first, last: m.last, role: 'MENTOR', createdAt, n: 100 + i });
  await pool.query(
    `INSERT INTO profiles (user_id, city, province, bio, mentor_profile, created_at, updated_at) VALUES ($1,$2,$3,$4,$5,$6,$6)`,
    [id, m.city, PLACES.find(([c]) => c === m.city)?.[1] ?? 'Punjab', `${m.headline} at ${m.org}. Happy to help students plan their careers.`,
      JSON.stringify({ headline: m.headline, organization: m.org, expertise: m.expertise, subjects: m.subjects, yearsExperience: m.years,
        availability: pick(['Weekends', 'Weekday evenings', 'Saturdays 10am–2pm']), sessionMode: pick(['Online', 'Online / In-person']), maxMentees: 15 }),
      createdAt],
  );
  return id;
}

async function seedRecruiter(i: number, r: (typeof RECRUITERS)[number], cat: Catalog) {
  const createdAt = daysAgo(int(30, 120));
  const id = await createUser({ first: r.first, last: r.last, role: 'RECRUITER', createdAt, n: 200 + i });
  await pool.query(`INSERT INTO profiles (user_id, city, bio, institution, created_at, updated_at) VALUES ($1,$2,$3,$4,$5,$5)`,
    [id, r.city, `Talent acquisition at ${r.company}.`, r.company, createdAt]);
  const ids: string[] = [];
  for (const j of cat.jobs.filter((x) => x.company === r.company).slice(0, 3)) {
    const { rows: [rj] } = await pool.query(
      `INSERT INTO recruiter_jobs (recruiter_id, title, company, location, type, description, skills_required, salary_pkr_min, salary_pkr_max, deadline, is_active, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,TRUE,$11) RETURNING id`,
      [id, j.title, r.company, r.city, j.is_internship ? 'Internship' : 'Full-Time', `Apply via ${j.url}`, JSON.stringify(['Communication', 'Problem Solving']),
        j.is_internship ? 25000 : 90000, j.is_internship ? 40000 : 160000, new Date(Date.now() + int(10, 40) * DAY), recentSince(createdAt)]);
    ids.push(rj.id);
  }
  return ids;
}

async function seedForum(students: string[], mentors: string[]) {
  const everyone = [...students, ...mentors];
  for (const [title, body, category, replies] of FORUM) {
    const author = pick(students);
    const at = recentSince(daysAgo(45));
    const { rows: [post] } = await pool.query(
      `INSERT INTO forum_posts (user_id, title, body, category, is_solved, view_count, vote_count, reply_count, created_at, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,0,$7,$8,$8) RETURNING id`,
      [author, title, body, category, rand() < 0.5, int(20, 400), replies.length, at]);
    for (const [k, text] of replies.entries()) {
      await pool.query(`INSERT INTO forum_replies (post_id, user_id, body, is_accepted, vote_count, created_at) VALUES ($1,$2,$3,$4,$5,$6)`,
        [post.id, k === 0 ? pick(mentors.length ? mentors : students) : pick(everyone), text, k === 0 && rand() < 0.5, int(0, 25), new Date(at.getTime() + (k + 1) * 3_600_000)]);
    }
    const voters = sample(everyone, int(2, 12));
    for (const v of voters) await pool.query(`INSERT INTO forum_votes (user_id, post_id, value) VALUES ($1,$2,1) ON CONFLICT DO NOTHING`, [v, post.id]);
    await pool.query(`UPDATE forum_posts SET vote_count = $2 WHERE id = $1`, [post.id, voters.length]);
  }
}

async function removeExisting() {
  const { rows } = await pool.query(`SELECT id FROM users WHERE email LIKE $1`, [`%@${DEMO_DOMAIN}`]);
  if (!rows.length) return 0;
  const ids = rows.map((r) => r.id);
  // A few tables reference users without ON DELETE CASCADE.
  const { rows: refs } = await pool.query(`
    SELECT tc.table_name, kcu.column_name
      FROM information_schema.table_constraints tc
      JOIN information_schema.key_column_usage kcu ON tc.constraint_name = kcu.constraint_name
      JOIN information_schema.constraint_column_usage ccu ON tc.constraint_name = ccu.constraint_name
      JOIN information_schema.referential_constraints rc ON tc.constraint_name = rc.constraint_name
     WHERE tc.constraint_type = 'FOREIGN KEY' AND ccu.table_name = 'users' AND rc.delete_rule IN ('NO ACTION', 'RESTRICT')`);
  for (const r of refs) await pool.query(`DELETE FROM "${r.table_name}" WHERE "${r.column_name}" = ANY($1::uuid[])`, [ids]);
  await pool.query(`DELETE FROM users WHERE id = ANY($1::uuid[])`, [ids]);
  return ids.length;
}

async function seedAll() {
  const removed = await removeExisting();
  const cat = await loadCatalog();
  const mentors: string[] = [];
  for (const [i, m] of MENTORS.entries()) mentors.push(await seedMentor(i, m));
  const students: string[] = [];
  for (let i = 1; i <= 48; i++) students.push(await seedStudent(i, cat, mentors));
  const recruiterJobs: string[] = [];
  for (const [i, r] of RECRUITERS.entries()) recruiterJobs.push(...(await seedRecruiter(i, r, cat)));
  for (const jobId of recruiterJobs) {
    for (const s of sample(students, int(2, 8))) {
      await pool.query(`INSERT INTO recruiter_applications (job_id, student_id, status, applied_at) VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING`,
        [jobId, s, pick(['Applied', 'Applied', 'Shortlisted', 'Interview', 'Rejected']), recentSince(daysAgo(20))]);
    }
  }
  await seedForum(students, mentors);
  console.log(`✓ Demo users ready: ${students.length} students, ${mentors.length} mentors, ${RECRUITERS.length} recruiters (replaced ${removed}).`);
  return { cat, students, mentors };
}

/** One small piece of activity, like a real user doing something right now. */
async function liveTick(cat: Catalog, students: string[], mentors: string[]) {
  const id = pick(students);
  const { rows: [u] } = await pool.query(`SELECT first_name FROM users WHERE id = $1`, [id]);
  await pool.query(`UPDATE users SET last_login = NOW() WHERE id = $1`, [id]);
  const roll = rand();
  let what: string;
  if (roll < 0.35) {
    const career = rand() < 0.6;
    const label = career ? pick(cat.careers) : pick(cat.universities).title;
    await pool.query(`INSERT INTO usage_events (kind, entity_label, user_id) VALUES ($1,$2,$3)`, [career ? 'career_search' : 'university_view', label, id]);
    what = `${career ? 'searched career' : 'viewed university'} "${label}"`;
  } else if (roll < 0.55) {
    const item = pick([...cat.jobs, ...cat.scholarships]);
    const type = 'company' in item ? 'Job / Internship' : 'Scholarship';
    await pool.query(`INSERT INTO applications (user_id, type, title, target_name, status, applied_date, official_url, notes) VALUES ($1,$2,$3,$4,'Submitted',CURRENT_DATE,$5,'Applied on the official website.')`,
      [id, type, item.title, item.company || item.provider, item.url]);
    what = `applied to "${item.title}"`;
  } else if (roll < 0.7) {
    const item = pick(cat.jobs);
    await pool.query(`INSERT INTO bookmarks (user_id, item_id, type, title, metadata) VALUES ($1,$2,'job',$3,$4) ON CONFLICT DO NOTHING`,
      [id, item.id, item.title, JSON.stringify({ provider: item.company, officialUrl: item.url })]);
    what = `saved "${item.title}"`;
  } else if (roll < 0.82) {
    const { rows: [post] } = await pool.query(`SELECT id, title FROM forum_posts ORDER BY random() LIMIT 1`);
    if (!post) return;
    await pool.query(`INSERT INTO forum_replies (post_id, user_id, body) VALUES ($1,$2,$3)`,
      [post.id, rand() < 0.4 && mentors.length ? pick(mentors) : id, pick(['Thanks, this helped!', 'Same question here — following.', 'I did this last year, happy to share notes.', 'Check the official website for the latest dates.'])]);
    await pool.query(`UPDATE forum_posts SET reply_count = reply_count + 1, view_count = view_count + 1, updated_at = NOW() WHERE id = $1`, [post.id]);
    what = `replied on "${post.title}"`;
  } else if (roll < 0.92) {
    const q = quizResult('class12', pick(Object.keys(STREAM_RIASEC)));
    await pool.query(`INSERT INTO quiz_results (user_id, code, top_trait, stream_recommendation, full_scores) VALUES ($1,$2,$3,'Retake',$4)`,
      [id, q.code, `${q.code[0]} · ${q.result.ranked[0]}`, JSON.stringify({ version: 2, source: 'static', result: q.result })]);
    await pool.query(`UPDATE profiles SET top_riasec_cluster = $2, updated_at = NOW() WHERE user_id = $1`, [id, q.code]);
    what = `completed the RIASEC test (${q.code})`;
  } else {
    await pool.query(`INSERT INTO notifications (user_id, type, title, body, link, sent_at) VALUES ($1,'SYSTEM','New opportunity','A new internship matching your interests was posted.','/jobs',NOW())`, [id]);
    what = 'received a notification';
  }
  console.log(`[live ${new Date().toLocaleTimeString()}] ${u?.first_name ?? 'Student'} ${what}`);
}

async function existingDemoUsers() {
  const { rows } = await pool.query(`SELECT id, role FROM users WHERE email LIKE $1`, [`%@${DEMO_DOMAIN}`]);
  return {
    students: rows.filter((r) => r.role === 'STUDENT').map((r) => r.id as string),
    mentors: rows.filter((r) => r.role === 'MENTOR').map((r) => r.id as string),
  };
}

/** --add=N: keep every existing account and add N more demo students (with full activity). */
async function addStudents(count: number) {
  const { mentors } = await existingDemoUsers();
  const cat = await loadCatalog();
  const { rows } = await pool.query(`SELECT email FROM users WHERE email LIKE $1`, [`%@${DEMO_DOMAIN}`]);
  const used = rows.map((r) => Number(String(r.email).match(/\.(\d+)@/)?.[1]) || 0);
  let n = Math.max(100, ...used) + 1;
  seed = (Date.now() ^ 0x5eed) >>> 0;
  const added: string[] = [];
  for (let k = 0; k < count; k++) added.push(await seedStudent(n++, cat, mentors));
  const { rows: jobs } = await pool.query(
    `SELECT rj.id FROM recruiter_jobs rj JOIN users u ON u.id = rj.recruiter_id WHERE u.email LIKE $1`, [`%@${DEMO_DOMAIN}`]);
  for (const { id: jobId } of jobs) {
    for (const s of sample(added, int(1, 3))) {
      await pool.query(`INSERT INTO recruiter_applications (job_id, student_id, status, applied_at) VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING`,
        [jobId, s, pick(['Applied', 'Applied', 'Shortlisted', 'Interview']), recentSince(daysAgo(20))]);
    }
  }
  const { rows: total } = await pool.query(`SELECT COUNT(*)::int AS c FROM users`);
  console.log(`✓ Added ${added.length} demo students. Users in database: ${total[0].c}.`);
}

async function main() {
  const addArg = process.argv.find((a) => a.startsWith('--add='));
  if (addArg) return addStudents(Math.max(1, Number(addArg.split('=')[1]) || 10));
  // Live mode keeps the population (and the history it has built up) when one exists.
  const existing = LIVE ? await existingDemoUsers() : { students: [], mentors: [] };
  const { cat, students, mentors } = existing.students.length
    ? { cat: await loadCatalog(), ...existing }
    : await seedAll();
  if (!LIVE) return;
  console.log(`Live mode: adding activity every ${INTERVAL_S}s. Press Ctrl+C to stop.`);
  seed = Date.now() >>> 0;
  await new Promise<void>((resolve) => {
    const timer = setInterval(() => liveTick(cat, students, mentors).catch((e) => console.warn('[live]', e.message)), INTERVAL_S * 1000);
    process.on('SIGINT', () => { clearInterval(timer); resolve(); });
  });
}

main()
  .catch((err) => { console.error('Demo user seed failed:', err.message); process.exitCode = 1; })
  .finally(() => pool.end());
