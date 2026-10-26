/**
 * SAMPLE DATA (demo content for the FYP, based on the scope document).
 * Figures such as cut-offs, fees, stipends and dates are approximate —
 * verify on the official websites before relying on them.
 */
import { withEmployability } from './careerEmployability.js';

const CAREERS_BASE = [
  {
    "id": "car-1",
    "title": "Software & AI Engineering",
    "titleUr": "سافٹ ویئر اور اے آئی انجینئرنگ",
    "description": "Design and build cloud software, artificial intelligence models, mobile apps, and enterprise web solutions. Offers massive global freelancing and remote job potential.",
    "category": "Technology",
    "streamRequired": "ICS / Pre-Engineering / A-Levels / DAE",
    "entryTests": [
      "ECAT",
      "NTS-NAT",
      "FAST Test",
      "NUST NET"
    ],
    "topUniversities": [
      "FAST-NUCES",
      "NUST",
      "COMSATS",
      "LUMS",
      "Air University",
      "PU CIT"
    ],
    "avgSalaryPkr": "PKR 120,000 - 450,000 / month",
    "demandLevel": "Very High",
    "riasecMatch": [
      "I",
      "R",
      "C"
    ],
    "jobTitles": [
      "Full Stack Developer",
      "AI Engineer",
      "Cybersecurity Specialist",
      "Mobile App Developer",
      "Cloud Architect"
    ],
    "aiMatchPct": 94,
    "avgSalaryPkrMonth": 120000,
    "avgSalaryPkrSenior": 350000,
    "growthDemand": "Very High Demand (2026–2030)",
    "riasecCode": "I-R-C (Investigative, Realistic, Conventional)",
    "requiredSkills": [
      "Python Programming",
      "Data Structures & Algorithms",
      "React.js / Node.js",
      "SQL & NoSQL Databases",
      "Version Control (Git)",
      "Machine Learning Basics",
      "Cloud Platforms (AWS / GCP)",
      "Problem Solving & Math"
    ],
    "shortName": "Software & AI",
    "color": "#10b981",
    "bgColor": "bg-emerald-500",
    "avgMidSalaryPkr": 250000,
    "avgLeadSalaryPkr": 750000,
    "remoteWorkPct": 85,
    "fiveYrGrowthPct": 32,
    "automationResistance": 88,
    "globalMobilityScore": 95,
    "entryTestDifficulty": 8,
    "tuitionCostPkr": "600,000 - 1,800,000",
    "avgTimeRoIYrs": 1.5,
    "workLifeBalanceScore": 7.5,
    "skillsRadar": [
      {
        "subject": "Coding & Algorithmic Math",
        "score": 95
      },
      {
        "subject": "Problem Solving",
        "score": 92
      },
      {
        "subject": "Analytical Logic",
        "score": 88
      },
      {
        "subject": "Communication & Teamwork",
        "score": 75
      },
      {
        "subject": "Creative Design",
        "score": 70
      },
      {
        "subject": "Tools & Cloud Mastery",
        "score": 90
      }
    ],
    "technicalSkills": [
      "Python",
      "JavaScript/TypeScript",
      "React/Node.js",
      "Docker & Kubernetes",
      "PyTorch/TensorFlow",
      "SQL & NoSQL"
    ],
    "softSkills": [
      "Agile Collaboration",
      "Remote Communication",
      "Critical Thinking",
      "Self-Driven Learning"
    ],
    "pros": [
      "Extremely high remote work & global freelancing potential in USD",
      "Fast salary progression based on merit rather than age",
      "Massive international job mobility to USA, UK, UAE, and Germany"
    ],
    "cons": [
      "Requires continuous re-skilling due to rapid AI evolution",
      "High screen time and occasional sedentary deadline stress"
    ]
  },
  {
    "id": "car-2",
    "title": "Medicine & Surgery (MBBS / BDS)",
    "titleUr": "طب اور سرجری (ایم بی بی ایس)",
    "description": "Diagnose and treat illnesses as a qualified doctor, surgeon, or dentist in public hospitals, private clinics, and international healthcare setups.",
    "category": "Healthcare",
    "streamRequired": "FSc Pre-Medical / A-Levels Biology",
    "entryTests": [
      "MDCAT",
      "NUMS"
    ],
    "topUniversities": [
      "KEMU",
      "Aga Khan Uni",
      "AIMC",
      "Dow University",
      "RMU",
      "KMU"
    ],
    "avgSalaryPkr": "PKR 100,000 - 350,000 / month",
    "demandLevel": "High",
    "riasecMatch": [
      "I",
      "S",
      "R"
    ],
    "jobTitles": [
      "General Physician",
      "Surgeon",
      "Pediatrician",
      "Medical Officer",
      "Clinical Researcher"
    ],
    "aiMatchPct": 88,
    "avgSalaryPkrMonth": 100000,
    "avgSalaryPkrSenior": 300000,
    "growthDemand": "High & Stable Demand",
    "riasecCode": "I-S-R (Investigative, Social, Realistic)",
    "requiredSkills": [
      "Biology & Human Physiology",
      "Chemistry (Organic & Inorganic)",
      "MDCAT MCQ Practice",
      "Anatomy & Histology",
      "Clinical Reasoning",
      "Patient Communication",
      "Medical Ethics",
      "Pharmacology Basics"
    ],
    "shortName": "Medicine (MBBS)",
    "color": "#06b6d4",
    "bgColor": "bg-cyan-500",
    "avgMidSalaryPkr": 200000,
    "avgLeadSalaryPkr": 600000,
    "remoteWorkPct": 15,
    "fiveYrGrowthPct": 22,
    "automationResistance": 96,
    "globalMobilityScore": 82,
    "entryTestDifficulty": 10,
    "tuitionCostPkr": "800,000 - 8,000,000",
    "avgTimeRoIYrs": 4.5,
    "workLifeBalanceScore": 5.5,
    "skillsRadar": [
      {
        "subject": "Coding & Algorithmic Math",
        "score": 20
      },
      {
        "subject": "Problem Solving",
        "score": 96
      },
      {
        "subject": "Analytical Logic",
        "score": 90
      },
      {
        "subject": "Communication & Teamwork",
        "score": 92
      },
      {
        "subject": "Creative Design",
        "score": 40
      },
      {
        "subject": "Tools & Cloud Mastery",
        "score": 65
      }
    ],
    "technicalSkills": [
      "Anatomy & Physiology",
      "Clinical Diagnosis",
      "Surgical Pharmacology",
      "Emergency Medicine",
      "Patient EHR Systems"
    ],
    "softSkills": [
      "Empathy & Compassion",
      "Stress Resilience",
      "Patient Communication",
      "Ethical Decision Making"
    ],
    "pros": [
      "Unmatched societal respect and high job security",
      "Near-zero risk of job replacement by AI automation",
      "Lifelong career stability with option for private clinic practice"
    ],
    "cons": [
      "Longer study duration (5 yrs MBBS + 1 yr House Job + Residency)",
      "Demanding hospital night shifts and high physical fatigue"
    ]
  },
  {
    "id": "car-3",
    "title": "Data Science & Cyber Security",
    "titleUr": "ڈیٹا سائنس اور سائبر سیکیورٹی",
    "description": "Protect critical digital infrastructure against cyber threats and analyze massive datasets to drive strategic business decisions.",
    "category": "Technology",
    "streamRequired": "ICS / Pre-Engineering / A-Levels",
    "entryTests": [
      "ECAT",
      "NTS-NAT",
      "NUST NET"
    ],
    "topUniversities": [
      "FAST-NUCES",
      "Air University",
      "COMSATS",
      "NUST",
      "GIKI"
    ],
    "avgSalaryPkr": "PKR 110,000 - 400,000 / month",
    "demandLevel": "Very High",
    "riasecMatch": [
      "I",
      "C",
      "R"
    ],
    "jobTitles": [
      "SOC Analyst",
      "Data Engineer",
      "Penetration Tester",
      "Data Analyst",
      "Information Security Officer"
    ],
    "aiMatchPct": 91,
    "avgSalaryPkrMonth": 110000,
    "avgSalaryPkrSenior": 320000,
    "growthDemand": "Very High Demand — Fastest Growing Field",
    "riasecCode": "I-C-R (Investigative, Conventional, Realistic)",
    "requiredSkills": [
      "Python / R Programming",
      "Statistics & Probability",
      "SQL & Big Data Tools",
      "Machine Learning",
      "Network Security",
      "Penetration Testing",
      "Linux & Bash Scripting",
      "Data Visualization"
    ],
    "shortName": "Data & Cyber",
    "color": "#6366f1",
    "bgColor": "bg-indigo-500",
    "avgMidSalaryPkr": 240000,
    "avgLeadSalaryPkr": 700000,
    "remoteWorkPct": 80,
    "fiveYrGrowthPct": 35,
    "automationResistance": 90,
    "globalMobilityScore": 92,
    "entryTestDifficulty": 8,
    "tuitionCostPkr": "550,000 - 1,600,000",
    "avgTimeRoIYrs": 1.8,
    "workLifeBalanceScore": 7.8,
    "skillsRadar": [
      {
        "subject": "Coding & Algorithmic Math",
        "score": 90
      },
      {
        "subject": "Problem Solving",
        "score": 94
      },
      {
        "subject": "Analytical Logic",
        "score": 96
      },
      {
        "subject": "Communication & Teamwork",
        "score": 72
      },
      {
        "subject": "Creative Design",
        "score": 60
      },
      {
        "subject": "Tools & Cloud Mastery",
        "score": 88
      }
    ],
    "technicalSkills": [
      "Python/R",
      "Penetration Testing",
      "SQL/BigQuery",
      "Network Security",
      "Machine Learning",
      "SOC Operations"
    ],
    "softSkills": [
      "Data Storytelling",
      "Attention to Detail",
      "Risk Assessment",
      "Methodical Thinking"
    ],
    "pros": [
      "Crucial security role in every financial and tech enterprise",
      "Strong remote USD earning avenues via bug bounties and consulting",
      "Rapidly rising demand in banking, telecom, and government"
    ],
    "cons": [
      "High responsibility during cyber incident emergencies",
      "Requires constant security certification renewals (CEH, CISSP)"
    ]
  },
  {
    "id": "car-4",
    "title": "Electrical & Computer Engineering",
    "titleUr": "الیکٹریکل اور کمپیوٹر انجینئرنگ",
    "description": "Engineers specializing in microprocessors, power grids, robotics, telecommunication networks, and embedded hardware systems.",
    "category": "Engineering",
    "streamRequired": "FSc Pre-Engineering / A-Levels / DAE",
    "entryTests": [
      "ECAT",
      "NUST NET",
      "GIKI Test",
      "NTS"
    ],
    "topUniversities": [
      "NUST",
      "UET Lahore",
      "GIKI",
      "NED Karachi",
      "COMSATS",
      "PIEAS"
    ],
    "avgSalaryPkr": "PKR 90,000 - 300,000 / month",
    "demandLevel": "High",
    "riasecMatch": [
      "R",
      "I",
      "C"
    ],
    "jobTitles": [
      "Embedded Systems Engineer",
      "Telecom Specialist",
      "Power Systems Engineer",
      "Robotics Specialist"
    ],
    "aiMatchPct": 85,
    "avgSalaryPkrMonth": 90000,
    "avgSalaryPkrSenior": 250000,
    "growthDemand": "High Demand in Energy & IoT",
    "riasecCode": "R-I-C (Realistic, Investigative, Conventional)",
    "requiredSkills": [
      "Mathematics (Calculus & Linear Algebra)",
      "Circuit Analysis & Electronics",
      "Embedded C / C++",
      "MATLAB & Simulink",
      "PLC & Automation",
      "Physics (Electromagnetism)",
      "PCB Design",
      "Signal Processing"
    ],
    "shortName": "Electrical Eng.",
    "color": "#3b82f6",
    "bgColor": "bg-blue-500",
    "avgMidSalaryPkr": 190000,
    "avgLeadSalaryPkr": 520000,
    "remoteWorkPct": 35,
    "fiveYrGrowthPct": 20,
    "automationResistance": 85,
    "globalMobilityScore": 86,
    "entryTestDifficulty": 8,
    "tuitionCostPkr": "500,000 - 1,500,000",
    "avgTimeRoIYrs": 2.2,
    "workLifeBalanceScore": 7,
    "skillsRadar": [
      {
        "subject": "Coding & Algorithmic Math",
        "score": 85
      },
      {
        "subject": "Problem Solving",
        "score": 90
      },
      {
        "subject": "Analytical Logic",
        "score": 88
      },
      {
        "subject": "Communication & Teamwork",
        "score": 70
      },
      {
        "subject": "Creative Design",
        "score": 55
      },
      {
        "subject": "Tools & Cloud Mastery",
        "score": 80
      }
    ],
    "technicalSkills": [
      "Circuit Design & PCB",
      "Embedded C/C++",
      "MATLAB & Simulink",
      "PLC & Automation",
      "Power Systems"
    ],
    "softSkills": [
      "Hardware Troubleshooting",
      "Safety Compliance",
      "Project Engineering",
      "Technical Documentation"
    ],
    "pros": [
      "Solid core engineering discipline with energy & robotics applications",
      "PEC registered engineer license opens public sector positions",
      "Strong foundation for semiconductor and hardware IoT design"
    ],
    "cons": [
      "Physical lab and field deployment requirements",
      "Industrial initial salaries can be modest compared to software"
    ]
  },
  {
    "id": "car-5",
    "title": "Chartered Accountancy & Finance (CA / ACCA / BBA)",
    "titleUr": "چارٹرڈ اکاؤنٹنسی اور فائنانس",
    "description": "Manage corporate financial auditing, taxation, investment banking, and strategic wealth management for top multinational and national firms.",
    "category": "Business",
    "streamRequired": "ICOM / FSc / A-Levels / FA",
    "entryTests": [
      "ICAP AFC",
      "IBA Test",
      "LUMS LCAT"
    ],
    "topUniversities": [
      "IBA Karachi",
      "LUMS",
      "NUST Business School",
      "ICAP Institute",
      "ACCA Global"
    ],
    "avgSalaryPkr": "PKR 100,000 - 500,000 / month",
    "demandLevel": "High",
    "riasecMatch": [
      "C",
      "E",
      "S"
    ],
    "jobTitles": [
      "Chartered Accountant",
      "Financial Auditor",
      "Investment Banker",
      "Tax Consultant",
      "CFO"
    ],
    "aiMatchPct": 82,
    "avgSalaryPkrMonth": 100000,
    "avgSalaryPkrSenior": 350000,
    "growthDemand": "High & Globally Recognized",
    "riasecCode": "C-E-S (Conventional, Enterprising, Social)",
    "requiredSkills": [
      "Financial Accounting (IFRS)",
      "Mathematics & Statistics",
      "Corporate Taxation",
      "Excel & Financial Modeling",
      "Auditing Standards",
      "Business Communication",
      "SAP / ERP Basics",
      "Analytical Reasoning"
    ],
    "shortName": "CA & Finance",
    "color": "#f59e0b",
    "bgColor": "bg-amber-500",
    "avgMidSalaryPkr": 220000,
    "avgLeadSalaryPkr": 800000,
    "remoteWorkPct": 40,
    "fiveYrGrowthPct": 18,
    "automationResistance": 78,
    "globalMobilityScore": 88,
    "entryTestDifficulty": 9,
    "tuitionCostPkr": "400,000 - 1,200,000",
    "avgTimeRoIYrs": 2,
    "workLifeBalanceScore": 6.2,
    "skillsRadar": [
      {
        "subject": "Coding & Algorithmic Math",
        "score": 50
      },
      {
        "subject": "Problem Solving",
        "score": 88
      },
      {
        "subject": "Analytical Logic",
        "score": 92
      },
      {
        "subject": "Communication & Teamwork",
        "score": 85
      },
      {
        "subject": "Creative Design",
        "score": 30
      },
      {
        "subject": "Tools & Cloud Mastery",
        "score": 75
      }
    ],
    "technicalSkills": [
      "IFRS Standards",
      "Financial Auditing",
      "Corporate Taxation",
      "SAP/Oracle ERP",
      "Financial Modeling"
    ],
    "softSkills": [
      "Negotiation",
      "Professional Integrity",
      "Strategic Thinking",
      "Client Management"
    ],
    "pros": [
      "Direct pathway to executive leadership (CFO, Managing Director)",
      "ACCA and CA qualifications carry strong international recognition (UK, Gulf)",
      "High earning potential in audit firms and multinationals"
    ],
    "cons": [
      "Rigorous exam passing criteria with low first-attempt pass rates",
      "Heavy workload during tax season and quarterly audit periods"
    ]
  },
  {
    "id": "car-6",
    "title": "Pharmacy & Biotechnology (Pharm-D / BS Bio)",
    "titleUr": "فارمیسی اور بائیوٹیکنالوجی",
    "description": "Formulate pharmaceuticals, drive medical research, manage drug manufacturing units, and run clinical healthcare labs.",
    "category": "Healthcare",
    "streamRequired": "FSc Pre-Medical / A-Levels",
    "entryTests": [
      "NTS-NAT",
      "PU Test",
      "QAU Entrance"
    ],
    "topUniversities": [
      "Punjab University",
      "QAU",
      "Dow University",
      "BZU",
      "UVAS"
    ],
    "avgSalaryPkr": "PKR 75,000 - 250,000 / month",
    "demandLevel": "High",
    "riasecMatch": [
      "I",
      "R",
      "C"
    ],
    "jobTitles": [
      "Clinical Pharmacist",
      "Pharmaceutical Specialist",
      "Biotech Researcher",
      "Drug Inspector"
    ],
    "aiMatchPct": 79,
    "avgSalaryPkrMonth": 75000,
    "avgSalaryPkrSenior": 200000,
    "growthDemand": "High in Healthcare & Pharma",
    "riasecCode": "I-R-C (Investigative, Realistic, Conventional)",
    "requiredSkills": [
      "Biology & Biochemistry",
      "Organic Chemistry",
      "Pharmacology",
      "Laboratory Techniques",
      "Drug Formulation",
      "Clinical Research Methods",
      "Regulatory Affairs",
      "Microbiology"
    ]
  },
  {
    "id": "car-7",
    "title": "Graphic Design, UI/UX & Digital Media",
    "titleUr": "گرافک ڈیزائن اور ڈیجیٹل میڈیا",
    "description": "Create visual branding, user interface wireframes for software, digital animations, video editing, and interactive web experiences.",
    "category": "Creative",
    "streamRequired": "Arts / FA / ICS / Matric / Any Stream",
    "entryTests": [
      "NCA Test",
      "IBA Media Test",
      "SDA Portfolio"
    ],
    "topUniversities": [
      "NCA Lahore",
      "BNU",
      "IBA Karachi",
      "Szabist",
      "LCWU"
    ],
    "avgSalaryPkr": "PKR 80,000 - 350,000 / month",
    "demandLevel": "Very High",
    "riasecMatch": [
      "A",
      "E",
      "I"
    ],
    "jobTitles": [
      "UI/UX Designer",
      "Product Designer",
      "Graphic Illustrator",
      "3D Animator",
      "Creative Director"
    ],
    "aiMatchPct": 83,
    "avgSalaryPkrMonth": 80000,
    "avgSalaryPkrSenior": 280000,
    "growthDemand": "Very High — Digital Economy",
    "riasecCode": "A-E-I (Artistic, Enterprising, Investigative)",
    "requiredSkills": [
      "Figma & Wireframing",
      "Adobe Illustrator / Photoshop",
      "User Research & UX Principles",
      "Typography & Color Theory",
      "Prototyping",
      "Design Systems",
      "Video Editing Basics",
      "Creative Problem Solving"
    ],
    "shortName": "UI/UX & Design",
    "color": "#ec4899",
    "bgColor": "bg-pink-500",
    "avgMidSalaryPkr": 180000,
    "avgLeadSalaryPkr": 550000,
    "remoteWorkPct": 90,
    "fiveYrGrowthPct": 28,
    "automationResistance": 72,
    "globalMobilityScore": 85,
    "entryTestDifficulty": 6,
    "tuitionCostPkr": "350,000 - 1,400,000",
    "avgTimeRoIYrs": 1.2,
    "workLifeBalanceScore": 8,
    "skillsRadar": [
      {
        "subject": "Coding & Algorithmic Math",
        "score": 35
      },
      {
        "subject": "Problem Solving",
        "score": 82
      },
      {
        "subject": "Analytical Logic",
        "score": 65
      },
      {
        "subject": "Communication & Teamwork",
        "score": 88
      },
      {
        "subject": "Creative Design",
        "score": 98
      },
      {
        "subject": "Tools & Cloud Mastery",
        "score": 85
      }
    ],
    "technicalSkills": [
      "Figma & FigJam",
      "Adobe Illustrator/Photoshop",
      "Wireframing & Prototyping",
      "User Research",
      "Design Systems"
    ],
    "softSkills": [
      "Empathy",
      "Visual Communication",
      "Receptive to Feedback",
      "Design Storytelling"
    ],
    "pros": [
      "High creative freedom and visual expression",
      "Flexible freelancing on Upwork/Fiverr with global clients",
      "No mandatory rigid science background required"
    ],
    "cons": [
      "Subjective client evaluations and frequent revision requests",
      "Generative AI tools require designers to continuously elevate strategy"
    ]
  },
  {
    "id": "car-8",
    "title": "TEVTA HVAC, Robotics & Industrial Automation",
    "titleUr": "ٹیوٹا انڈسٹریل آٹومیشن اور اے سی تکنیک",
    "description": "Hands-on technical trade career in industrial machine repair, solar energy panel installation, HVAC refrigeration, and automated factory maintenance.",
    "category": "Vocational",
    "streamRequired": "Matric / Grade 8 / DAE",
    "entryTests": [
      "Direct Merit Admission"
    ],
    "topUniversities": [
      "TEVTA Institutes",
      "GCT Lahore/Faisalabad",
      "NAVTTC Center"
    ],
    "avgSalaryPkr": "PKR 65,000 - 200,000 / month",
    "demandLevel": "Very High",
    "riasecMatch": [
      "R",
      "C"
    ],
    "jobTitles": [
      "Industrial Automation Technician",
      "Solar Installer",
      "HVAC Specialist",
      "PLC Programmer"
    ],
    "aiMatchPct": 76,
    "avgSalaryPkrMonth": 65000,
    "avgSalaryPkrSenior": 180000,
    "growthDemand": "Very High — Skilled Trade Shortage",
    "riasecCode": "R-C (Realistic, Conventional)",
    "requiredSkills": [
      "Electrical Circuits",
      "PLC Programming",
      "HVAC Systems",
      "Solar PV Installation",
      "Industrial Safety Standards",
      "Basic Mathematics",
      "Technical Drawing",
      "Hands-On Troubleshooting"
    ]
  }
];

export const CAREERS_DATA = CAREERS_BASE.map(withEmployability);
