/**
 * SAMPLE DATA — bachelor degrees offered in Pakistan, for the Degree to Career page.
 * Fees, durations and tests are approximate; check the university website before relying on them.
 * Each degree points at a career field (careersData) so the page can suggest jobs for that field.
 * Keep in step with the other app copy (frontend/src/data/degreesData.js).
 */
import type { Career } from './careersData';

export type Degree = {
  id: string; name: string; nameUr: string; field: string; careerId: string | null;
  duration: string; creditHours: string; eligibility: string; entryTests: string[]; feePerYearPkr: string;
  accreditation: string; difficulty: number; coreSubjects: string[]; topUniversities: string[];
  jobs?: string[]; demandLevel?: string; salaryPkr?: string; hiringSectors?: string[];
};
export type DegreeOutcomes = {
  field: string; jobs: string[]; demandLevel: string; salary: string; hiringSectors: string[];
  postgraduate: { degree: string; test: string; note?: string }[]; growth: string | null;
};

const DEGREES_BASE: Degree[] = [
  { id: 'bs-cs', name: 'BS Computer Science', nameUr: 'بی ایس کمپیوٹر سائنس', field: 'Computing & IT', careerId: 'car-1',
    duration: '4 years (8 semesters)', creditHours: '130–136', eligibility: 'FSc Pre-Engineering / ICS (Pre-Medical with maths deficiency courses)',
    entryTests: ['ECAT', 'NTS-NAT', 'FAST Test', 'NUST NET'], feePerYearPkr: '200,000 – 600,000', accreditation: 'HEC / NCEAC', difficulty: 8,
    coreSubjects: ['Programming', 'Data Structures & Algorithms', 'Databases', 'Operating Systems', 'Artificial Intelligence'],
    topUniversities: ['FAST-NUCES', 'NUST', 'COMSATS', 'LUMS', 'PUCIT', 'Air University'] },
  { id: 'bs-se', name: 'BS Software Engineering', nameUr: 'بی ایس سافٹ ویئر انجینئرنگ', field: 'Computing & IT', careerId: 'car-1',
    duration: '4 years (8 semesters)', creditHours: '130–136', eligibility: 'FSc Pre-Engineering / ICS',
    entryTests: ['ECAT', 'NTS-NAT', 'FAST Test', 'NUST NET'], feePerYearPkr: '200,000 – 550,000', accreditation: 'HEC / NCEAC', difficulty: 7,
    coreSubjects: ['Software Design & Architecture', 'Requirements Engineering', 'Web & Mobile Development', 'Software Testing', 'Project Management'],
    topUniversities: ['NUST', 'FAST-NUCES', 'COMSATS', 'UET Taxila', 'Bahria University'] },
  { id: 'bs-ai', name: 'BS Artificial Intelligence', nameUr: 'بی ایس آرٹیفیشل انٹیلیجنس', field: 'Computing & IT', careerId: 'car-1',
    duration: '4 years (8 semesters)', creditHours: '130–136', eligibility: 'FSc Pre-Engineering / ICS',
    entryTests: ['ECAT', 'NTS-NAT', 'FAST Test', 'NUST NET'], feePerYearPkr: '220,000 – 600,000', accreditation: 'HEC / NCEAC', difficulty: 8,
    coreSubjects: ['Machine Learning', 'Deep Learning', 'Linear Algebra & Probability', 'Computer Vision', 'Natural Language Processing'],
    topUniversities: ['FAST-NUCES', 'NUST', 'Air University', 'GIKI', 'COMSATS'] },
  { id: 'bs-ds', name: 'BS Data Science', nameUr: 'بی ایس ڈیٹا سائنس', field: 'Data & Cyber Security', careerId: 'car-3',
    duration: '4 years (8 semesters)', creditHours: '130–136', eligibility: 'FSc Pre-Engineering / ICS / Pre-Medical with maths',
    entryTests: ['NTS-NAT', 'FAST Test', 'NUST NET'], feePerYearPkr: '200,000 – 550,000', accreditation: 'HEC / NCEAC', difficulty: 7,
    coreSubjects: ['Statistics', 'Python for Data', 'Machine Learning', 'Big Data Systems', 'Data Visualisation'],
    topUniversities: ['FAST-NUCES', 'NUST', 'PUCIT', 'ITU Lahore', 'COMSATS'] },
  { id: 'bs-cyber', name: 'BS Cyber Security', nameUr: 'بی ایس سائبر سیکیورٹی', field: 'Data & Cyber Security', careerId: 'car-3',
    duration: '4 years (8 semesters)', creditHours: '130–136', eligibility: 'FSc Pre-Engineering / ICS',
    entryTests: ['NTS-NAT', 'FAST Test', 'University test'], feePerYearPkr: '200,000 – 500,000', accreditation: 'HEC / NCEAC', difficulty: 7,
    coreSubjects: ['Networks', 'Cryptography', 'Ethical Hacking', 'Digital Forensics', 'Security Operations'],
    topUniversities: ['Air University', 'NUST', 'FAST-NUCES', 'Riphah', 'COMSATS'] },
  { id: 'be-ee', name: 'BE / BSc Electrical Engineering', nameUr: 'الیکٹریکل انجینئرنگ', field: 'Electrical & Computer Engineering', careerId: 'car-4',
    duration: '4 years (8 semesters)', creditHours: '130–140', eligibility: 'FSc Pre-Engineering (60%+) / DAE Electrical',
    entryTests: ['ECAT', 'NUST NET', 'GIKI Test'], feePerYearPkr: '120,000 – 600,000', accreditation: 'PEC', difficulty: 8,
    coreSubjects: ['Circuit Analysis', 'Electronics', 'Power Systems', 'Signals & Systems', 'Control Systems'],
    topUniversities: ['UET Lahore', 'NUST', 'GIKI', 'PIEAS', 'COMSATS'] },
  { id: 'be-ce', name: 'BE Computer Engineering', nameUr: 'کمپیوٹر انجینئرنگ', field: 'Electrical & Computer Engineering', careerId: 'car-4',
    duration: '4 years (8 semesters)', creditHours: '130–140', eligibility: 'FSc Pre-Engineering (60%+)',
    entryTests: ['ECAT', 'NUST NET', 'GIKI Test'], feePerYearPkr: '120,000 – 600,000', accreditation: 'PEC', difficulty: 8,
    coreSubjects: ['Digital Logic Design', 'Embedded Systems', 'Computer Architecture', 'Microprocessors', 'IoT'],
    topUniversities: ['UET Lahore', 'NUST', 'GIKI', 'UET Taxila', 'Air University'] },
  { id: 'be-me', name: 'BE Mechanical Engineering', nameUr: 'مکینیکل انجینئرنگ', field: 'Mechanical & Industrial Engineering', careerId: null,
    duration: '4 years (8 semesters)', creditHours: '130–140', eligibility: 'FSc Pre-Engineering (60%+) / DAE Mechanical',
    entryTests: ['ECAT', 'NUST NET', 'GIKI Test'], feePerYearPkr: '120,000 – 600,000', accreditation: 'PEC', difficulty: 8,
    coreSubjects: ['Thermodynamics', 'Fluid Mechanics', 'Machine Design', 'Manufacturing Processes', 'HVAC'],
    topUniversities: ['UET Lahore', 'NUST', 'GIKI', 'UET Taxila', 'NED'],
    jobs: ['Design Engineer', 'Production / Plant Engineer', 'Maintenance Engineer', 'HVAC Design Engineer', 'Automotive Engineer'],
    demandLevel: 'Medium', salaryPkr: 'PKR 70,000 → 150,000 → 280,000 / month',
    hiringSectors: ['Automotive & assembly plants', 'Textile & FMCG manufacturing', 'Oil, gas & power', 'HVAC / building services', 'Armed Forces engineering'] },
  { id: 'be-civil', name: 'BE Civil Engineering', nameUr: 'سول انجینئرنگ', field: 'Civil, Architecture & Planning', careerId: null,
    duration: '4 years (8 semesters)', creditHours: '130–140', eligibility: 'FSc Pre-Engineering (60%+) / DAE Civil',
    entryTests: ['ECAT', 'NUST NET'], feePerYearPkr: '100,000 – 550,000', accreditation: 'PEC', difficulty: 7,
    coreSubjects: ['Structural Analysis', 'Surveying', 'Geotechnical Engineering', 'Transportation', 'Construction Management'],
    topUniversities: ['UET Lahore', 'NUST', 'NED', 'UET Peshawar', 'MUET'],
    jobs: ['Site Engineer', 'Structural Engineer', 'Project Engineer', 'Quantity Surveyor', 'Highway / Water Resources Engineer'],
    demandLevel: 'Medium', salaryPkr: 'PKR 65,000 → 140,000 → 260,000 / month',
    hiringSectors: ['Construction & EPC firms', 'NHA / WAPDA / C&W', 'Real-estate developers', 'Consultancies', 'Gulf construction projects'] },
  { id: 'mbbs', name: 'MBBS', nameUr: 'ایم بی بی ایس', field: 'Medicine & Health', careerId: 'car-2',
    duration: '5 years + 1 year house job', creditHours: 'Annual / modular system', eligibility: 'FSc Pre-Medical (60%+ marks)',
    entryTests: ['MDCAT'], feePerYearPkr: 'Public ~50,000 – 150,000 · Private 1,800,000 – 2,500,000', accreditation: 'PM&DC', difficulty: 10,
    coreSubjects: ['Anatomy', 'Physiology', 'Pharmacology', 'Pathology', 'Medicine & Surgery'],
    topUniversities: ['KEMU', 'AKU', 'Allama Iqbal MC', 'Dow University', 'Army Medical College'] },
  { id: 'bds', name: 'BDS', nameUr: 'بی ڈی ایس', field: 'Medicine & Health', careerId: 'car-2',
    duration: '4 years + 1 year house job', creditHours: 'Annual / modular system', eligibility: 'FSc Pre-Medical (60%+ marks)',
    entryTests: ['MDCAT'], feePerYearPkr: 'Public ~50,000 – 150,000 · Private 1,500,000 – 2,200,000', accreditation: 'PM&DC', difficulty: 9,
    coreSubjects: ['Dental Anatomy', 'Oral Pathology', 'Prosthodontics', 'Orthodontics', 'Oral Surgery'],
    topUniversities: ["de'Montmorency College of Dentistry", 'Dow University', 'Nishtar Institute of Dentistry', 'Army Medical College'] },
  { id: 'pharmd', name: 'Pharm-D (Doctor of Pharmacy)', nameUr: 'فارم ڈی', field: 'Pharmacy & Life Sciences', careerId: 'car-6',
    duration: '5 years (10 semesters)', creditHours: '~190', eligibility: 'FSc Pre-Medical (60%+ marks)',
    entryTests: ['University test', 'MDCAT (some universities)'], feePerYearPkr: '150,000 – 450,000', accreditation: 'Pharmacy Council of Pakistan', difficulty: 7,
    coreSubjects: ['Pharmaceutics', 'Pharmacology', 'Pharmaceutical Chemistry', 'Pharmacognosy', 'Clinical Pharmacy'],
    topUniversities: ['University of the Punjab', 'University of Karachi', 'Riphah', 'UVAS', 'Hamdard University'] },
  { id: 'bs-biotech', name: 'BS Biotechnology', nameUr: 'بی ایس بائیوٹیکنالوجی', field: 'Pharmacy & Life Sciences', careerId: 'car-6',
    duration: '4 years (8 semesters)', creditHours: '130–136', eligibility: 'FSc Pre-Medical',
    entryTests: ['University test', 'NTS-NAT'], feePerYearPkr: '120,000 – 400,000', accreditation: 'HEC', difficulty: 6,
    coreSubjects: ['Molecular Biology', 'Genetics', 'Microbiology', 'Bioinformatics', 'Biochemistry'],
    topUniversities: ['NUST (ASAB)', 'University of the Punjab', 'COMSATS', 'Quaid-i-Azam University', 'UAF'] },
  { id: 'bba', name: 'BBA (Business Administration)', nameUr: 'بی بی اے', field: 'Business, Accounting & Finance', careerId: 'car-5',
    duration: '4 years (8 semesters)', creditHours: '124–136', eligibility: 'Any Intermediate — ICOM / FSc / FA / A-Levels (45–50%+)',
    entryTests: ['University test', 'NTS-NAT', 'LUMS LCAT / SAT'], feePerYearPkr: '150,000 – 1,200,000', accreditation: 'HEC / NBEAC', difficulty: 5,
    coreSubjects: ['Principles of Management', 'Marketing', 'Financial Accounting', 'Business Economics', 'Human Resource Management'],
    topUniversities: ['LUMS', 'IBA Karachi', 'NUST (NBS)', 'IBA Sukkur', 'University of the Punjab'] },
  { id: 'bs-af', name: 'BS Accounting & Finance', nameUr: 'بی ایس اکاؤنٹنگ اینڈ فنانس', field: 'Business, Accounting & Finance', careerId: 'car-5',
    duration: '4 years (8 semesters)', creditHours: '124–136', eligibility: 'ICOM / FSc / A-Levels (45–50%+)',
    entryTests: ['University test', 'NTS-NAT'], feePerYearPkr: '150,000 – 900,000', accreditation: 'HEC / NBEAC (ICAP / ACCA exemptions vary)', difficulty: 6,
    coreSubjects: ['Financial Accounting', 'Cost Accounting', 'Corporate Finance', 'Auditing', 'Taxation'],
    topUniversities: ['LUMS', 'IBA Karachi', 'NUST (NBS)', 'FAST School of Management', 'Hailey College (PU)'] },
  { id: 'bs-design', name: 'BFA / BS Graphic & Visual Design', nameUr: 'گرافک اور ویژول ڈیزائن', field: 'Design & Digital Media', careerId: 'car-7',
    duration: '4 years (8 semesters)', creditHours: '130–136', eligibility: 'Any Intermediate — FA / FSc / ICS / A-Levels',
    entryTests: ['NCA aptitude & drawing test', 'University test'], feePerYearPkr: '100,000 – 700,000', accreditation: 'HEC', difficulty: 5,
    coreSubjects: ['Drawing & Typography', 'Visual Communication', 'UI/UX Design', 'Motion Graphics', 'Portfolio Studio'],
    topUniversities: ['National College of Arts', 'Indus Valley School', 'BNU', 'COMSATS', 'University of the Punjab'] },
  { id: 'bs-masscom', name: 'BS Mass Communication / Media Studies', nameUr: 'ماس کمیونیکیشن', field: 'Media & Communication', careerId: null,
    duration: '4 years (8 semesters)', creditHours: '124–136', eligibility: 'Any Intermediate — FA / FSc / ICS / ICOM',
    entryTests: ['University test'], feePerYearPkr: '80,000 – 500,000', accreditation: 'HEC', difficulty: 4,
    coreSubjects: ['Journalism', 'Broadcast Media', 'Public Relations', 'Digital & Social Media', 'Media Laws'],
    topUniversities: ['University of the Punjab', 'University of Karachi', 'Beaconhouse National University', 'Riphah', 'IIU Islamabad'],
    jobs: ['Journalist / Reporter', 'Content Writer', 'PR Officer', 'Social Media Manager', 'TV / Video Producer'],
    demandLevel: 'Medium', salaryPkr: 'PKR 50,000 → 110,000 → 220,000 / month',
    hiringSectors: ['TV channels & newspapers', 'Digital agencies', 'Corporate communications', 'NGOs', 'Freelance content'] },
  { id: 'llb', name: 'LLB / BA-LLB (5-year)', nameUr: 'ایل ایل بی', field: 'Law', careerId: null,
    duration: '5 years (10 semesters)', creditHours: '~160', eligibility: 'Any Intermediate (45%+)',
    entryTests: ['LAT (HEC Law Admission Test)'], feePerYearPkr: '80,000 – 900,000', accreditation: 'Pakistan Bar Council / HEC', difficulty: 6,
    coreSubjects: ['Constitutional Law', 'Criminal Law', 'Contract Law', 'Civil Procedure', 'Jurisprudence'],
    topUniversities: ['University of the Punjab', 'LUMS', 'Pakistan College of Law', 'IIU Islamabad', 'SM Law College'],
    jobs: ['Advocate', 'Corporate Legal Advisor', 'Legal Researcher', 'Civil Judge (via PSC exam)', 'Compliance Officer'],
    demandLevel: 'Medium', salaryPkr: 'PKR 40,000 → 120,000 → 300,000+ / month',
    hiringSectors: ['Law firms & chambers', 'Corporate legal departments', 'Judiciary', 'Banks & regulators', 'NGOs / human rights'] },
  { id: 'bs-psych', name: 'BS Psychology', nameUr: 'بی ایس سائیکالوجی', field: 'Social Sciences & Humanities', careerId: null,
    duration: '4 years (8 semesters)', creditHours: '124–136', eligibility: 'Any Intermediate — FSc / FA / ICS',
    entryTests: ['University test'], feePerYearPkr: '80,000 – 600,000', accreditation: 'HEC', difficulty: 5,
    coreSubjects: ['General Psychology', 'Developmental Psychology', 'Research Methods', 'Psychopathology', 'Counselling'],
    topUniversities: ['University of the Punjab', 'Government College University', 'Quaid-i-Azam University', 'Riphah', 'FCCU'],
    jobs: ['Clinical Psychologist (after MS + diploma)', 'School Counsellor', 'HR Officer', 'Research Assistant', 'Behaviour Therapist'],
    demandLevel: 'Medium', salaryPkr: 'PKR 45,000 → 100,000 → 200,000 / month',
    hiringSectors: ['Hospitals & clinics', 'Schools & universities', 'Corporate HR', 'NGOs', 'Private practice'] },
  { id: 'dae', name: 'DAE (Diploma of Associate Engineer)', nameUr: 'ڈی اے ای', field: 'Technical & Vocational', careerId: 'car-8',
    duration: '3 years', creditHours: 'Annual system (PBTE)', eligibility: 'Matric (Science) — usually 45%+',
    entryTests: ['Direct merit admission'], feePerYearPkr: '15,000 – 120,000', accreditation: 'PBTE / TEVTA / NAVTTC', difficulty: 4,
    coreSubjects: ['Electrical / Mechanical Technology', 'Technical Drawing', 'Workshop Practice', 'PLC & Automation', 'Applied Maths'],
    topUniversities: ['GCT Lahore', 'GCT Faisalabad', 'TEVTA Institutes', 'Swedish College Gujrat'] },
];

// ─── More programmes: every university programme in the merit lists, duplicates merged ───
// Compact form: duration, credit hours and accreditation default (DEGREE_DEFAULTS) when left out.
// fit has the same meaning as DEGREE_FIT (riasec, streams, typical merit %, target keywords).
const ENG = ['ECAT', 'NUST NET', 'University test'];
const ENG_FEE = '120,000 – 550,000';
type Fit = { riasec: string; streams: string[]; meritPct: number; keywords: string[] };
type ExtraDegree = Omit<Degree, 'duration' | 'creditHours' | 'accreditation'> & Partial<Pick<Degree, 'duration' | 'creditHours' | 'accreditation'>> & { fit: Fit };
const EXTRA_DEGREES: ExtraDegree[] = [
  // Computing
  { id: 'bs-it', name: 'BS Information Technology', nameUr: 'بی ایس انفارمیشن ٹیکنالوجی', field: 'Computing & IT', careerId: 'car-1',
    eligibility: 'FSc Pre-Engineering / ICS / Pre-Medical with maths deficiency', entryTests: ['NTS-NAT', 'University test'], feePerYearPkr: '150,000 – 450,000', accreditation: 'HEC / NCEAC', difficulty: 6,
    coreSubjects: ['Programming', 'Networking', 'Databases', 'Web Technologies', 'IT Project Management'], topUniversities: ['PUCIT', 'COMSATS', 'University of Sargodha', 'BZU Multan', 'Air University'],
    fit: { riasec: 'ICR', streams: ['pre-eng', 'ics', 'pre-med'], meritPct: 62, keywords: ['it', 'network', 'administrator', 'support'] } },
  // Engineering
  { id: 'be-chem', name: 'BE Chemical Engineering', nameUr: 'کیمیکل انجینئرنگ', field: 'Chemical, Materials & Energy Engineering', careerId: null,
    eligibility: 'FSc Pre-Engineering (60%+)', entryTests: ENG, feePerYearPkr: ENG_FEE, accreditation: 'PEC', difficulty: 7,
    coreSubjects: ['Chemical Process Principles', 'Heat & Mass Transfer', 'Reaction Engineering', 'Process Control', 'Plant Design'], topUniversities: ['UET Lahore', 'NUST', 'PIEAS', 'NED', 'COMSATS Lahore'],
    jobs: ['Process Engineer', 'Production Engineer', 'Plant Operations Engineer', 'Quality Control Engineer', 'HSE Engineer'], demandLevel: 'Medium', salaryPkr: 'PKR 75,000 → 160,000 → 300,000 / month',
    hiringSectors: ['Fertiliser plants', 'Oil refineries', 'Cement & sugar mills', 'Pharma & FMCG manufacturing'],
    fit: { riasec: 'IRC', streams: ['pre-eng'], meritPct: 72, keywords: ['chemical', 'process', 'refinery', 'plant'] } },
  { id: 'be-petroleum', name: 'BE Petroleum & Gas Engineering', nameUr: 'پیٹرولیم اینڈ گیس انجینئرنگ', field: 'Chemical, Materials & Energy Engineering', careerId: null,
    eligibility: 'FSc Pre-Engineering (60%+)', entryTests: ENG, feePerYearPkr: ENG_FEE, accreditation: 'PEC', difficulty: 7,
    coreSubjects: ['Reservoir Engineering', 'Drilling Engineering', 'Petroleum Geology', 'Production Engineering', 'Well Logging'], topUniversities: ['UET Lahore', 'NED', 'MUET', 'Dawood UET', 'UET Peshawar'],
    jobs: ['Drilling Engineer', 'Reservoir Engineer', 'Production Engineer', 'Field Engineer'], demandLevel: 'Medium', salaryPkr: 'PKR 90,000 → 200,000 → 400,000 / month',
    hiringSectors: ['OGDCL / PPL / MPCL', 'International oil service companies', 'Gas utilities (SNGPL, SSGC)', 'Gulf oilfields'],
    fit: { riasec: 'RIC', streams: ['pre-eng'], meritPct: 70, keywords: ['petroleum', 'oil', 'gas', 'drilling'] } },
  { id: 'be-mining', name: 'BE Mining Engineering', nameUr: 'مائننگ انجینئرنگ', field: 'Chemical, Materials & Energy Engineering', careerId: null,
    eligibility: 'FSc Pre-Engineering (60%+)', entryTests: ENG, feePerYearPkr: '100,000 – 300,000', accreditation: 'PEC', difficulty: 6,
    coreSubjects: ['Mine Surveying', 'Rock Mechanics', 'Mine Ventilation', 'Mineral Processing', 'Mine Safety'], topUniversities: ['UET Lahore', 'UET Peshawar', 'BUITEMS Quetta', 'MUET'],
    jobs: ['Mining Engineer', 'Mine Planning Engineer', 'Safety Engineer', 'Mineral Processing Engineer'], demandLevel: 'Medium', salaryPkr: 'PKR 70,000 → 140,000 → 260,000 / month',
    hiringSectors: ['Coal & mineral projects (Thar, Balochistan)', 'Cement companies', 'Public mineral departments'],
    fit: { riasec: 'RIC', streams: ['pre-eng'], meritPct: 62, keywords: ['mining', 'mine', 'minerals'] } },
  { id: 'be-metallurgy', name: 'BE Metallurgical & Materials Engineering', nameUr: 'میٹلرجیکل اینڈ میٹیریلز انجینئرنگ', field: 'Chemical, Materials & Energy Engineering', careerId: null,
    eligibility: 'FSc Pre-Engineering (60%+)', entryTests: ENG, feePerYearPkr: ENG_FEE, accreditation: 'PEC', difficulty: 6,
    coreSubjects: ['Physical Metallurgy', 'Materials Characterisation', 'Corrosion', 'Polymers & Composites', 'Failure Analysis'], topUniversities: ['UET Lahore', 'NUST (SCME)', 'GIKI', 'NED', 'PIEAS'],
    jobs: ['Materials Engineer', 'Quality / Inspection Engineer', 'Welding Engineer', 'Corrosion Engineer'], demandLevel: 'Medium', salaryPkr: 'PKR 70,000 → 140,000 → 260,000 / month',
    hiringSectors: ['Steel & foundries', 'Defence production', 'Automotive parts', 'Oil & gas inspection'],
    fit: { riasec: 'IRC', streams: ['pre-eng'], meritPct: 65, keywords: ['metallurgy', 'materials', 'steel', 'welding'] } },
  { id: 'be-polymer', name: 'BE Polymer Engineering', nameUr: 'پولیمر انجینئرنگ', field: 'Chemical, Materials & Energy Engineering', careerId: null,
    eligibility: 'FSc Pre-Engineering (60%+)', entryTests: ENG, feePerYearPkr: ENG_FEE, accreditation: 'PEC', difficulty: 6,
    coreSubjects: ['Polymer Chemistry', 'Polymer Processing', 'Rubber Technology', 'Composites', 'Plastics Testing'], topUniversities: ['UET Lahore (KSK)', 'NED', 'NTU Faisalabad'],
    jobs: ['Polymer Process Engineer', 'Plastics Product Engineer', 'Quality Engineer', 'R&D Engineer'], demandLevel: 'Medium', salaryPkr: 'PKR 65,000 → 130,000 → 240,000 / month',
    hiringSectors: ['Plastics & packaging', 'Paint & coatings', 'Tyre & rubber', 'Textile chemicals'],
    fit: { riasec: 'IRC', streams: ['pre-eng'], meritPct: 62, keywords: ['polymer', 'plastics', 'rubber'] } },
  { id: 'be-textile', name: 'BS / BE Textile Engineering', nameUr: 'ٹیکسٹائل انجینئرنگ', field: 'Chemical, Materials & Energy Engineering', careerId: null,
    eligibility: 'FSc Pre-Engineering (60%+)', entryTests: ENG, feePerYearPkr: '120,000 – 400,000', accreditation: 'PEC', difficulty: 6,
    coreSubjects: ['Yarn Manufacturing', 'Weaving & Knitting', 'Textile Chemistry', 'Garment Technology', 'Quality Control'], topUniversities: ['NTU Faisalabad', 'UET Lahore (Faisalabad)', 'NED', 'BUITEMS'],
    jobs: ['Production Engineer', 'Merchandiser', 'Quality Assurance Engineer', 'Dyeing / Processing Engineer'], demandLevel: 'High', salaryPkr: 'PKR 65,000 → 140,000 → 280,000 / month',
    hiringSectors: ['Textile & apparel exporters', 'Spinning & weaving mills', 'Buying houses'],
    fit: { riasec: 'RIC', streams: ['pre-eng'], meritPct: 60, keywords: ['textile', 'garment', 'apparel', 'merchandiser'] } },
  { id: 'be-mechatronics', name: 'BE Mechatronics & Control Engineering', nameUr: 'میکاٹرانکس انجینئرنگ', field: 'Mechanical & Industrial Engineering', careerId: 'car-4',
    eligibility: 'FSc Pre-Engineering (60%+)', entryTests: ENG, feePerYearPkr: ENG_FEE, accreditation: 'PEC', difficulty: 8,
    coreSubjects: ['Robotics', 'Control Systems', 'Embedded Systems', 'Machine Design', 'Industrial Automation'], topUniversities: ['NUST (EME)', 'UET Lahore', 'Air University', 'UET Taxila', 'Bahria University'],
    fit: { riasec: 'RIC', streams: ['pre-eng'], meritPct: 74, keywords: ['mechatronics', 'robotics', 'robot', 'automation'] } },
  { id: 'be-industrial', name: 'BE Industrial & Manufacturing Engineering', nameUr: 'انڈسٹریل اینڈ مینوفیکچرنگ انجینئرنگ', field: 'Mechanical & Industrial Engineering', careerId: null,
    eligibility: 'FSc Pre-Engineering (60%+)', entryTests: ENG, feePerYearPkr: ENG_FEE, accreditation: 'PEC', difficulty: 7,
    coreSubjects: ['Operations Research', 'Production Planning', 'Lean Manufacturing', 'Quality Engineering', 'Supply Chain'], topUniversities: ['UET Lahore', 'NED', 'UET Taxila', 'UET Peshawar'],
    jobs: ['Production Planner', 'Industrial Engineer', 'Supply Chain Engineer', 'Quality Engineer'], demandLevel: 'Medium', salaryPkr: 'PKR 70,000 → 150,000 → 280,000 / month',
    hiringSectors: ['Manufacturing & FMCG', 'Automotive assembly', 'Textile exporters', 'Logistics companies'],
    fit: { riasec: 'ECR', streams: ['pre-eng'], meritPct: 66, keywords: ['industrial', 'manufacturing', 'supply chain', 'production'] } },
  { id: 'be-automotive', name: 'BE Automotive Engineering', nameUr: 'آٹوموٹیو انجینئرنگ', field: 'Mechanical & Industrial Engineering', careerId: null,
    eligibility: 'FSc Pre-Engineering (60%+)', entryTests: ENG, feePerYearPkr: ENG_FEE, accreditation: 'PEC', difficulty: 7,
    coreSubjects: ['Vehicle Dynamics', 'IC Engines', 'Automotive Electronics', 'Electric Vehicles', 'Vehicle Design'], topUniversities: ['NED', 'UET Lahore', 'Institute of Space Technology'],
    jobs: ['Automotive Engineer', 'Vehicle Design Engineer', 'EV Systems Engineer', 'Service Engineer'], demandLevel: 'Medium', salaryPkr: 'PKR 70,000 → 150,000 → 270,000 / month',
    hiringSectors: ['Car & motorcycle assemblers', 'Auto-parts vendors', 'EV start-ups'],
    fit: { riasec: 'RIC', streams: ['pre-eng'], meritPct: 66, keywords: ['automotive', 'car', 'vehicle', 'ev'] } },
  { id: 'be-biomedical', name: 'BE Biomedical Engineering', nameUr: 'بائیو میڈیکل انجینئرنگ', field: 'Electrical & Computer Engineering', careerId: null,
    eligibility: 'FSc Pre-Engineering or Pre-Medical with maths (60%+)', entryTests: ENG, feePerYearPkr: ENG_FEE, accreditation: 'PEC', difficulty: 7,
    coreSubjects: ['Biomedical Instrumentation', 'Medical Imaging', 'Biomechanics', 'Biosignal Processing', 'Human Physiology'], topUniversities: ['NUST (SMME)', 'UET Lahore', 'Riphah', 'Sir Syed UET', 'MUET'],
    jobs: ['Biomedical Engineer', 'Medical Equipment Engineer', 'Clinical Engineer', 'Medical Device Sales Engineer'], demandLevel: 'Medium', salaryPkr: 'PKR 65,000 → 140,000 → 260,000 / month',
    hiringSectors: ['Hospitals', 'Medical equipment vendors', 'Diagnostic labs', 'Health-tech start-ups'],
    fit: { riasec: 'IRS', streams: ['pre-eng', 'pre-med'], meritPct: 66, keywords: ['biomedical', 'medical equipment', 'device'] } },
  { id: 'be-agri', name: 'BS / BE Agricultural Engineering', nameUr: 'زرعی انجینئرنگ', field: 'Agriculture, Food & Veterinary', careerId: null,
    eligibility: 'FSc Pre-Engineering (60%+)', entryTests: ['ECAT', 'University test'], feePerYearPkr: '80,000 – 250,000', accreditation: 'PEC', difficulty: 5,
    coreSubjects: ['Farm Machinery', 'Irrigation & Drainage', 'Soil & Water Engineering', 'Post-harvest Technology', 'Renewable Energy'], topUniversities: ['UAF Faisalabad', 'PMAS Arid Agriculture University', 'Sindh Agriculture University'],
    jobs: ['Agricultural Engineer', 'Irrigation Engineer', 'Farm Machinery Engineer', 'Water Management Officer'], demandLevel: 'Medium', salaryPkr: 'PKR 60,000 → 120,000 → 220,000 / month',
    hiringSectors: ['Agriculture departments', 'Irrigation & WAPDA', 'Tractor & machinery firms', 'Agri-tech'],
    fit: { riasec: 'RIC', streams: ['pre-eng'], meritPct: 58, keywords: ['agricultural engineer', 'irrigation', 'farm machinery'] } },
  { id: 'be-environmental', name: 'BE Environmental Engineering', nameUr: 'انوائرنمنٹل انجینئرنگ', field: 'Civil, Architecture & Planning', careerId: null,
    eligibility: 'FSc Pre-Engineering (60%+)', entryTests: ENG, feePerYearPkr: ENG_FEE, accreditation: 'PEC', difficulty: 6,
    coreSubjects: ['Water & Wastewater Treatment', 'Air Pollution Control', 'Solid Waste Management', 'Environmental Impact Assessment', 'Hydrology'], topUniversities: ['NUST (IESE)', 'UET Lahore', 'UET Taxila', 'MUET'],
    jobs: ['Environmental Engineer', 'EIA Consultant', 'Water Treatment Engineer', 'HSE Officer'], demandLevel: 'Medium', salaryPkr: 'PKR 60,000 → 130,000 → 240,000 / month',
    hiringSectors: ['Environmental consultancies', 'EPA departments', 'Industrial plants', 'Development sector (UN, WB projects)'],
    fit: { riasec: 'IRS', streams: ['pre-eng'], meritPct: 64, keywords: ['environmental engineer', 'water treatment', 'wastewater'] } },
  { id: 'b-arch', name: 'B.Arch Architecture', nameUr: 'بی آرک آرکیٹیکچر', field: 'Civil, Architecture & Planning', careerId: null,
    duration: '5 years (10 semesters)', creditHours: '~170', eligibility: 'FSc Pre-Engineering / ICS / A-Levels (60%+)', entryTests: ['Aptitude & drawing test', 'ECAT (some universities)'], feePerYearPkr: '120,000 – 700,000', accreditation: 'PCATP', difficulty: 7,
    coreSubjects: ['Architectural Design Studio', 'Building Construction', 'History of Architecture', 'Structures', 'Urban Design'], topUniversities: ['National College of Arts', 'UET Lahore', 'NED', 'COMSATS Islamabad', 'Indus Valley School'],
    jobs: ['Architect', 'Interior Architect', 'Urban Designer', '3D Visualiser', 'Project Architect'], demandLevel: 'Medium', salaryPkr: 'PKR 60,000 → 140,000 → 300,000 / month',
    hiringSectors: ['Architecture firms', 'Real-estate developers', 'Construction companies', 'Freelance design'],
    fit: { riasec: 'ARI', streams: ['pre-eng', 'ics'], meritPct: 70, keywords: ['architect', 'architecture', 'interior'] } },
  { id: 'bs-crp', name: 'BS City & Regional Planning', nameUr: 'سٹی اینڈ ریجنل پلاننگ', field: 'Civil, Architecture & Planning', careerId: null,
    eligibility: 'FSc Pre-Engineering / ICS', entryTests: ['ECAT', 'University test'], feePerYearPkr: '80,000 – 300,000', accreditation: 'PCATP', difficulty: 5,
    coreSubjects: ['Urban Planning', 'GIS & Remote Sensing', 'Transport Planning', 'Housing', 'Planning Law'], topUniversities: ['UET Lahore', 'NED', 'MUET'],
    jobs: ['Town Planner', 'GIS Analyst', 'Transport Planner', 'Development Authority Officer'], demandLevel: 'Medium', salaryPkr: 'PKR 55,000 → 110,000 → 200,000 / month',
    hiringSectors: ['Development authorities (LDA, CDA)', 'Housing societies', 'Planning consultancies'],
    fit: { riasec: 'IEC', streams: ['pre-eng', 'ics'], meritPct: 58, keywords: ['town planner', 'urban', 'planning', 'gis'] } },
  // Health
  { id: 'dpt', name: 'Doctor of Physical Therapy (DPT)', nameUr: 'ڈاکٹر آف فزیکل تھراپی', field: 'Nursing & Allied Health', careerId: null,
    duration: '5 years (10 semesters)', creditHours: '~170', eligibility: 'FSc Pre-Medical (60%+)', entryTests: ['University test', 'MDCAT (some universities)'], feePerYearPkr: '150,000 – 500,000', accreditation: 'HEC (Allied Health Council)', difficulty: 7,
    coreSubjects: ['Anatomy', 'Biomechanics', 'Exercise Therapy', 'Neurological Physiotherapy', 'Sports Rehabilitation'], topUniversities: ['Riphah', 'KEMU', 'University of Lahore', 'Dow University', 'Shifa Tameer-e-Millat'],
    jobs: ['Physiotherapist', 'Sports Rehabilitation Specialist', 'Clinical Physical Therapist', 'Rehab Centre Owner'], demandLevel: 'High', salaryPkr: 'PKR 50,000 → 120,000 → 250,000 / month',
    hiringSectors: ['Hospitals', 'Rehab centres', 'Sports clubs', 'Private clinics', 'Gulf healthcare'],
    fit: { riasec: 'SIR', streams: ['pre-med'], meritPct: 75, keywords: ['physiotherapist', 'physio', 'physical therapy', 'rehab'] } },
  { id: 'bs-nursing', name: 'BS Nursing (Generic)', nameUr: 'بی ایس نرسنگ', field: 'Nursing & Allied Health', careerId: null,
    eligibility: 'FSc Pre-Medical (50%+)', entryTests: ['University / college test'], feePerYearPkr: 'Public ~20,000 – 80,000 (often with stipend) · Private 200,000 – 500,000', accreditation: 'Pakistan Nursing & Midwifery Council', difficulty: 5,
    coreSubjects: ['Fundamentals of Nursing', 'Anatomy & Physiology', 'Medical-Surgical Nursing', 'Paediatric Nursing', 'Community Health'], topUniversities: ['AKU School of Nursing', 'College of Nursing (Lahore / Rawalpindi)', 'Shifa College of Nursing', 'Dow University'],
    jobs: ['Registered Nurse', 'ICU / Critical Care Nurse', 'Nurse Educator', 'Community Health Nurse'], demandLevel: 'Very High', salaryPkr: 'PKR 50,000 → 100,000 → 200,000 / month (much higher abroad)',
    hiringSectors: ['Public & private hospitals', 'Armed Forces nursing', 'UK / Gulf hospitals', 'Home care'],
    fit: { riasec: 'SIC', streams: ['pre-med'], meritPct: 65, keywords: ['nurse', 'nursing'] } },
  { id: 'bs-mlt', name: 'BS Medical Lab Technology / Allied Health', nameUr: 'میڈیکل لیب ٹیکنالوجی', field: 'Nursing & Allied Health', careerId: null,
    eligibility: 'FSc Pre-Medical (50%+)', entryTests: ['University test'], feePerYearPkr: '100,000 – 350,000', accreditation: 'HEC (Allied Health Council)', difficulty: 5,
    coreSubjects: ['Haematology', 'Clinical Chemistry', 'Microbiology', 'Histopathology', 'Blood Banking'], topUniversities: ['University of Lahore', 'Riphah', 'UHS Lahore', 'Dow University'],
    jobs: ['Medical Lab Technologist', 'Radiology Technologist', 'Blood Bank Officer', 'Lab Supervisor'], demandLevel: 'High', salaryPkr: 'PKR 40,000 → 90,000 → 170,000 / month',
    hiringSectors: ['Diagnostic labs', 'Hospitals', 'Blood banks', 'Research labs'],
    fit: { riasec: 'IRC', streams: ['pre-med'], meritPct: 60, keywords: ['lab', 'technologist', 'radiology', 'paramedic', 'allied health'] } },
  { id: 'bs-public-health', name: 'BS Public Health', nameUr: 'بی ایس پبلک ہیلتھ', field: 'Nursing & Allied Health', careerId: null,
    eligibility: 'FSc Pre-Medical / any science intermediate', entryTests: ['University test'], feePerYearPkr: '100,000 – 350,000', difficulty: 4,
    coreSubjects: ['Epidemiology', 'Biostatistics', 'Health Policy', 'Nutrition', 'Health Promotion'], topUniversities: ['Health Services Academy', 'Riphah', 'University of Lahore', 'Dow University'],
    jobs: ['Public Health Officer', 'Monitoring & Evaluation Officer', 'Health Programme Coordinator', 'Research Associate'], demandLevel: 'Medium', salaryPkr: 'PKR 50,000 → 110,000 → 220,000 / month',
    hiringSectors: ['Health departments', 'WHO / UNICEF projects', 'NGOs', 'Research organisations'],
    fit: { riasec: 'SIE', streams: ['pre-med', 'pre-eng'], meritPct: 55, keywords: ['public health', 'health officer', 'epidemiologist'] } },
  { id: 'dvm', name: 'Doctor of Veterinary Medicine (DVM)', nameUr: 'ڈاکٹر آف ویٹرنری میڈیسن', field: 'Agriculture, Food & Veterinary', careerId: null,
    duration: '5 years (10 semesters)', creditHours: '~190', eligibility: 'FSc Pre-Medical (60%+)', entryTests: ['University test', 'MDCAT (some universities)'], feePerYearPkr: '60,000 – 250,000', accreditation: 'Pakistan Veterinary Medical Council', difficulty: 6,
    coreSubjects: ['Veterinary Anatomy', 'Animal Physiology', 'Veterinary Pathology', 'Animal Nutrition', 'Surgery & Medicine'], topUniversities: ['UVAS Lahore', 'UAF Faisalabad', 'CVAS Jhang', 'Sindh Agriculture University'],
    jobs: ['Veterinary Doctor', 'Livestock Officer', 'Poultry Consultant', 'Pet Clinic Owner'], demandLevel: 'Medium', salaryPkr: 'PKR 60,000 → 120,000 → 250,000 / month',
    hiringSectors: ['Livestock departments', 'Poultry & dairy companies', 'Pet clinics', 'Feed & pharma companies'],
    fit: { riasec: 'IRS', streams: ['pre-med'], meritPct: 70, keywords: ['vet', 'veterinary', 'animal', 'livestock'] } },
  { id: 'bsc-agri', name: 'BSc (Hons) Agriculture', nameUr: 'بی ایس سی ایگریکلچر', field: 'Agriculture, Food & Veterinary', careerId: null,
    eligibility: 'FSc Pre-Medical / Pre-Engineering / FSc Agriculture', entryTests: ['University test'], feePerYearPkr: '50,000 – 200,000', difficulty: 4,
    coreSubjects: ['Agronomy', 'Plant Breeding & Genetics', 'Soil Science', 'Entomology', 'Horticulture'], topUniversities: ['UAF Faisalabad', 'PMAS Arid Agriculture University', 'Sindh Agriculture University', 'University of Agriculture Peshawar'],
    jobs: ['Agriculture Officer', 'Field Assistant / Agronomist', 'Seed & Fertiliser Company Officer', 'Agri-business Manager'], demandLevel: 'Medium', salaryPkr: 'PKR 50,000 → 100,000 → 200,000 / month',
    hiringSectors: ['Agriculture departments', 'Seed, pesticide & fertiliser companies', 'Banks (agri loans)', 'Agri-tech'],
    fit: { riasec: 'RIC', streams: ['pre-med', 'pre-eng'], meritPct: 55, keywords: ['agriculture', 'agronomist', 'farming', 'crops'] } },
  { id: 'bs-food', name: 'BS Food Science & Technology', nameUr: 'فوڈ سائنس اینڈ ٹیکنالوجی', field: 'Agriculture, Food & Veterinary', careerId: null,
    eligibility: 'FSc Pre-Medical / Pre-Engineering', entryTests: ['University test'], feePerYearPkr: '60,000 – 300,000', difficulty: 4,
    coreSubjects: ['Food Chemistry', 'Food Microbiology', 'Food Processing', 'Quality Assurance', 'Nutrition'], topUniversities: ['UAF Faisalabad', 'UVAS Lahore', 'University of Agriculture Peshawar', 'Sindh Agriculture University'],
    jobs: ['Food Technologist', 'Quality Assurance Officer', 'Production Officer', 'Food Safety Inspector'], demandLevel: 'Medium', salaryPkr: 'PKR 50,000 → 110,000 → 220,000 / month',
    hiringSectors: ['Food & beverage companies', 'Food authorities', 'Dairy & bakery', 'Export processing'],
    fit: { riasec: 'IRC', streams: ['pre-med', 'pre-eng'], meritPct: 55, keywords: ['food', 'nutrition', 'nutritionist', 'dietitian'] } },
  // Sciences
  { id: 'bs-physics', name: 'BS Physics', nameUr: 'بی ایس فزکس', field: 'Natural Sciences & Mathematics', careerId: null,
    eligibility: 'FSc Pre-Engineering / ICS (Physics)', entryTests: ['University test'], feePerYearPkr: '50,000 – 300,000', difficulty: 6,
    coreSubjects: ['Classical Mechanics', 'Electromagnetism', 'Quantum Mechanics', 'Thermal Physics', 'Electronics'], topUniversities: ['Quaid-i-Azam University', 'Government College University', 'University of the Punjab', 'PIEAS', 'LUMS'],
    jobs: ['Physics Lecturer / Teacher', 'Research Officer (PAEC, SUPARCO)', 'Lab Scientist', 'Data Analyst'], demandLevel: 'Medium', salaryPkr: 'PKR 50,000 → 110,000 → 220,000 / month',
    hiringSectors: ['Universities & colleges', 'PAEC / SUPARCO', 'Medical physics departments', 'Tech & data companies'],
    fit: { riasec: 'IRA', streams: ['pre-eng', 'ics'], meritPct: 60, keywords: ['physicist', 'physics', 'scientist', 'research'] } },
  { id: 'bs-chemistry', name: 'BS Chemistry', nameUr: 'بی ایس کیمسٹری', field: 'Natural Sciences & Mathematics', careerId: null,
    eligibility: 'FSc Pre-Medical / Pre-Engineering', entryTests: ['University test'], feePerYearPkr: '50,000 – 300,000', difficulty: 5,
    coreSubjects: ['Organic Chemistry', 'Inorganic Chemistry', 'Physical Chemistry', 'Analytical Chemistry', 'Biochemistry'], topUniversities: ['Quaid-i-Azam University', 'University of Karachi (ICCBS)', 'University of the Punjab', 'Government College University'],
    jobs: ['Chemist / Analyst', 'QC Officer', 'Chemistry Lecturer', 'Research Officer'], demandLevel: 'Medium', salaryPkr: 'PKR 45,000 → 100,000 → 200,000 / month',
    hiringSectors: ['Pharma & chemical companies', 'Testing labs', 'Colleges & universities', 'PCSIR / research bodies'],
    fit: { riasec: 'IRC', streams: ['pre-med', 'pre-eng'], meritPct: 58, keywords: ['chemist', 'chemistry'] } },
  { id: 'bs-maths', name: 'BS Mathematics', nameUr: 'بی ایس ریاضی', field: 'Natural Sciences & Mathematics', careerId: null,
    eligibility: 'FSc Pre-Engineering / ICS (with maths)', entryTests: ['University test'], feePerYearPkr: '50,000 – 300,000', difficulty: 6,
    coreSubjects: ['Calculus', 'Linear Algebra', 'Real Analysis', 'Differential Equations', 'Numerical Methods'], topUniversities: ['Quaid-i-Azam University', 'LUMS', 'Government College University', 'University of the Punjab'],
    jobs: ['Mathematics Lecturer / Teacher', 'Data Analyst', 'Actuarial Analyst', 'Quantitative Analyst'], demandLevel: 'Medium', salaryPkr: 'PKR 50,000 → 110,000 → 230,000 / month',
    hiringSectors: ['Schools, colleges & universities', 'Banks & insurance', 'Data & tech companies'],
    fit: { riasec: 'ICR', streams: ['pre-eng', 'ics'], meritPct: 58, keywords: ['mathematician', 'maths', 'math'] } },
  { id: 'bs-geology', name: 'BS Geology / Earth Sciences', nameUr: 'بی ایس جیالوجی', field: 'Natural Sciences & Mathematics', careerId: null,
    eligibility: 'FSc Pre-Engineering / Pre-Medical', entryTests: ['University test'], feePerYearPkr: '50,000 – 250,000', difficulty: 5,
    coreSubjects: ['Physical Geology', 'Mineralogy', 'Petroleum Geology', 'Structural Geology', 'Geophysics'], topUniversities: ['University of the Punjab', 'Quaid-i-Azam University', 'University of Peshawar', 'Bahria University'],
    jobs: ['Geologist', 'Petroleum / Exploration Geologist', 'Hydrogeologist', 'GIS Specialist'], demandLevel: 'Medium', salaryPkr: 'PKR 55,000 → 120,000 → 250,000 / month',
    hiringSectors: ['Oil & gas exploration', 'Geological Survey of Pakistan', 'Mining companies', 'Dams & construction'],
    fit: { riasec: 'IRC', streams: ['pre-eng', 'pre-med'], meritPct: 55, keywords: ['geologist', 'geology', 'earth'] } },
  { id: 'bs-env-sci', name: 'BS Environmental Sciences', nameUr: 'بی ایس انوائرنمنٹل سائنسز', field: 'Natural Sciences & Mathematics', careerId: null,
    eligibility: 'FSc Pre-Medical / Pre-Engineering', entryTests: ['University test'], feePerYearPkr: '60,000 – 300,000', difficulty: 4,
    coreSubjects: ['Ecology', 'Environmental Chemistry', 'Climate Change', 'GIS', 'Environmental Law'], topUniversities: ['Quaid-i-Azam University', 'COMSATS Abbottabad', 'GCU Lahore', 'Fatima Jinnah Women University'],
    jobs: ['Environmental Officer', 'Climate / Sustainability Analyst', 'EIA Assistant', 'Wildlife / Forest Officer'], demandLevel: 'Medium', salaryPkr: 'PKR 50,000 → 100,000 → 200,000 / month',
    hiringSectors: ['EPA & climate ministries', 'Conservation NGOs', 'Corporate sustainability teams'],
    fit: { riasec: 'ISR', streams: ['pre-med', 'pre-eng'], meritPct: 52, keywords: ['environmental', 'climate', 'sustainability'] } },
  // Business
  { id: 'bs-economics', name: 'BS Economics', nameUr: 'بی ایس اکنامکس', field: 'Business, Accounting & Finance', careerId: null,
    eligibility: 'Any Intermediate (maths preferred) — ICOM / FSc / ICS / FA', entryTests: ['University test', 'NTS-NAT'], feePerYearPkr: '80,000 – 900,000', difficulty: 6,
    coreSubjects: ['Microeconomics', 'Macroeconomics', 'Econometrics', 'Development Economics', 'Statistics'], topUniversities: ['PIDE', 'LUMS', 'Quaid-i-Azam University', 'IBA Karachi', 'GCU Lahore'],
    jobs: ['Economist / Research Analyst', 'Policy Analyst', 'Banking Officer', 'CSS Officer (via exam)', 'Market Analyst'], demandLevel: 'Medium', salaryPkr: 'PKR 60,000 → 130,000 → 280,000 / month',
    hiringSectors: ['State Bank & commercial banks', 'Think-tanks & donors', 'Government planning bodies', 'Consulting firms'],
    fit: { riasec: 'ICE', streams: ['any'], meritPct: 58, keywords: ['economist', 'economics', 'policy'] } },
  { id: 'bs-commerce', name: 'BS Commerce (B.Com Hons)', nameUr: 'بی ایس کامرس', field: 'Business, Accounting & Finance', careerId: 'car-5',
    eligibility: 'ICOM / any Intermediate (45%+)', entryTests: ['University test'], feePerYearPkr: '50,000 – 400,000', difficulty: 4,
    coreSubjects: ['Financial Accounting', 'Business Law', 'Banking', 'Taxation', 'Auditing'], topUniversities: ['Hailey College of Commerce (PU)', 'University of Karachi', 'GCU Lahore', 'BZU Multan'],
    fit: { riasec: 'CES', streams: ['any'], meritPct: 50, keywords: ['commerce', 'bcom'] } },
  { id: 'bs-islamic-banking', name: 'BS Islamic Banking & Finance', nameUr: 'اسلامی بینکاری', field: 'Business, Accounting & Finance', careerId: 'car-5',
    eligibility: 'Any Intermediate (45%+)', entryTests: ['University test'], feePerYearPkr: '80,000 – 400,000', difficulty: 4,
    coreSubjects: ['Islamic Finance Principles', 'Islamic Banking Products', 'Financial Accounting', 'Shariah Compliance', 'Takaful'], topUniversities: ['IIU Islamabad', 'University of Management & Technology', 'Iqra University'],
    fit: { riasec: 'CES', streams: ['any'], meritPct: 50, keywords: ['islamic banking', 'shariah'] } },
  { id: 'bs-actuarial', name: 'BS Actuarial Science', nameUr: 'ایکچوریل سائنس', field: 'Business, Accounting & Finance', careerId: null,
    eligibility: 'FSc Pre-Engineering / ICS / A-Levels with maths (60%+)', entryTests: ['University test'], feePerYearPkr: '150,000 – 500,000', difficulty: 7,
    coreSubjects: ['Probability', 'Financial Mathematics', 'Life Contingencies', 'Risk Models', 'Statistics'], topUniversities: ['IBA Karachi', 'University of Karachi', 'University of the Punjab'],
    jobs: ['Actuarial Analyst', 'Risk Analyst', 'Insurance Pricing Analyst', 'Pension Consultant'], demandLevel: 'High', salaryPkr: 'PKR 80,000 → 180,000 → 400,000 / month',
    hiringSectors: ['Insurance & takaful companies', 'Banks', 'Actuarial consultancies', 'SECP'],
    fit: { riasec: 'CIE', streams: ['pre-eng', 'ics'], meritPct: 65, keywords: ['actuary', 'actuarial', 'insurance', 'risk'] } },
  { id: 'bs-tourism', name: 'BS Tourism & Hospitality Management', nameUr: 'ٹورازم اینڈ ہاسپیٹیلٹی', field: 'Business, Accounting & Finance', careerId: null,
    eligibility: 'Any Intermediate (45%+)', entryTests: ['University test'], feePerYearPkr: '80,000 – 400,000', difficulty: 3,
    coreSubjects: ['Tourism Management', 'Hotel Operations', 'Event Management', 'Travel & Tour Operations', 'Marketing'], topUniversities: ['University of the Punjab', 'Lahore College for Women University', 'Hazara University', 'PITHM'],
    jobs: ['Hotel Manager', 'Tour Operator', 'Event Manager', 'Travel Consultant'], demandLevel: 'Medium', salaryPkr: 'PKR 45,000 → 100,000 → 220,000 / month',
    hiringSectors: ['Hotels & resorts', 'Travel agencies', 'Airlines', 'Event companies'],
    fit: { riasec: 'ESA', streams: ['any'], meritPct: 45, keywords: ['tourism', 'hotel', 'hospitality', 'travel', 'event'] } },
  { id: 'bs-aviation', name: 'BS Aviation Management', nameUr: 'ایوی ایشن مینجمنٹ', field: 'Business, Accounting & Finance', careerId: null,
    eligibility: 'Any Intermediate (50%+)', entryTests: ['University test'], feePerYearPkr: '200,000 – 600,000', difficulty: 4,
    coreSubjects: ['Airline Operations', 'Airport Management', 'Aviation Law', 'Air Cargo & Logistics', 'Aviation Safety'], topUniversities: ['Air University', 'Superior University', 'Institute of Space Technology'],
    jobs: ['Airline Operations Officer', 'Airport Manager', 'Cargo & Logistics Officer', 'Cabin Crew / Ground Staff'], demandLevel: 'Medium', salaryPkr: 'PKR 50,000 → 120,000 → 250,000 / month',
    hiringSectors: ['Airlines', 'Civil Aviation Authority', 'Airport services', 'Gulf airlines'],
    fit: { riasec: 'ECS', streams: ['any'], meritPct: 50, keywords: ['aviation', 'airline', 'airport', 'pilot', 'cabin crew'] } },
  // Design & media
  { id: 'bs-fine-arts', name: 'BS Fine Arts', nameUr: 'بی ایس فائن آرٹس', field: 'Design & Digital Media', careerId: 'car-7',
    eligibility: 'Any Intermediate', entryTests: ['Aptitude & drawing test'], feePerYearPkr: '80,000 – 500,000', difficulty: 5,
    coreSubjects: ['Drawing', 'Painting', 'Sculpture', 'Printmaking', 'Art History'], topUniversities: ['National College of Arts', 'University of the Punjab', 'Beaconhouse National University', 'Indus Valley School'],
    fit: { riasec: 'AIS', streams: ['any'], meritPct: 50, keywords: ['artist', 'painter', 'fine arts', 'art'] } },
  { id: 'bs-textile-design', name: 'BS Textile & Fashion Design', nameUr: 'ٹیکسٹائل اینڈ فیشن ڈیزائن', field: 'Design & Digital Media', careerId: null,
    eligibility: 'Any Intermediate', entryTests: ['Aptitude & drawing test'], feePerYearPkr: '100,000 – 600,000', difficulty: 5,
    coreSubjects: ['Textile Design', 'Pattern Making', 'Fashion Illustration', 'Print & Surface Design', 'Fashion Marketing'], topUniversities: ['Pakistan Institute of Fashion & Design', 'National College of Arts', 'NTU Faisalabad', 'Indus Valley School'],
    jobs: ['Fashion Designer', 'Textile Designer', 'Fashion Merchandiser', 'Stylist'], demandLevel: 'Medium', salaryPkr: 'PKR 45,000 → 110,000 → 250,000 / month',
    hiringSectors: ['Fashion brands', 'Textile exporters', 'Design studios', 'Own label / online store'],
    fit: { riasec: 'AER', streams: ['any'], meritPct: 50, keywords: ['fashion', 'textile design', 'stylist'] } },
  // Social sciences & humanities
  { id: 'bs-english', name: 'BS English (Language & Literature)', nameUr: 'بی ایس انگلش', field: 'Social Sciences & Humanities', careerId: null,
    eligibility: 'Any Intermediate (45%+)', entryTests: ['University test'], feePerYearPkr: '50,000 – 400,000', difficulty: 4,
    coreSubjects: ['English Literature', 'Linguistics', 'Creative Writing', 'Literary Criticism', 'TESOL'], topUniversities: ['GCU Lahore', 'Kinnaird College', 'NUML', 'University of the Punjab', 'FCCU'],
    jobs: ['English Lecturer / Teacher', 'Content Writer / Editor', 'CSS Officer (via exam)', 'Corporate Communications Officer'], demandLevel: 'Medium', salaryPkr: 'PKR 45,000 → 100,000 → 200,000 / month',
    hiringSectors: ['Schools & universities', 'Publishing & media', 'Corporate communications', 'Civil services'],
    fit: { riasec: 'ASI', streams: ['any'], meritPct: 52, keywords: ['english', 'writer', 'lecturer', 'editor'] } },
  { id: 'bs-ir', name: 'BS International Relations', nameUr: 'بین الاقوامی تعلقات', field: 'Social Sciences & Humanities', careerId: null,
    eligibility: 'Any Intermediate (45%+)', entryTests: ['University test'], feePerYearPkr: '60,000 – 500,000', difficulty: 5,
    coreSubjects: ['International Politics', 'Foreign Policy of Pakistan', 'International Law', 'Diplomacy', 'Strategic Studies'], topUniversities: ['Quaid-i-Azam University', 'NUST (S3H)', 'NDU', 'University of the Punjab', 'IIU Islamabad'],
    jobs: ['Foreign Service Officer (via CSS)', 'Policy / Research Analyst', 'Journalist', 'NGO Programme Officer'], demandLevel: 'Medium', salaryPkr: 'PKR 50,000 → 110,000 → 250,000 / month',
    hiringSectors: ['Civil services', 'Think-tanks', 'International organisations', 'Media'],
    fit: { riasec: 'ESI', streams: ['any'], meritPct: 55, keywords: ['diplomat', 'foreign service', 'international relations', 'css'] } },
  { id: 'bs-polsci', name: 'BS Political Science', nameUr: 'بی ایس پولیٹیکل سائنس', field: 'Social Sciences & Humanities', careerId: null,
    eligibility: 'Any Intermediate (45%+)', entryTests: ['University test'], feePerYearPkr: '50,000 – 400,000', difficulty: 4,
    coreSubjects: ['Political Theory', 'Comparative Politics', 'Public Policy', 'Constitution of Pakistan', 'Research Methods'], topUniversities: ['University of the Punjab', 'GCU Lahore', 'Quaid-i-Azam University', 'University of Peshawar'],
    jobs: ['CSS / PMS Officer (via exam)', 'Policy Analyst', 'Political Researcher', 'Lecturer'], demandLevel: 'Medium', salaryPkr: 'PKR 45,000 → 100,000 → 220,000 / month',
    hiringSectors: ['Civil services', 'Think-tanks', 'NGOs', 'Media & academia'],
    fit: { riasec: 'ESI', streams: ['any'], meritPct: 50, keywords: ['politics', 'political', 'pms', 'civil servant'] } },
  { id: 'bs-education', name: 'BS Education (B.Ed Hons)', nameUr: 'بی ایس ایجوکیشن', field: 'Social Sciences & Humanities', careerId: null,
    eligibility: 'Any Intermediate (45%+)', entryTests: ['University test'], feePerYearPkr: '40,000 – 300,000', difficulty: 3,
    coreSubjects: ['Educational Psychology', 'Teaching Methods', 'Curriculum Development', 'Classroom Assessment', 'Teaching Practice'], topUniversities: ['University of Education Lahore', 'IER (University of the Punjab)', 'AIOU', 'Aga Khan University (IED)'],
    jobs: ['School Teacher (SST / EST)', 'Education Officer', 'Curriculum Developer', 'Ed-tech Content Designer'], demandLevel: 'High', salaryPkr: 'PKR 40,000 → 80,000 → 160,000 / month',
    hiringSectors: ['Public & private schools', 'Education departments', 'Ed-tech companies', 'NGOs'],
    fit: { riasec: 'SAE', streams: ['any'], meritPct: 45, keywords: ['teacher', 'teaching', 'education', 'educator'] } },
  { id: 'bs-islamic-studies', name: 'BS Islamic Studies', nameUr: 'بی ایس اسلامیات', field: 'Social Sciences & Humanities', careerId: null,
    eligibility: 'Any Intermediate (45%+)', entryTests: ['University test'], feePerYearPkr: '30,000 – 250,000', difficulty: 3,
    coreSubjects: ['Quran & Tafseer', 'Hadith Studies', 'Islamic Jurisprudence (Fiqh)', 'Islamic History', 'Arabic'], topUniversities: ['IIU Islamabad', 'University of the Punjab', 'University of Karachi', 'BZU Multan'],
    jobs: ['Islamiat Lecturer / Teacher', 'Religious Affairs Officer', 'Shariah Advisor (with banking courses)', 'Researcher'], demandLevel: 'Medium', salaryPkr: 'PKR 40,000 → 80,000 → 160,000 / month',
    hiringSectors: ['Schools & colleges', 'Islamic banks', 'Religious affairs departments', 'Research institutes'],
    fit: { riasec: 'SAI', streams: ['any'], meritPct: 45, keywords: ['islamic', 'islamiat', 'shariah', 'scholar'] } },
];

const DEGREE_DEFAULTS = { duration: '4 years (8 semesters)', creditHours: '124–136', accreditation: 'HEC' };

/** Field-level job information for each degree: from the linked career when there is one. */
export function degreeOutcomes(degree: Degree, careers: Career[]): DegreeOutcomes {
  const career = degree.careerId ? careers.find((c) => c.id === degree.careerId) : null;
  const bands = career?.salaryBands;
  const fmt = (n: number) => `PKR ${Number(n).toLocaleString('en-PK')}`;
  return {
    field: degree.field,
    jobs: degree.jobs || career?.jobTitles || [],
    demandLevel: degree.demandLevel || career?.demandLevel || 'Medium',
    salary: bands?.entryPkrMonth
      ? `${fmt(bands.entryPkrMonth)} → ${fmt(bands.midPkrMonth)} → ${fmt(bands.seniorPkrMonth)} / month`
      : (degree.salaryPkr || career?.avgSalaryPkr || 'Varies'),
    hiringSectors: degree.hiringSectors || career?.hiringSectors || [],
    postgraduate: career?.postgraduatePaths || [],
    growth: (career as { growthDemand?: string } | null)?.growthDemand || null,
  };
}

/** The degree that best matches the student's stream / programme text, or null. */
export function matchDegree(text: unknown): string | null {
  const t = String(text || '').toLowerCase();
  if (!t) return null;
  const rules: [string, RegExp][] = [
    ['bs-cs', /computer science|\bbscs\b|\bcs\b/], ['bs-se', /software/], ['bs-ai', /artificial|\bai\b/],
    ['bs-ds', /data science/], ['bs-cyber', /cyber/], ['be-ee', /electrical/], ['be-ce', /computer eng/],
    ['be-me', /mechanical/], ['be-civil', /civil/], ['mbbs', /mbbs|medicine/], ['bds', /\bbds\b|dent/],
    ['pharmd', /pharm/], ['bs-biotech', /biotech/], ['bba', /\bbba\b|business/], ['bs-af', /account|finance|\bbcom\b|commerce/],
    ['bs-design', /design|fine art|\bbfa\b/], ['bs-masscom', /mass com|media|journal/], ['llb', /\bllb\b|\blaw\b/],
    ['bs-psych', /psych/], ['dae', /\bdae\b|diploma/],
  ];
  const hit = rules.find(([, re]) => re.test(t));
  if (hit) return hit[0];
  const strip = (n: string) => n.toLowerCase().replace(/\(.*?\)/g, '').split(/[^a-z]+/).filter((w) => w.length > 2 && !['bs', 'be', 'bsc', 'hons'].includes(w));
  const found = DEGREES.find((d) => { const w = strip(d.name); return w.length > 0 && w.every((x) => t.includes(x)); });
  return found ? found.id : null;
}

/** Fields in the order the page lists them. */
const FIELD_ORDER = [
  'Computing & IT', 'Data & Cyber Security', 'Electrical & Computer Engineering', 'Mechanical & Industrial Engineering',
  'Civil, Architecture & Planning', 'Chemical, Materials & Energy Engineering', 'Medicine & Health', 'Nursing & Allied Health',
  'Pharmacy & Life Sciences', 'Agriculture, Food & Veterinary', 'Natural Sciences & Mathematics', 'Business, Accounting & Finance',
  'Law', 'Social Sciences & Humanities', 'Media & Communication', 'Design & Digital Media', 'Technical & Vocational',
];
const fieldRank = (f: string) => { const i = FIELD_ORDER.indexOf(f); return i < 0 ? 99 : i; };
export const DEGREES = [...DEGREES_BASE, ...EXTRA_DEGREES.map(({ fit, ...d }) => ({ ...DEGREE_DEFAULTS, ...d }))]
  .sort((a, b) => fieldRank(a.field) - fieldRank(b.field) || a.name.localeCompare(b.name));
export const DEGREE_FIELDS = [...new Set(DEGREES.map((d) => d.field))];

// ─── Matching a student to degrees ────────────────────────────────────────────
// riasec: the degree's Holland code (strongest first). streams: intermediate groups that can apply
// ('any' = any intermediate). meritPct: a typical closing aggregate (approximate, sample).
// keywords: extra words a target career might use for this degree.
export const DEGREE_FIT: Record<string, { riasec: string; streams: string[]; meritPct: number; keywords: string[] }> = {
  'bs-cs':      { riasec: 'IRC', streams: ['pre-eng', 'ics', 'pre-med'], meritPct: 70, keywords: ['developer', 'programmer', 'software', 'computer', 'it', 'web', 'app'] },
  'bs-se':      { riasec: 'IRC', streams: ['pre-eng', 'ics'], meritPct: 68, keywords: ['developer', 'programmer', 'software', 'web', 'app', 'qa'] },
  'bs-ai':      { riasec: 'IRC', streams: ['pre-eng', 'ics'], meritPct: 72, keywords: ['ai', 'machine learning', 'ml', 'robotics', 'artificial'] },
  'bs-ds':      { riasec: 'ICR', streams: ['pre-eng', 'ics', 'pre-med'], meritPct: 68, keywords: ['data', 'analyst', 'scientist', 'statistics'] },
  'bs-cyber':   { riasec: 'IRC', streams: ['pre-eng', 'ics'], meritPct: 65, keywords: ['cyber', 'security', 'hacker', 'hacking', 'network'] },
  'be-ee':      { riasec: 'RIC', streams: ['pre-eng'], meritPct: 75, keywords: ['electrical', 'electronics', 'power', 'telecom'] },
  'be-ce':      { riasec: 'RIC', streams: ['pre-eng'], meritPct: 75, keywords: ['computer engineer', 'embedded', 'hardware', 'iot'] },
  'be-me':      { riasec: 'RIC', streams: ['pre-eng'], meritPct: 72, keywords: ['mechanical', 'automotive', 'machine'] },
  'be-civil':   { riasec: 'RCI', streams: ['pre-eng'], meritPct: 70, keywords: ['civil', 'construction', 'structural', 'building'] },
  'mbbs':       { riasec: 'ISR', streams: ['pre-med'], meritPct: 88, keywords: ['doctor', 'physician', 'surgeon', 'medical', 'medicine', 'mbbs'] },
  'bds':        { riasec: 'IRS', streams: ['pre-med'], meritPct: 85, keywords: ['dentist', 'dental', 'orthodontist'] },
  'pharmd':     { riasec: 'ICS', streams: ['pre-med'], meritPct: 75, keywords: ['pharmacist', 'pharmacy', 'drug'] },
  'bs-biotech': { riasec: 'IRC', streams: ['pre-med'], meritPct: 60, keywords: ['biotech', 'researcher', 'genetics', 'scientist', 'lab'] },
  'bba':        { riasec: 'ECS', streams: ['any'], meritPct: 55, keywords: ['business', 'manager', 'marketing', 'entrepreneur', 'banker', 'hr'] },
  'bs-af':      { riasec: 'CEI', streams: ['any'], meritPct: 55, keywords: ['accountant', 'ca', 'acca', 'finance', 'auditor', 'banker', 'tax'] },
  'bs-design':  { riasec: 'AER', streams: ['any'], meritPct: 50, keywords: ['designer', 'design', 'artist', 'ui', 'ux', 'animator', 'graphic'] },
  'bs-masscom': { riasec: 'ASE', streams: ['any'], meritPct: 50, keywords: ['journalist', 'media', 'anchor', 'reporter', 'writer', 'pr'] },
  'llb':        { riasec: 'ESI', streams: ['any'], meritPct: 50, keywords: ['lawyer', 'advocate', 'judge', 'law', 'legal', 'barrister'] },
  'bs-psych':   { riasec: 'SIA', streams: ['any'], meritPct: 55, keywords: ['psychologist', 'counsellor', 'counselor', 'therapist', 'psychology'] },
  'dae':        { riasec: 'RC',  streams: ['any'], meritPct: 45, keywords: ['technician', 'electrician', 'solar', 'hvac', 'plc', 'diploma'] },
};
for (const d of EXTRA_DEGREES) DEGREE_FIT[d.id] = d.fit;

const RIASEC_NAMES: Record<string, string> = { R: 'Realistic', I: 'Investigative', A: 'Artistic', S: 'Social', E: 'Enterprising', C: 'Conventional' };

/** Intermediate group from a stream label: pre-med, pre-eng, ics, commerce, arts, or null when unknown. */
export function streamGroup(text: unknown): string | null {
  const t = String(text || '').toLowerCase();
  if (/med|biology/.test(t)) return 'pre-med';
  if (/eng/.test(t)) return 'pre-eng';
  if (/ics|computer/.test(t)) return 'ics';
  if (/icom|commerce|i\.com/.test(t)) return 'commerce';
  if (/\bfa\b|arts|humanities/.test(t)) return 'arts';
  return null;
}

/** RIASEC letters from the saved quiz result ("IRC - Investigative, ..."), strongest first. */
export function riasecLetters(text: unknown): string[] {
  const code = String(text || '').toUpperCase().split(/[^A-Z]/).find((w) => /^[RIASEC]{1,6}$/.test(w)) || '';
  return [...new Set(code.split(''))].slice(0, 3);
}

const words = (s: unknown) => String(s || '').toLowerCase().split(/[^a-z0-9/+]+/).filter((w) => w.length > 1);
const STOP = new Set(['in', 'of', 'and', 'the', 'a', 'to', 'at', 'my', 'be', 'become', 'want', 'career', 'job']);

/** Degrees that lead to the student's target career (best matches first; empty when no clear match). */
export function degreesForTarget(target: unknown, careers: Career[]): Degree[] {
  const want = words(target).filter((w) => !STOP.has(w));
  if (!want.length) return [];
  const phrase = String(target).toLowerCase().trim();
  const scored = DEGREES.map((d) => {
    const career = d.careerId ? careers.find((c) => c.id === d.careerId) : null;
    const fit = DEGREE_FIT[d.id] || { keywords: [] };
    const jobs = (d.jobs || career?.jobTitles || []).map((j) => j.toLowerCase());
    const hay = new Set(words(`${d.name} ${d.field} ${jobs.join(' ')} ${career?.title || ''}`));
    let score = 0;
    for (const w of want) {
      if (fit.keywords.includes(w)) score += 5;
      else if (hay.has(w)) score += 1;
    }
    if (fit.keywords.some((k) => k.includes(' ') && phrase.includes(k))) score += 3;
    if (jobs.some((j) => j === phrase || phrase.includes(j))) score += 4;
    else if (phrase.length > 4 && jobs.some((j) => j.includes(phrase))) score += 1;
    return { d, score };
  }).filter((x) => x.score >= 2).sort((a, b) => b.score - a.score);
  if (!scored.length) return [];
  const best = scored[0].score;
  return scored.filter((x) => x.score >= Math.max(2, best - 1)).slice(0, 4).map((x) => x.d);
}

export type DegreeMatch = { degree: Degree; score: number; eligible: boolean; ownStream: boolean; reasons: string[] };
export type MatchProfile = { topRiasecCluster?: string | null; preferredStream?: string | null; education?: { stream?: string | null } | null; marks?: { matricPct?: number; fscPct?: number } | null };
/** Fields close to each other, so a target in one can suggest degrees in the others. */
const FIELD_NEIGHBOURS: Record<string, string[]> = {
  'Computing & IT': ['Data & Cyber Security', 'Electrical & Computer Engineering'],
  'Data & Cyber Security': ['Computing & IT', 'Natural Sciences & Mathematics'],
  'Electrical & Computer Engineering': ['Computing & IT', 'Mechanical & Industrial Engineering'],
  'Mechanical & Industrial Engineering': ['Electrical & Computer Engineering', 'Chemical, Materials & Energy Engineering', 'Civil, Architecture & Planning'],
  'Civil, Architecture & Planning': ['Mechanical & Industrial Engineering', 'Design & Digital Media'],
  'Chemical, Materials & Energy Engineering': ['Mechanical & Industrial Engineering', 'Natural Sciences & Mathematics'],
  'Medicine & Health': ['Nursing & Allied Health', 'Pharmacy & Life Sciences'],
  'Nursing & Allied Health': ['Medicine & Health', 'Pharmacy & Life Sciences'],
  'Pharmacy & Life Sciences': ['Medicine & Health', 'Nursing & Allied Health', 'Agriculture, Food & Veterinary'],
  'Agriculture, Food & Veterinary': ['Pharmacy & Life Sciences', 'Natural Sciences & Mathematics'],
  'Natural Sciences & Mathematics': ['Data & Cyber Security', 'Pharmacy & Life Sciences'],
  'Business, Accounting & Finance': ['Social Sciences & Humanities', 'Law'],
  'Law': ['Social Sciences & Humanities', 'Business, Accounting & Finance'],
  'Social Sciences & Humanities': ['Law', 'Media & Communication'],
  'Media & Communication': ['Design & Digital Media', 'Social Sciences & Humanities'],
  'Design & Digital Media': ['Media & Communication', 'Civil, Architecture & Planning'],
  'Technical & Vocational': ['Electrical & Computer Engineering', 'Mechanical & Industrial Engineering'],
};

/**
 * Other degrees that suit the student — the "side support" next to their target.
 * Points: interest (RIASEC) 40, marks against a typical merit 25, stream 15 and, when a target is
 * set, closeness to the target's degrees 20 (same field, same stream route, same main interest).
 * The total is shown as a % fit. Degrees the student's stream cannot apply for are left out.
 */
export function recommendDegrees(profile: MatchProfile | null | undefined, { exclude = [] as string[], limit = 4, related = [] as Degree[] } = {}): DegreeMatch[] {
  const letters = riasecLetters(profile?.topRiasecCluster);
  const group = streamGroup(profile?.preferredStream || profile?.education?.stream);
  const m = profile?.marks || {};
  const mark = Number(m.fscPct) || Number(m.matricPct) || 0;
  const markLabel = Number(m.fscPct) ? 'Inter' : 'Matric';
  const targetFields = new Set(related.map((d) => d.field));
  const targetStreams = new Set(related.flatMap((d) => DEGREE_FIT[d.id].streams).filter((s) => s !== 'any'));
  const targetLead = new Set(related.map((d) => DEGREE_FIT[d.id].riasec[0]));
  const nearFields = new Set(related.flatMap((d) => FIELD_NEIGHBOURS[d.field] || []));
  const max = related.length ? 100 : 80;
  return DEGREES.filter((d) => !exclude.includes(d.id)).map((d) => {
    const fit = DEGREE_FIT[d.id];
    const reasons: string[] = [];
    // Interest: the student's strongest letters count most (3, 2, 1); the degree's own main letter adds a little.
    let interest = 0;
    letters.forEach((l, i) => { if (fit.riasec.includes(l)) interest += 3 - i; });
    if (letters[0] && fit.riasec[0] === letters[0]) interest += 1;
    const interestPts = letters.length ? Math.round((interest / 7) * 40) : 20;
    const shared = letters.filter((l) => fit.riasec.includes(l));
    if (shared.length) reasons.push(`Interest: ${shared.map((l) => RIASEC_NAMES[l]).join(', ')}`);
    // Marks against a typical closing merit.
    let marksPts = 12;
    if (mark > 0) {
      const gap = mark - fit.meritPct;
      marksPts = gap >= 10 ? 25 : gap >= 0 ? 20 : gap >= -10 ? 10 : 0;
      reasons.push(gap >= 0 ? `${markLabel} ${mark}% meets the usual ~${fit.meritPct}% merit` : `${markLabel} ${mark}% is below the usual ~${fit.meritPct}% merit`);
    }
    // Stream: a degree built for the student's stream beats one open to everyone.
    const ownStream = Boolean(group) && fit.streams.includes(group as string);
    const eligible = !group || ownStream || fit.streams.includes('any');
    const streamPts = !group ? 8 : ownStream ? 15 : eligible ? 10 : 0;
    if (ownStream) reasons.push('Made for your stream');
    else if (group && eligible) reasons.push('Your stream can apply');
    // Closeness to the target.
    let relatedPts = 0;
    if (related.length) {
      if (targetFields.has(d.field)) { relatedPts = 20; reasons.unshift('Same field as your target'); }
      else if (nearFields.has(d.field)) { relatedPts = 15; reasons.unshift('Close to your target field'); }
      else if (fit.streams.some((s) => targetStreams.has(s))) relatedPts = 6;
      else if (targetLead.has(fit.riasec[0])) relatedPts = 4;
    }
    const score = Math.min(100, Math.round(((interestPts + marksPts + streamPts + relatedPts) / max) * 100));
    return { degree: d, score, eligible, ownStream, reasons };
  }).filter((x) => x.eligible)
    .sort((a, b) => b.score - a.score || Number(b.ownStream) - Number(a.ownStream) || a.degree.name.localeCompare(b.degree.name))
    .slice(0, limit);
}
