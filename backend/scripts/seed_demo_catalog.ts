/**
 * Adds more catalog data so every portal (jobs, internships, scholarships,
 * courses, skills, training institutes) has plenty to browse.
 *
 *   npm run data:seed-catalog
 *
 * Organisations, programmes and links are real; job/internship listings are
 * illustrative openings at those employers, so every row is stored with
 * is_sample = TRUE / verification_status = 'SAMPLE' like the existing samples.
 * Safe to re-run: rows are upserted on their unique keys.
 */
import { pool } from '../src/routes/db.js';
import { tagClassLevels, tagScholarshipDetails } from './tag_class_levels.js';

const DAY = 86_400_000;
const inDays = (n: number) => new Date(Date.now() + n * DAY);

const ALL_UNI = ['class12', 'dae', 'university'];
const UNI = ['university'];

// [title, company, careersUrl, city, province, type, field, experience, skills, salaryMin, salaryMax, levels, remote]
type JobRow = [string, string, string, string, string, string, string, string, string[], number, number, string[], boolean];

const JOBS: JobRow[] = [
  ['Associate Software Engineer', 'Systems Limited', 'https://www.systemsltd.com/careers', 'Lahore', 'Punjab', 'Full-Time', 'Computing', 'Entry Level', ['C#', '.NET', 'SQL', 'Git'], 90000, 140000, UNI, false],
  ['Junior React Developer', '10Pearls', 'https://10pearls.com/careers/', 'Karachi', 'Sindh', 'Full-Time', 'Computing', 'Entry Level', ['React', 'JavaScript', 'REST APIs'], 100000, 160000, UNI, false],
  ['Python Developer (Graduate)', 'Arbisoft', 'https://arbisoft.com/careers', 'Lahore', 'Punjab', 'Full-Time', 'Computing', 'Entry Level', ['Python', 'Django', 'PostgreSQL'], 110000, 170000, UNI, false],
  ['QA Engineer Trainee', 'NETSOL Technologies', 'https://www.netsoltech.com/careers', 'Lahore', 'Punjab', 'Full-Time', 'Computing', 'Entry Level', ['Manual Testing', 'Selenium', 'SQL'], 70000, 110000, UNI, false],
  ['Associate Data Scientist', 'Afiniti', 'https://www.afiniti.com/careers', 'Islamabad', 'Islamabad', 'Full-Time', 'Computing', 'Entry Level', ['Python', 'Statistics', 'Machine Learning'], 180000, 260000, UNI, false],
  ['Flutter Developer', 'VentureDive', 'https://www.venturedive.com/careers/', 'Karachi', 'Sindh', 'Full-Time', 'Computing', '1-2 Years', ['Flutter', 'Dart', 'Firebase'], 150000, 230000, UNI, false],
  ['DevOps Engineer (Junior)', 'Contour Software', 'https://www.contour-software.com/careers/', 'Karachi', 'Sindh', 'Full-Time', 'Computing', '1-2 Years', ['Linux', 'Docker', 'CI/CD', 'AWS'], 160000, 240000, UNI, false],
  ['Software Engineer – Payments', 'i2c Inc.', 'https://www.i2cinc.com/careers/', 'Lahore', 'Punjab', 'Full-Time', 'Computing', 'Entry Level', ['Java', 'Data Structures', 'SQL'], 140000, 200000, UNI, false],
  ['Business Analyst', 'Techlogix', 'https://www.techlogix.com/careers/', 'Lahore', 'Punjab', 'Full-Time', 'Business', 'Entry Level', ['Requirements Gathering', 'Excel', 'Communication'], 90000, 140000, UNI, false],
  ['Full-Stack Developer (Remote)', 'Folio3', 'https://www.folio3.com/careers/', 'Karachi', 'Sindh', 'Remote', 'Computing', '1-2 Years', ['Node.js', 'React', 'MongoDB'], 150000, 220000, UNI, true],
  ['Management Trainee Officer', 'Habib Bank Limited (HBL)', 'https://www.hbl.com/careers', 'Karachi', 'Sindh', 'Full-Time', 'Business', 'Entry Level', ['Finance', 'Communication', 'MS Office'], 85000, 110000, UNI, false],
  ['Islamic Banking Officer', 'Meezan Bank', 'https://www.meezanbank.com/careers/', 'Karachi', 'Sindh', 'Full-Time', 'Business', 'Entry Level', ['Banking', 'Customer Service', 'Islamic Finance'], 70000, 95000, UNI, false],
  ['Supply Chain Trainee', 'Unilever Pakistan', 'https://careers.unilever.com/', 'Lahore', 'Punjab', 'Full-Time', 'Business', 'Entry Level', ['Supply Chain', 'Excel', 'Analytics'], 120000, 160000, UNI, false],
  ['Field Sales Executive', 'Nestlé Pakistan', 'https://www.nestle.pk/jobs', 'Faisalabad', 'Punjab', 'Full-Time', 'Business', 'Entry Level', ['Sales', 'Negotiation', 'Driving Licence'], 75000, 100000, ALL_UNI, false],
  ['Brand Management Associate', 'Procter & Gamble Pakistan', 'https://www.pgcareers.com/', 'Karachi', 'Sindh', 'Full-Time', 'Business', 'Entry Level', ['Marketing', 'Consumer Insights', 'Presentation'], 150000, 200000, UNI, false],
  ['Assistant Electrical Engineer', 'K-Electric', 'https://www.ke.com.pk/careers/', 'Karachi', 'Sindh', 'Full-Time', 'Engineering', 'Entry Level', ['Power Systems', 'AutoCAD', 'Safety'], 95000, 130000, UNI, false],
  ['Process Engineer', 'Engro Fertilizers', 'https://engrocorp.jobs.hr.cloud.sap/', 'Daharki', 'Sindh', 'Full-Time', 'Engineering', 'Entry Level', ['Chemical Engineering', 'Process Safety', 'Aspen HYSYS'], 160000, 220000, UNI, false],
  ['Network Operations Engineer', 'Jazz', 'https://jazz.com.pk/careers', 'Islamabad', 'Islamabad', 'Full-Time', 'Engineering', '1-2 Years', ['Networking', 'CCNA', 'Monitoring'], 120000, 170000, UNI, false],
  ['Staff Nurse', 'Aga Khan University Hospital', 'https://www.aku.edu/careers/', 'Karachi', 'Sindh', 'Full-Time', 'Medical', 'Entry Level', ['BSN', 'PNC Registration', 'Patient Care'], 90000, 130000, UNI, false],
  ['Electrical Technician (DAE)', 'K-Electric', 'https://www.ke.com.pk/careers/', 'Karachi', 'Sindh', 'Full-Time', 'Technical', 'Entry Level', ['DAE Electrical', 'Wiring', 'Safety'], 55000, 75000, ['dae'], false],
  ['Maintenance Technician (DAE Mechanical)', 'Engro Fertilizers', 'https://engrocorp.jobs.hr.cloud.sap/', 'Daharki', 'Sindh', 'Full-Time', 'Technical', 'Entry Level', ['DAE Mechanical', 'Preventive Maintenance'], 60000, 85000, ['dae'], false],
  ['Captain Support Associate', 'Careem', 'https://www.careem.com/en-AE/careers/', 'Karachi', 'Sindh', 'Full-Time', 'Business', 'Entry Level', ['Customer Support', 'English', 'Urdu'], 60000, 80000, ALL_UNI, false],
  ['Government Jobs Search', 'National Job Portal (NJP)', 'https://njp.gov.pk', 'Islamabad', 'Islamabad', 'Full-Time', 'Public Sector', 'All Levels', ['Varies by post'], 0, 0, ALL_UNI, false],
];

const INTERNSHIPS: JobRow[] = [
  ['Software Engineering Summer Intern', 'Systems Limited', 'https://www.systemsltd.com/careers', 'Lahore', 'Punjab', 'Internship', 'Computing', 'Student', ['Programming', 'Git'], 30000, 40000, UNI, false],
  ['Machine Learning Intern', 'Afiniti', 'https://www.afiniti.com/careers', 'Islamabad', 'Islamabad', 'Internship', 'Computing', 'Student', ['Python', 'Pandas', 'ML Basics'], 40000, 60000, UNI, false],
  ['Frontend Development Intern', '10Pearls', 'https://10pearls.com/careers/', 'Islamabad', 'Islamabad', 'Internship', 'Computing', 'Student', ['HTML', 'CSS', 'JavaScript'], 25000, 35000, UNI, false],
  ['Mobile App Intern', 'VentureDive', 'https://www.venturedive.com/careers/', 'Karachi', 'Sindh', 'Internship', 'Computing', 'Student', ['Flutter', 'Kotlin'], 30000, 45000, UNI, false],
  ['QA Intern', 'Arbisoft', 'https://arbisoft.com/careers', 'Lahore', 'Punjab', 'Internship', 'Computing', 'Student', ['Testing', 'Attention to Detail'], 25000, 35000, UNI, false],
  ['Engineering Internship Programme', 'Engro Corporation', 'https://engrocorp.jobs.hr.cloud.sap/', 'Karachi', 'Sindh', 'Internship', 'Engineering', 'Student', ['Engineering Fundamentals', 'Teamwork'], 35000, 50000, UNI, false],
  ['Marketing Summer Intern', 'Unilever Pakistan', 'https://careers.unilever.com/', 'Karachi', 'Sindh', 'Internship', 'Business', 'Student', ['Marketing', 'Research', 'Presentation'], 40000, 50000, UNI, false],
  ['Finance Intern', 'Habib Bank Limited (HBL)', 'https://www.hbl.com/careers', 'Karachi', 'Sindh', 'Internship', 'Business', 'Student', ['Accounting', 'Excel'], 25000, 30000, UNI, false],
  ['Research Internship', 'State Bank of Pakistan', 'https://www.sbp.org.pk/careers/', 'Karachi', 'Sindh', 'Internship', 'Business', 'Student', ['Economics', 'Data Analysis', 'Writing'], 30000, 30000, UNI, false],
  ['Network Engineering Intern', 'Jazz', 'https://jazz.com.pk/careers', 'Islamabad', 'Islamabad', 'Internship', 'Engineering', 'Student', ['Networking', 'Linux'], 30000, 40000, UNI, false],
  ['Distribution Network Intern', 'K-Electric', 'https://www.ke.com.pk/careers/', 'Karachi', 'Sindh', 'Internship', 'Engineering', 'Student', ['Electrical Basics', 'Safety'], 20000, 30000, ['dae', 'university'], false],
  ['PM Youth Internship (Govt. Departments)', 'Prime Minister\'s Youth Programme', 'https://pmyp.gov.pk', 'Islamabad', 'Islamabad', 'Internship', 'Public Sector', 'Fresh Graduate', ['Varies by department'], 25000, 25000, UNI, false],
  ['Healthcare Internship', 'Aga Khan University Hospital', 'https://www.aku.edu/careers/', 'Karachi', 'Sindh', 'Internship', 'Medical', 'Student', ['Biology', 'Communication'], 0, 0, UNI, false],
  ['Remote Web Development Intern', 'Folio3', 'https://www.folio3.com/careers/', 'Karachi', 'Sindh', 'Internship', 'Computing', 'Student', ['JavaScript', 'Node.js'], 20000, 30000, UNI, true],
];

// [name, provider, url, province, category, coverage, amountPkr, maxIncome, minPct, levels, description, deadlineDays]
type ScholarshipRow = [string, string, string, string, string, string, number, number, number, string[], string, number | null];

const SCHOLARSHIPS: ScholarshipRow[] = [
  ['Global Korea Scholarship (GKS)', 'NIIED Korea', 'https://www.studyinkorea.go.kr/', 'Pakistan', 'Merit-Based', 'Tuition, airfare, monthly allowance', 0, 0, 80, ['class12', 'university'], 'Korean government scholarship for undergraduate and graduate degrees.', 120],
  ['MEXT Japanese Government Scholarship', 'Government of Japan', 'https://www.studyinjapan.go.jp/en/', 'Pakistan', 'Merit-Based', 'Tuition, monthly stipend, airfare', 0, 0, 70, ['class12', 'university'], 'Research, undergraduate and technical college study in Japan via the Embassy of Japan.', 140],
  ['LUMS National Outreach Programme (NOP)', 'LUMS', 'https://nop.lums.edu.pk/', 'Pakistan', 'Need-Based', 'Full tuition, hostel and stipend', 0, 100000, 70, ['class11', 'class12'], 'Fully funded undergraduate study at LUMS for talented students from low-income families.', 95],
  ['Benazir Taleemi Wazaif', 'BISP', 'https://bisp.gov.pk/', 'Pakistan', 'Need-Based', 'Quarterly stipend for school children', 4000, 50000, 0, ['class8', 'class9', 'class10', 'class11', 'class12'], 'Conditional education stipends for children of BISP-registered families.', null],
];

// [title, provider, url, skills, duration, format, pricePkr, level, certificate, language, levels, description]
type CourseRow = [string, string, string, string[], string, string, number, string, string, string, string[], string];

const COURSES: CourseRow[] = [
  ['Google Data Analytics Professional Certificate', 'Google (Coursera)', 'https://grow.google/certificates/data-analytics/', ['SQL', 'Spreadsheets', 'Tableau', 'R'], '6 months', 'Online', 0, 'Beginner', 'Professional Certificate', 'English', [], 'Job-ready data analytics skills; financial aid available on Coursera.'],
  ['Google UX Design Professional Certificate', 'Google (Coursera)', 'https://grow.google/certificates/ux-design/', ['Figma', 'Wireframing', 'User Research'], '6 months', 'Online', 0, 'Beginner', 'Professional Certificate', 'English', [], 'Design user-centred products and build a UX portfolio.'],
  ['PIAIC Artificial Intelligence Program', 'PIAIC', 'https://www.piaic.org', ['Python', 'AI', 'Cloud'], '1 year', 'Hybrid', 0, 'Intermediate', 'Programme Certificate', 'English', ['university'], 'Presidential Initiative for AI & Computing — AI, cloud and Web3 tracks.'],
  ['AWS Cloud Practitioner Essentials', 'AWS Skill Builder', 'https://aws.amazon.com/training/', ['AWS', 'Cloud'], '6 hours', 'Online', 0, 'Beginner', 'Completion Badge', 'English', ['dae', 'university'], 'Free introduction to AWS cloud concepts and services.'],
  ['Kaggle Learn: Python & Machine Learning', 'Kaggle', 'https://www.kaggle.com/learn', ['Python', 'Pandas', 'Machine Learning'], 'Self-paced', 'Online', 0, 'Beginner', 'Free Certificate', 'English', ['class11', 'class12', 'university'], 'Short, hands-on micro-courses for data science.'],
  ['Hunarmand Pakistan Skills Programme', 'NAVTTC', 'https://navttc.gov.pk', ['Technical Trades', 'IT Skills'], '3–6 months', 'In-person', 0, 'Beginner', 'NAVTTC Certificate', 'Urdu', ['class10', 'dae'], 'Free technical and vocational training with a monthly stipend.'],
  ['IBM SkillsBuild: AI Fundamentals', 'IBM SkillsBuild', 'https://skillsbuild.org', ['AI', 'Data', 'Professional Skills'], '10 hours', 'Online', 0, 'Beginner', 'Free Badge', 'English', [], 'Free AI, data and workplace skills with digital credentials.'],
  ['Virtual University Open Courseware', 'Virtual University of Pakistan', 'https://ocw.vu.edu.pk', ['Computer Science', 'Business', 'Mathematics'], 'Self-paced', 'Online', 0, 'All levels', 'None', 'Urdu / English', [], 'Free recorded lectures from VU\'s degree courses.'],
];

// [name, category, sub, technical]
const SKILLS: [string, string, string, boolean][] = [
  ['Python', 'Computing', 'Programming', true], ['JavaScript', 'Computing', 'Programming', true], ['Java', 'Computing', 'Programming', true],
  ['C#', 'Computing', 'Programming', true], ['SQL', 'Computing', 'Data', true], ['React', 'Computing', 'Web', true],
  ['Node.js', 'Computing', 'Web', true], ['Flutter', 'Computing', 'Mobile', true], ['HTML & CSS', 'Computing', 'Web', true],
  ['Git', 'Computing', 'Tools', true], ['Docker', 'Computing', 'DevOps', true], ['AWS', 'Computing', 'Cloud', true],
  ['Machine Learning', 'Computing', 'AI', true], ['Data Analysis', 'Computing', 'Data', true], ['Cybersecurity', 'Computing', 'Security', true],
  ['Networking', 'Engineering', 'Telecom', true], ['AutoCAD', 'Engineering', 'Design', true], ['Power Systems', 'Engineering', 'Electrical', true],
  ['Electrical Wiring', 'Technical', 'Trades', true], ['Preventive Maintenance', 'Technical', 'Trades', true], ['Welding', 'Technical', 'Trades', true],
  ['Excel', 'Business', 'Tools', true], ['Accounting', 'Business', 'Finance', true], ['Digital Marketing', 'Business', 'Marketing', true],
  ['Sales', 'Business', 'Commercial', false], ['Graphic Design', 'Creative', 'Design', true], ['Figma', 'Creative', 'Design', true],
  ['Video Editing', 'Creative', 'Media', true], ['Patient Care', 'Medical', 'Clinical', true], ['Laboratory Skills', 'Medical', 'Lab', true],
  ['Communication', 'Soft Skills', 'Interpersonal', false], ['Teamwork', 'Soft Skills', 'Interpersonal', false], ['Problem Solving', 'Soft Skills', 'Thinking', false],
  ['Leadership', 'Soft Skills', 'Management', false], ['Time Management', 'Soft Skills', 'Self-management', false], ['Public Speaking', 'Soft Skills', 'Interpersonal', false],
  ['Critical Thinking', 'Soft Skills', 'Thinking', false], ['Freelancing', 'Business', 'Self-employment', false], ['Urdu & English Writing', 'Soft Skills', 'Writing', false],
];

// [name, short, type, city, province, website, programmes, government]
const INSTITUTES: [string, string, string, string, string, string, string[], boolean][] = [
  ['TEVTA Punjab', 'TEVTA', 'Technical Authority', 'Lahore', 'Punjab', 'https://www.tevta.gop.pk', ['DAE', 'Short courses', 'Trade certificates'], true],
  ['National Vocational & Technical Training Commission', 'NAVTTC', 'Federal Commission', 'Islamabad', 'Islamabad', 'https://navttc.gov.pk', ['Hunarmand Pakistan', 'Skills for All', 'NVQF certificates'], true],
  ['Sindh TEVTA', 'STEVTA', 'Technical Authority', 'Karachi', 'Sindh', 'https://stevta.gos.pk', ['DAE', 'Vocational trades'], true],
  ['KP TEVTA', 'KP TEVTA', 'Technical Authority', 'Peshawar', 'Khyber Pakhtunkhwa', 'https://kptevta.gov.pk', ['DAE', 'Vocational trades'], true],
  ['Punjab Skills Development Fund', 'PSDF', 'Skills Fund', 'Lahore', 'Punjab', 'https://www.psdf.org.pk', ['Free skills training', 'Digital skills', 'Stipends'], true],
  ['The Hunar Foundation', 'THF', 'Non-profit Institute', 'Karachi', 'Sindh', 'https://hunarfoundation.org', ['Technical and vocational trades'], false],
  ['National University of Technology', 'NUTECH', 'University (Technology)', 'Islamabad', 'Islamabad', 'https://nutech.edu.pk', ['B.Tech', 'Diplomas', 'Short courses'], true],
  ['DigiSkills Training Program', 'DigiSkills', 'Online Training', 'Islamabad', 'Islamabad', 'https://digiskills.pk', ['Freelancing', 'Graphic design', 'Digital marketing'], true],
];

/** Dead deep links found in older rows (404 as of Dec 2026) → working pages. */
const LINK_REPAIRS: [RegExp, string][] = [
  [/^https?:\/\/(www\.)?digiskills\.pk\/courses\/.*/i, 'https://digiskills.pk'],
  [/^https?:\/\/(www\.)?hec\.gov\.pk\/english\/scholarships(\/.*)?$/i, 'https://www.hec.gov.pk/english/scholarshipsgrants/Pages/default.aspx'],
  [/^https?:\/\/(www\.)?nust\.edu\.pk\/scholarships\/?$/i, 'https://nust.edu.pk/admissions/scholarships/'],
  [/^https?:\/\/(www\.)?engro\.com\/careers\/?$/i, 'https://engrocorp.jobs.hr.cloud.sap/'],
  [/^https?:\/\/(www\.)?pseb\.org\.pk\/training\/?$/i, 'https://pseb.org.pk'],
  [/^https?:\/\/(www\.)?ignite\.org\.pk\/funding\/?$/i, 'https://ignite.org.pk'],
  [/^https?:\/\/cscuk\.fcdo\.gov\.uk\/apply\/scholarships\/pakistan\/?$/i, 'https://cscuk.fcdo.gov.uk/scholarships/'],
];

const LINK_COLUMNS: [string, string][] = [
  ['jobs', 'application_url'], ['jobs', 'official_url'],
  ['scholarships', 'application_url'], ['scholarships', 'official_url'],
  ['universities', 'official_website'], ['universities', 'admissions_url'],
  ['courses', 'enrollment_url'], ['courses', 'official_url'], ['careers', 'official_url'],
];

async function repairLinks() {
  let fixed = 0;
  for (const [table, column] of LINK_COLUMNS) {
    const { rows } = await pool.query(`SELECT id, ${column} AS url FROM ${table} WHERE ${column} LIKE 'http%'`);
    for (const row of rows) {
      const hit = LINK_REPAIRS.find(([re]) => re.test(row.url));
      if (!hit) continue;
      await pool.query(`UPDATE ${table} SET ${column} = $1 WHERE id = $2`, [hit[1], row.id]);
      fixed++;
    }
  }
  return fixed;
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

async function seedJobs(rows: JobRow[], internship: boolean) {
  let n = 0;
  for (const [i, [title, company, url, city, province, type, field, exp, skills, sMin, sMax, levels, remote]] of rows.entries()) {
    const posted = new Date(Date.now() - ((i * 37) % 21) * DAY);
    await pool.query(
      `INSERT INTO jobs (external_id, title, company, company_website, description, location, city, province,
         employment_type, experience_level, required_skills, salary_min, salary_max, salary_currency,
         application_url, official_url, source_url, posted_at, expires_at, deadline, last_verified_at,
         freshness_status, verification_status, education_levels, is_remote, is_internship, field,
         publisher, is_sample, data_year)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,'PKR',$14,$14,$14,$15,$16,$16,NOW(),
         'FRESH','SAMPLE',$17,$18,$19,$20,$3,TRUE,EXTRACT(YEAR FROM NOW())::int)
       ON CONFLICT (external_id) DO UPDATE SET
         application_url = EXCLUDED.application_url, official_url = EXCLUDED.official_url,
         source_url = EXCLUDED.source_url, deadline = EXCLUDED.deadline, expires_at = EXCLUDED.expires_at,
         last_verified_at = NOW(), updated_at = NOW()`,
      [
        `demo-${internship ? 'intern' : 'job'}-${slug(company)}-${slug(title)}`,
        title, company, new URL(url).origin,
        `${title} at ${company}. Illustrative listing — open the official careers page for current openings and how to apply.`,
        `${city}, Pakistan`, city, province, type, exp, JSON.stringify(skills),
        sMin || null, sMax || null, url, posted, inDays(20 + ((i * 11) % 45)),
        levels, remote, internship, field,
      ],
    );
    n++;
  }
  return n;
}

async function main() {
  const jobs = await seedJobs(JOBS, false);
  const interns = await seedJobs(INTERNSHIPS, true);

  let sch = 0;
  for (const [name, provider, url, province, category, coverage, amount, maxIncome, minPct, levels, desc, dl] of SCHOLARSHIPS) {
    const r = await pool.query(
      `INSERT INTO scholarships (name, provider, description, province, category, coverage, amount_pkr,
         max_family_income, min_academic_pct, education_levels, application_url, official_url, source_record_url,
         deadline, deadline_note, last_verified_at, freshness_status, verification_status, is_sample, data_year)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$11,$11,$12,$13,NOW(),'FRESH','SAMPLE',TRUE,EXTRACT(YEAR FROM NOW())::int)
       ON CONFLICT (name) DO NOTHING`,
      [name, provider, desc, province, category, coverage, amount || null, maxIncome || null, minPct || null, levels, url,
        dl ? inDays(dl) : null, dl ? 'Typical annual window — confirm on the official site' : 'Rolling / check official site'],
    );
    sch += r.rowCount ?? 0;
  }

  let crs = 0;
  for (const [title, provider, url, skills, duration, format, price, level, cert, lang, levels, desc] of COURSES) {
    const r = await pool.query(
      `INSERT INTO courses (external_id, title, provider, description, skills_covered, duration, format, price_pkr,
         enrollment_url, official_url, source_record_url, level, certificate_type, language, is_free, education_levels,
         fee, last_verified_at, freshness_status, verification_status, is_sample, data_year)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$9,$9,$10,$11,$12,$13,$14,$15,NOW(),'FRESH','SAMPLE',TRUE,EXTRACT(YEAR FROM NOW())::int)
       ON CONFLICT (title) DO NOTHING`,
      [`demo-course-${slug(title)}`, title, provider, desc, JSON.stringify(skills), duration, format, price,
        url, level, cert, lang, price === 0, levels, price === 0 ? 'Free' : `PKR ${price}`],
    );
    crs += r.rowCount ?? 0;
  }

  let sk = 0;
  for (const [name, category, sub, technical] of SKILLS) {
    const r = await pool.query(
      `INSERT INTO skills (name, slug, category, sub_category, is_technical, is_soft_skill, verification_status)
       VALUES ($1,$2,$3,$4,$5,$6,'SAMPLE') ON CONFLICT DO NOTHING`,
      [name, slug(name), category, sub, technical, !technical],
    );
    sk += r.rowCount ?? 0;
  }

  let inst = 0;
  for (const [name, short, type, city, province, site, programs, gov] of INSTITUTES) {
    const r = await pool.query(
      `INSERT INTO training_institutes (name, short_name, type, city, province, official_website, programs_offered,
         is_government, source_record_url, last_verified_at, verification_status, freshness_status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$6,NOW(),'SAMPLE','FRESH')
       ON CONFLICT (name, city) DO UPDATE SET official_website = EXCLUDED.official_website`,
      [name, short, type, city, province, site, JSON.stringify(programs), gov],
    );
    inst += r.rowCount ?? 0;
  }

  const repaired = await repairLinks();
  await tagClassLevels();
  await tagScholarshipDetails();

  console.log(`✓ Catalog seeded: ${jobs} jobs, ${interns} internships, ${sch} new scholarships, ${crs} new courses, ${sk} new skills, ${inst} training institutes, ${repaired} dead links repaired.`);
}

main()
  .catch((err) => { console.error('Catalog seed failed:', err.message); process.exitCode = 1; })
  .finally(() => pool.end());
