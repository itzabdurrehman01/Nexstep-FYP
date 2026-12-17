/**
 * Online courses and certifications checked on each provider's own page (17 Dec 2026).
 *
 * `pricePkr` 0 means the provider's page says the course is free. `null` means it is paid or
 * the page gives no price, and the app shows "See provider"; the published price is then in
 * the description. `replaces` names old sample entries this one stands in for.
 *
 * Checked and left out: ISC2 "One Million Certified in Cybersecurity" (closed to new enrolments
 * on 20 May 2026), IBM SkillsBuild and Kaggle Learn course pages (not readable), Fortinet NSE
 * (course not found), Oracle (site timed out), LinkedIn/Microsoft Career Essentials (needs a paid
 * subscription), PSEB and Ignite training (no current free programme page), Khan Academy
 * (page did not load).
 */

export const COURSES_VERIFIED_ON = '2026-12-17';

export interface VerifiedCourse {
  title: string;
  provider: string;
  description: string;
  skills: string[];
  duration: string | null;
  format: string;
  pricePkr: number | null;
  url: string;
  replaces?: string[];
}

const DIGISKILLS = 'DigiSkills.pk (Government of Pakistan)';
const digi = (title: string, id: string | null, skills: string[], replaces?: string[]): VerifiedCourse => ({
  title, provider: DIGISKILLS,
  description: 'One of DigiSkills.pk\'s free online courses (Ignite and Virtual University). Lessons are released weekly; e-certificates are issued by VU and Ignite. Enrolment opens batch by batch: Batch-05 started on 1 Dec 2026 and its seats are full.',
  skills, duration: null, format: 'Online', pricePkr: 0,
  url: id ? `https://digiskills.pk/CourseDetails.aspx?Id=${id}` : 'https://digiskills.pk/Courses.aspx',
  replaces,
});

const cs50 = (title: string, slug: string, weeks: string, skills: string[], extra = '', replaces?: string[]): VerifiedCourse => ({
  title, provider: 'Harvard University (CS50)',
  description: `Free through Harvard's OpenCourseWare: lectures, notes and problem sets, ${weeks} of material.${extra} A verified certificate is offered separately through edX.`,
  skills, duration: weeks, format: 'Online', pricePkr: 0, url: `https://cs50.harvard.edu/${slug}/`, replaces,
});

const google = (title: string, slug: string, duration: string, skills: string[], replaces: string[]): VerifiedCourse => ({
  title, provider: 'Google (on Coursera)',
  description: 'Paid: Google lists it at US$49 a month on Coursera after a 7-day free trial (US and Canada price; other countries may differ). Entry level, no experience needed, fully online and self-paced.',
  skills, duration, format: 'Online', pricePkr: null, url: `https://grow.google/certificates/${slug}/`, replaces,
});

const coursera = (title: string, provider: string, slug: string, duration: string, skills: string[], extra = ''): VerifiedCourse => ({
  title, provider,
  description: `Coursera lists it as "Enroll for free".${extra} The certificate is paid; Coursera offers financial aid.`,
  skills, duration, format: 'Online', pricePkr: 0, url: `https://www.coursera.org/learn/${slug}`,
});

const courseraPaid = (title: string, provider: string, slug: string, duration: string, skills: string[], replaces?: string[]): VerifiedCourse => ({
  title, provider,
  description: 'On Coursera ("Enroll now"; included with Coursera Plus where shown). Coursera offers financial aid, and some courses have a full-course, no-certificate option.',
  skills, duration, format: 'Online', pricePkr: null, url: `https://www.coursera.org/learn/${slug}`, replaces,
});

export const VERIFIED_COURSES: VerifiedCourse[] = [
  // ── Harvard CS50 (free OpenCourseWare) ──
  cs50("CS50's Introduction to Computer Science (CS50x)", 'x', '11 weeks', ['C', 'Python', 'SQL', 'Algorithms', 'Data Structures', 'Web Development'], '',
    ['CS50: Introduction to Computer Science']),
  cs50("CS50's Introduction to Programming with Python (CS50P)", 'python', '10 weeks', ['Python', 'Programming', 'Testing']),
  cs50("CS50's Introduction to Artificial Intelligence with Python", 'ai', '7 weeks', ['Python', 'Artificial Intelligence', 'Machine Learning', 'Neural Networks'],
    ' Needs CS50x or a year of Python.'),
  cs50("CS50's Web Programming with Python and JavaScript", 'web', '9 weeks', ['Python', 'JavaScript', 'Django', 'HTML', 'CSS', 'SQL'],
    ' Needs CS50x or prior programming.'),
  cs50("CS50's Introduction to Databases with SQL", 'sql', '7 weeks', ['SQL', 'Databases', 'SQLite']),

  // ── University of Helsinki ──
  { title: 'Elements of AI: Introduction to AI', provider: 'University of Helsinki & MinnaLearn',
    description: 'A free online course for everyone on what AI is and how it works, at your own pace. No programming needed.',
    skills: ['Artificial Intelligence', 'Machine Learning'], duration: 'Self-paced', format: 'Online', pricePkr: 0,
    url: 'https://www.elementsofai.com/', replaces: ['Elements of AI'] },
  { title: 'Elements of AI: Building AI', provider: 'University of Helsinki & MinnaLearn',
    description: 'Free follow-on course on the algorithms behind AI. Some basic Python is recommended.',
    skills: ['Artificial Intelligence', 'Python', 'Machine Learning'], duration: 'Self-paced', format: 'Online', pricePkr: 0,
    url: 'https://www.elementsofai.com/' },
  { title: 'Java Programming I & II (MOOC.fi)', provider: 'University of Helsinki',
    description: 'A free online Java course with automatically tested exercises. A certificate is available for each part. Each of the seven parts takes about 5-20 hours. The university marks it as a legacy course that is no longer updated.',
    skills: ['Java', 'Programming', 'Object-Oriented Programming'], duration: 'About 10 hours per part', format: 'Online', pricePkr: 0,
    url: 'https://java-programming.mooc.fi/' },

  // ── Hugging Face ──
  { title: 'Hugging Face LLM Course', provider: 'Hugging Face',
    description: 'Free, hands-on course on large language models and the Hugging Face libraries.',
    skills: ['Large Language Models', 'NLP', 'Python', 'Transformers'], duration: 'Self-paced', format: 'Online', pricePkr: 0,
    url: 'https://huggingface.co/learn' },
  { title: 'Hugging Face Agents Course', provider: 'Hugging Face',
    description: 'Free, hands-on course on building AI agents.',
    skills: ['AI Agents', 'Large Language Models', 'Python'], duration: 'Self-paced', format: 'Online', pricePkr: 0,
    url: 'https://huggingface.co/learn' },
  { title: 'Hugging Face Deep Reinforcement Learning Course', provider: 'Hugging Face',
    description: 'Free, hands-on course on deep reinforcement learning.',
    skills: ['Reinforcement Learning', 'Deep Learning', 'Python'], duration: 'Self-paced', format: 'Online', pricePkr: 0,
    url: 'https://huggingface.co/learn' },

  // ── Cloud ──
  { title: 'AWS Cloud Practitioner Essentials', provider: 'Amazon Web Services (AWS Skill Builder)',
    description: 'Self-paced digital course on AWS cloud basics, one of AWS Skill Builder\'s free courses. Exam preparation sits in the paid subscription.',
    skills: ['Cloud Computing', 'AWS'], duration: '12 hours 45 minutes', format: 'Online', pricePkr: 0,
    url: 'https://aws.amazon.com/training/digital/aws-cloud-practitioner-essentials/', replaces: ['AWS Cloud Practitioner Essentials'] },

  // ── Cisco Networking Academy ──
  { title: 'Introduction to Cybersecurity', provider: 'Cisco Networking Academy',
    description: 'Free online course from Cisco Networking Academy on the basics of cybersecurity.',
    skills: ['Cybersecurity', 'Networking'], duration: null, format: 'Online', pricePkr: 0,
    url: 'https://www.netacad.com/courses/introduction-to-cybersecurity', replaces: ['Cisco Introduction to Cybersecurity'] },
  { title: 'Networking Basics', provider: 'Cisco Networking Academy',
    description: 'Free online computer networking course from Cisco Networking Academy.',
    skills: ['Networking', 'IP Addressing'], duration: null, format: 'Online', pricePkr: 0,
    url: 'https://www.netacad.com/courses/networking-basics', replaces: ['Cisco Networking Basics'] },
  { title: 'Python Essentials 1', provider: 'Cisco Networking Academy',
    description: 'Free Python course from Cisco Networking Academy; no prior experience needed.',
    skills: ['Python', 'Programming'], duration: null, format: 'Online', pricePkr: 0,
    url: 'https://www.netacad.com/courses/python-essentials-1' },
  { title: 'Linux Unhatched', provider: 'Cisco Networking Academy',
    description: 'Free 8-hour Cisco course covering the basics of Linux.',
    skills: ['Linux', 'Command Line'], duration: '8 hours', format: 'Online', pricePkr: 0,
    url: 'https://www.netacad.com/courses/linux-unhatched' },

  // ── Marketing and business platforms ──
  { title: 'HubSpot Digital Marketing Certification', provider: 'HubSpot Academy',
    description: 'Free self-paced course; pass the assessment to earn the certificate.',
    skills: ['Digital Marketing', 'Content Marketing', 'SEO'], duration: '3 hours', format: 'Online', pricePkr: 0,
    url: 'https://academy.hubspot.com/courses' },
  { title: 'HubSpot Social Media Marketing Certification', provider: 'HubSpot Academy',
    description: 'Free self-paced course; pass the assessment to earn the certificate.',
    skills: ['Social Media Marketing', 'Digital Marketing'], duration: '5 hours', format: 'Online', pricePkr: 0,
    url: 'https://academy.hubspot.com/courses' },
  { title: 'HubSpot Digital Advertising Certification', provider: 'HubSpot Academy',
    description: 'Free self-paced course; pass the assessment to earn the certificate.',
    skills: ['Digital Advertising', 'Digital Marketing'], duration: '4 hours', format: 'Online', pricePkr: 0,
    url: 'https://academy.hubspot.com/courses' },
  { title: 'Salesforce Trailhead', provider: 'Salesforce',
    description: 'Free hands-on Salesforce and AI training with badges and trails. Official Salesforce certification exams are separate.',
    skills: ['Salesforce', 'CRM', 'Cloud Computing'], duration: 'Self-paced', format: 'Online', pricePkr: 0,
    url: 'https://trailhead.salesforce.com' },
  { title: 'Meta Blueprint free courses', provider: 'Meta',
    description: 'Free self-paced courses, webinars and videos on online business and advertising on Meta platforms. Meta Certification exams are separate.',
    skills: ['Digital Marketing', 'Social Media Marketing', 'Digital Advertising'], duration: 'Self-paced', format: 'Online', pricePkr: 0,
    url: 'https://www.facebook.com/business/learn' },

  // ── Pakistan ──
  { title: 'PIAIC AI-101: AI-Driven Development Fundamentals', provider: 'PIAIC',
    description: 'First quarter of PIAIC\'s five-quarter agentic AI programme, with online classes, projects and a hackathon. PIAIC lists enrolment as free.',
    skills: ['Artificial Intelligence', 'AI Agents', 'Python'], duration: 'One quarter (programme: 5 quarters)', format: 'Online', pricePkr: 0,
    url: 'https://www.piaic.org/', replaces: ['PIAIC Artificial Intelligence Program'] },
  { title: 'Virtual University Open Courseware', provider: 'Virtual University of Pakistan',
    description: 'Free VU course material, for example CS101 Introduction to Computing, CS201 Introduction to Programming, CS202 Front End Development, CS205 Information Security and CS435 Cloud Computing. Study material only, no certificate.',
    skills: ['Programming', 'Web Development', 'Information Security', 'Cloud Computing'], duration: 'Self-paced', format: 'Online', pricePkr: 0,
    url: 'https://ocw.vu.edu.pk/Courses.aspx', replaces: ['Virtual University Open Courseware'] },
  digi('Artificial Intelligence using Python', 'AIP301', ['Artificial Intelligence', 'Python', 'Machine Learning'], ['Complete Python & Data Science Bootcamp']),
  digi('Data Analytics and Business Intelligence', 'DBI101', ['Data Analytics', 'Business Intelligence', 'Excel']),
  digi('Digital Literacy', 'DGL101', ['Computer Skills', 'Digital Literacy']),
  digi('WordPress', 'WPS101', ['WordPress', 'Web Development'], ['WordPress Development']),
  digi('SEO (Search Engine Optimization)', 'SEO101', ['SEO', 'Digital Marketing'], ['SEO (Search Engine Optimisation)']),
  digi('Digital Marketing', 'DGM101', ['Digital Marketing', 'Social Media Marketing'], ['Digital Marketing', 'DigiSkills Freelancing & Digital Marketing']),
  digi('Graphic Design', 'GRD101', ['Graphic Design', 'Adobe Photoshop', 'Adobe Illustrator']),
  digi('E-Commerce Management', 'ECM101', ['E-Commerce', 'Online Business']),
  digi('Freelancing', null, ['Freelancing', 'Client Communication'], ['Freelancing']),
  digi('AutoCAD', null, ['AutoCAD', 'Technical Drawing'], ['AutoCAD']),
  digi('QuickBooks', null, ['QuickBooks', 'Accounting'], ['QuickBooks Accounting']),
  digi('Affiliate Marketing', null, ['Affiliate Marketing', 'Digital Marketing'], ['Blogging & Affiliate Marketing']),
  digi('Video Editing Animation and Vlogging', null, ['Video Editing', 'Animation'], ['Video Animation & Editing']),

  // ── Coursera (free to enrol; certificates are paid) ──
  coursera('Programming for Everybody (Getting Started with Python)', 'University of Michigan', 'python', '2 weeks at 10 hours a week', ['Python', 'Programming']),
  coursera('Supervised Machine Learning: Regression and Classification', 'DeepLearning.AI & Stanford Online', 'machine-learning', '3 weeks at 10 hours a week', ['Machine Learning', 'Python', 'Regression']),
  coursera('Crash Course on Python', 'Google (on Coursera)', 'python-crash-course', '2 weeks at 10 hours a week', ['Python', 'Programming', 'Automation']),
  coursera('Foundations: Data, Data, Everywhere', 'Google (on Coursera)', 'foundations-data', '1 week at 10 hours a week', ['Data Analytics', 'Spreadsheets'],
    ' It is the first course of the Google Data Analytics Certificate.'),
  coursera('Technical Support Fundamentals', 'Google (on Coursera)', 'technical-support-fundamentals', '2 weeks at 10 hours a week', ['IT Support', 'Troubleshooting', 'Hardware'],
    ' It is the first course of the Google IT Support Certificate.'),
  coursera('Foundations of Cybersecurity', 'Google (on Coursera)', 'foundations-of-cybersecurity', '1 week at 10 hours a week', ['Cybersecurity', 'Security Frameworks'],
    ' It is the first course of the Google Cybersecurity Certificate.'),
  coursera('Introduction to Cybersecurity Tools & Cyberattacks', 'IBM (on Coursera)', 'introduction-cybersecurity-cyber-attacks', '1 week at 10 hours a week', ['Cybersecurity', 'Networking']),
  coursera('Introduction to HTML5', 'University of Michigan', 'html', '1 week at 10 hours a week', ['HTML', 'Web Development']),
  { title: 'Algorithms, Part I', provider: 'Princeton University (on Coursera)',
    description: 'Free on Coursera: Princeton states all features are free. No certificate is offered.',
    skills: ['Algorithms', 'Data Structures', 'Java'], duration: '5 weeks at 10 hours a week', format: 'Online', pricePkr: 0,
    url: 'https://www.coursera.org/learn/algorithms-part1' },
  courseraPaid('Learning How to Learn', 'Deep Teaching Solutions', 'learning-how-to-learn', '2 weeks at 10 hours a week', ['Study Skills', 'Learning'],
    ['Learning How to Learn: Powerful mental tools to help you master tough subjects']),
  courseraPaid('AI For Everyone', 'DeepLearning.AI', 'ai-for-everyone', '7 hours', ['Artificial Intelligence', 'AI Strategy']),
  courseraPaid('Financial Markets', 'Yale University', 'financial-markets-global', '3 weeks at 10 hours a week', ['Finance', 'Financial Markets', 'Risk Management'],
    ['Financial Markets (Yale)']),

  // ── Google Career Certificates (paid) ──
  google('Google Data Analytics Certificate', 'data-analytics', 'About 240 hours (3-6 months)', ['Data Analytics', 'SQL', 'Spreadsheets', 'R', 'Tableau'],
    ['Google Data Analytics Professional Certificate']),
  google('Google IT Support Certificate', 'it-support', '3-6 months', ['IT Support', 'Networking', 'Operating Systems', 'Troubleshooting'],
    ['Google IT Support Professional Certificate']),
  google('Google Cybersecurity Certificate', 'cybersecurity', 'Under 6 months at 5-10 hours a week', ['Cybersecurity', 'Linux', 'SQL', 'Python'],
    ['Google Cybersecurity Professional Certificate']),
  google('Google Project Management Certificate', 'project-management', 'About 240 hours (3-6 months)', ['Project Management', 'Agile', 'Scrum'],
    ['Google Project Management Professional Certificate']),
  google('Google UX Design Certificate', 'ux-design', 'Under 6 months at 5-10 hours a week', ['UX Design', 'Figma', 'Wireframing', 'Prototyping'], []),
];

/**
 * Old sample rows that the NAVTTC listing had merged into (their links point at NAVTTC course
 * pages). They are NAVTTC courses, so they are relabelled as such.
 */
export const RELABEL_AS_NAVTTC = [
  'E COMMERCE (3 Months)',
  'Graphic Design (Print Media) (6 Months)',
  'Google UX Design Professional Certificate (3 Months)',
];
