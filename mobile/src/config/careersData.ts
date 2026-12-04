/**
 * SAMPLE DATA — generated from the website's data/careersData.js so the
 * Degree → Career and Career Comparison screens show the same careers and figures.
 * Figures are approximate; verify on official sources.
 */
export type SalaryBands = { entryPkrMonth: number; midPkrMonth: number; seniorPkrMonth: number };
export type Career = {
  id: string; title: string; titleUr: string; description: string; category: string; streamRequired: string;
  jobTitles: string[]; demandLevel?: string; avgSalaryPkr?: string; topUniversities?: string[]; hiringSectors?: string[];
  postgraduatePaths?: { degree: string; test: string; note?: string; who?: string }[]; salaryBands?: SalaryBands;
  shortName?: string; avgSalaryPkrMonth?: number; avgMidSalaryPkr?: number; avgSalaryPkrSenior?: number; avgLeadSalaryPkr?: number;
  remoteWorkPct?: number; fiveYrGrowthPct?: number; automationResistance?: number; globalMobilityScore?: number;
  tuitionCostPkr?: string; avgTimeRoIYrs?: number; workLifeBalanceScore?: number;
  skillsRadar?: { subject: string; score: number }[]; technicalSkills?: string[]; pros?: string[];
};

export const CAREERS_DATA: Career[] = [
  {
    "id": "car-1",
    "title": "Software & AI Engineering",
    "titleUr": "سافٹ ویئر اور اے آئی انجینئرنگ",
    "description": "Design and build cloud software, artificial intelligence models, mobile apps, and enterprise web solutions. Offers massive global freelancing and remote job potential.",
    "category": "Technology",
    "streamRequired": "ICS / Pre-Engineering / A-Levels / DAE",
    "jobTitles": [
      "Full Stack Developer",
      "AI Engineer",
      "Cybersecurity Specialist",
      "Mobile App Developer",
      "Cloud Architect"
    ],
    "demandLevel": "Very High",
    "avgSalaryPkr": "PKR 120,000 - 450,000 / month",
    "topUniversities": [
      "FAST-NUCES",
      "NUST",
      "COMSATS",
      "LUMS",
      "Air University",
      "PU CIT"
    ],
    "hiringSectors": [
      "Software product companies",
      "IT services / BPOs",
      "Fintech & banks",
      "Freelance / remote global clients",
      "Startups & incubators"
    ],
    "postgraduatePaths": [
      {
        "degree": "MS Computer Science / AI",
        "test": "GAT General or university test",
        "note": "Research or specialised engineering tracks"
      },
      {
        "degree": "MS Data Science",
        "test": "GAT / university test",
        "note": "Common after BS CS / SE"
      }
    ],
    "salaryBands": {
      "entryPkrMonth": 120000,
      "midPkrMonth": 250000,
      "seniorPkrMonth": 450000
    },
    "shortName": "Software & AI",
    "avgSalaryPkrMonth": 120000,
    "avgMidSalaryPkr": 250000,
    "avgSalaryPkrSenior": 350000,
    "avgLeadSalaryPkr": 750000,
    "remoteWorkPct": 85,
    "fiveYrGrowthPct": 32,
    "automationResistance": 88,
    "globalMobilityScore": 95,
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
    "pros": [
      "Extremely high remote work & global freelancing potential in USD",
      "Fast salary progression based on merit rather than age",
      "Massive international job mobility to USA, UK, UAE, and Germany"
    ]
  },
  {
    "id": "car-2",
    "title": "Medicine & Surgery (MBBS / BDS)",
    "titleUr": "طب اور سرجری (ایم بی بی ایس)",
    "description": "Diagnose and treat illnesses as a qualified doctor, surgeon, or dentist in public hospitals, private clinics, and international healthcare setups.",
    "category": "Healthcare",
    "streamRequired": "FSc Pre-Medical / A-Levels Biology",
    "jobTitles": [
      "General Physician",
      "Surgeon",
      "Pediatrician",
      "Medical Officer",
      "Clinical Researcher"
    ],
    "demandLevel": "High",
    "avgSalaryPkr": "PKR 100,000 - 350,000 / month",
    "topUniversities": [
      "KEMU",
      "Aga Khan Uni",
      "AIMC",
      "Dow University",
      "RMU",
      "KMU"
    ],
    "hiringSectors": [
      "Public teaching hospitals",
      "Private hospitals & clinics",
      "Armed Forces medical services",
      "NGOs / public health",
      "Clinical research CROs"
    ],
    "postgraduatePaths": [
      {
        "degree": "FCPS / MD / MS (specialisation)",
        "test": "FCPS Part-I / university exams",
        "note": "After house job"
      },
      {
        "degree": "MPH / MPhil",
        "test": "University / GAT",
        "note": "Public health and academic routes"
      }
    ],
    "salaryBands": {
      "entryPkrMonth": 100000,
      "midPkrMonth": 200000,
      "seniorPkrMonth": 350000
    },
    "shortName": "Medicine (MBBS)",
    "avgSalaryPkrMonth": 100000,
    "avgMidSalaryPkr": 200000,
    "avgSalaryPkrSenior": 300000,
    "avgLeadSalaryPkr": 600000,
    "remoteWorkPct": 15,
    "fiveYrGrowthPct": 22,
    "automationResistance": 96,
    "globalMobilityScore": 82,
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
    "pros": [
      "Unmatched societal respect and high job security",
      "Near-zero risk of job replacement by AI automation",
      "Lifelong career stability with option for private clinic practice"
    ]
  },
  {
    "id": "car-3",
    "title": "Data Science & Cyber Security",
    "titleUr": "ڈیٹا سائنس اور سائبر سیکیورٹی",
    "description": "Protect critical digital infrastructure against cyber threats and analyze massive datasets to drive strategic business decisions.",
    "category": "Technology",
    "streamRequired": "ICS / Pre-Engineering / A-Levels",
    "jobTitles": [
      "SOC Analyst",
      "Data Engineer",
      "Penetration Tester",
      "Data Analyst",
      "Information Security Officer"
    ],
    "demandLevel": "Very High",
    "avgSalaryPkr": "PKR 110,000 - 400,000 / month",
    "topUniversities": [
      "FAST-NUCES",
      "Air University",
      "COMSATS",
      "NUST",
      "GIKI"
    ],
    "hiringSectors": [
      "Banks & fintech SOC teams",
      "Telecom security",
      "Government cyber units",
      "Consulting firms",
      "Cloud / SaaS vendors"
    ],
    "postgraduatePaths": [
      {
        "degree": "MS Cyber Security / Data Science",
        "test": "GAT General",
        "note": "HEC-recognised MS strengthens analyst→lead path"
      },
      {
        "degree": "Professional certs (CISSP / OSCP track)",
        "test": "Vendor exams",
        "note": "Often valued alongside or instead of MS"
      }
    ],
    "salaryBands": {
      "entryPkrMonth": 110000,
      "midPkrMonth": 220000,
      "seniorPkrMonth": 400000
    },
    "shortName": "Data & Cyber",
    "avgSalaryPkrMonth": 110000,
    "avgMidSalaryPkr": 240000,
    "avgSalaryPkrSenior": 320000,
    "avgLeadSalaryPkr": 700000,
    "remoteWorkPct": 80,
    "fiveYrGrowthPct": 35,
    "automationResistance": 90,
    "globalMobilityScore": 92,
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
    "pros": [
      "Crucial security role in every financial and tech enterprise",
      "Strong remote USD earning avenues via bug bounties and consulting",
      "Rapidly rising demand in banking, telecom, and government"
    ]
  },
  {
    "id": "car-4",
    "title": "Electrical & Computer Engineering",
    "titleUr": "الیکٹریکل اور کمپیوٹر انجینئرنگ",
    "description": "Engineers specializing in microprocessors, power grids, robotics, telecommunication networks, and embedded hardware systems.",
    "category": "Engineering",
    "streamRequired": "FSc Pre-Engineering / A-Levels / DAE",
    "jobTitles": [
      "Embedded Systems Engineer",
      "Telecom Specialist",
      "Power Systems Engineer",
      "Robotics Specialist"
    ],
    "demandLevel": "High",
    "avgSalaryPkr": "PKR 90,000 - 300,000 / month",
    "topUniversities": [
      "NUST",
      "UET Lahore",
      "GIKI",
      "NED Karachi",
      "COMSATS",
      "PIEAS"
    ],
    "hiringSectors": [
      "Power & utilities",
      "Telecom OEMs",
      "Manufacturing plants",
      "EPCs / construction firms",
      "Embedded / IoT product companies"
    ],
    "postgraduatePaths": [
      {
        "degree": "MS Electrical / Computer Engineering",
        "test": "GAT Subject / General",
        "note": "PEC registration still required for practice titles"
      },
      {
        "degree": "MBA (tech management)",
        "test": "University test",
        "note": "Move into project or product leadership"
      }
    ],
    "salaryBands": {
      "entryPkrMonth": 90000,
      "midPkrMonth": 180000,
      "seniorPkrMonth": 300000
    },
    "shortName": "Electrical Eng.",
    "avgSalaryPkrMonth": 90000,
    "avgMidSalaryPkr": 190000,
    "avgSalaryPkrSenior": 250000,
    "avgLeadSalaryPkr": 520000,
    "remoteWorkPct": 35,
    "fiveYrGrowthPct": 20,
    "automationResistance": 85,
    "globalMobilityScore": 86,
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
    "pros": [
      "Solid core engineering discipline with energy & robotics applications",
      "PEC registered engineer license opens public sector positions",
      "Strong foundation for semiconductor and hardware IoT design"
    ]
  },
  {
    "id": "car-5",
    "title": "Chartered Accountancy & Finance (CA / ACCA / BBA)",
    "titleUr": "چارٹرڈ اکاؤنٹنسی اور فائنانس",
    "description": "Manage corporate financial auditing, taxation, investment banking, and strategic wealth management for top multinational and national firms.",
    "category": "Business",
    "streamRequired": "ICOM / FSc / A-Levels / FA",
    "jobTitles": [
      "Chartered Accountant",
      "Financial Auditor",
      "Investment Banker",
      "Tax Consultant",
      "CFO"
    ],
    "demandLevel": "High",
    "avgSalaryPkr": "PKR 100,000 - 500,000 / month",
    "topUniversities": [
      "IBA Karachi",
      "LUMS",
      "NUST Business School",
      "ICAP Institute",
      "ACCA Global"
    ],
    "hiringSectors": [
      "Big Four / audit firms",
      "Commercial banks",
      "Corporate finance teams",
      "Tax & advisory boutiques",
      "Fintech & ERP consultancies"
    ],
    "postgraduatePaths": [
      {
        "degree": "CA / ACCA completion",
        "test": "ICAP / ACCA papers",
        "note": "Articleship is the main postgraduate path"
      },
      {
        "degree": "MBA / MS Finance",
        "test": "University test / GAT",
        "note": "Useful after BBA for leadership roles"
      }
    ],
    "salaryBands": {
      "entryPkrMonth": 100000,
      "midPkrMonth": 250000,
      "seniorPkrMonth": 500000
    },
    "shortName": "CA & Finance",
    "avgSalaryPkrMonth": 100000,
    "avgMidSalaryPkr": 220000,
    "avgSalaryPkrSenior": 350000,
    "avgLeadSalaryPkr": 800000,
    "remoteWorkPct": 40,
    "fiveYrGrowthPct": 18,
    "automationResistance": 78,
    "globalMobilityScore": 88,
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
    "pros": [
      "Direct pathway to executive leadership (CFO, Managing Director)",
      "ACCA and CA qualifications carry strong international recognition (UK, Gulf)",
      "High earning potential in audit firms and multinationals"
    ]
  },
  {
    "id": "car-6",
    "title": "Pharmacy & Biotechnology (Pharm-D / BS Bio)",
    "titleUr": "فارمیسی اور بائیوٹیکنالوجی",
    "description": "Formulate pharmaceuticals, drive medical research, manage drug manufacturing units, and run clinical healthcare labs.",
    "category": "Healthcare",
    "streamRequired": "FSc Pre-Medical / A-Levels",
    "jobTitles": [
      "Clinical Pharmacist",
      "Pharmaceutical Specialist",
      "Biotech Researcher",
      "Drug Inspector"
    ],
    "demandLevel": "High",
    "avgSalaryPkr": "PKR 75,000 - 250,000 / month",
    "topUniversities": [
      "Punjab University",
      "QAU",
      "Dow University",
      "BZU",
      "UVAS"
    ],
    "hiringSectors": [
      "Pharmaceutical manufacturing",
      "Hospital pharmacies",
      "Regulatory / DRAP-linked roles",
      "Biotech labs",
      "Medical sales & medical affairs"
    ],
    "postgraduatePaths": [
      {
        "degree": "MPhil / MS Pharmacy or Biotech",
        "test": "GAT Subject",
        "note": "Research, QA, and academia"
      },
      {
        "degree": "Pharm-D residency / clinical pharmacy diplomas",
        "test": "Hospital selection",
        "note": "Clinical track after Pharm-D"
      }
    ],
    "salaryBands": {
      "entryPkrMonth": 75000,
      "midPkrMonth": 150000,
      "seniorPkrMonth": 250000
    },
    "avgSalaryPkrMonth": 75000,
    "avgSalaryPkrSenior": 200000
  },
  {
    "id": "car-7",
    "title": "Graphic Design, UI/UX & Digital Media",
    "titleUr": "گرافک ڈیزائن اور ڈیجیٹل میڈیا",
    "description": "Create visual branding, user interface wireframes for software, digital animations, video editing, and interactive web experiences.",
    "category": "Creative",
    "streamRequired": "Arts / FA / ICS / Matric / Any Stream",
    "jobTitles": [
      "UI/UX Designer",
      "Product Designer",
      "Graphic Illustrator",
      "3D Animator",
      "Creative Director"
    ],
    "demandLevel": "Very High",
    "avgSalaryPkr": "PKR 80,000 - 350,000 / month",
    "topUniversities": [
      "NCA Lahore",
      "BNU",
      "IBA Karachi",
      "Szabist",
      "LCWU"
    ],
    "hiringSectors": [
      "Digital agencies",
      "Product design teams",
      "Media & advertising",
      "E-commerce brands",
      "Freelance marketplaces"
    ],
    "postgraduatePaths": [
      {
        "degree": "MS Design / HCI (where offered)",
        "test": "Portfolio + university test",
        "note": "Portfolio often weighs more than the degree title"
      },
      {
        "degree": "Specialist certificates (UX, motion, brand)",
        "test": "Course assessments",
        "note": "Common industry upskilling path"
      }
    ],
    "salaryBands": {
      "entryPkrMonth": 80000,
      "midPkrMonth": 180000,
      "seniorPkrMonth": 350000
    },
    "shortName": "UI/UX & Design",
    "avgSalaryPkrMonth": 80000,
    "avgMidSalaryPkr": 180000,
    "avgSalaryPkrSenior": 280000,
    "avgLeadSalaryPkr": 550000,
    "remoteWorkPct": 90,
    "fiveYrGrowthPct": 28,
    "automationResistance": 72,
    "globalMobilityScore": 85,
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
    "pros": [
      "High creative freedom and visual expression",
      "Flexible freelancing on Upwork/Fiverr with global clients",
      "No mandatory rigid science background required"
    ]
  },
  {
    "id": "car-8",
    "title": "TEVTA HVAC, Robotics & Industrial Automation",
    "titleUr": "ٹیوٹا انڈسٹریل آٹومیشن اور اے سی تکنیک",
    "description": "Hands-on technical trade career in industrial machine repair, solar energy panel installation, HVAC refrigeration, and automated factory maintenance.",
    "category": "Vocational",
    "streamRequired": "Matric / Grade 8 / DAE",
    "jobTitles": [
      "Industrial Automation Technician",
      "Solar Installer",
      "HVAC Specialist",
      "PLC Programmer"
    ],
    "demandLevel": "Very High",
    "avgSalaryPkr": "PKR 65,000 - 200,000 / month",
    "topUniversities": [
      "TEVTA Institutes",
      "GCT Lahore/Faisalabad",
      "NAVTTC Center"
    ],
    "hiringSectors": [
      "Industrial plants",
      "HVAC contractors",
      "Solar EPCs",
      "Textile / auto factories",
      "TEVTA / GCT instructor roles"
    ],
    "postgraduatePaths": [
      {
        "degree": "DAE → BE lateral entry",
        "test": "University lateral merit",
        "note": "2nd-year entry into related engineering technology degrees"
      },
      {
        "degree": "Advanced TEVTA / NAVTTC diplomas",
        "test": "Institute admission",
        "note": "Supervisory and PLC specialisation"
      }
    ],
    "salaryBands": {
      "entryPkrMonth": 65000,
      "midPkrMonth": 120000,
      "seniorPkrMonth": 200000
    },
    "avgSalaryPkrMonth": 65000,
    "avgSalaryPkrSenior": 180000
  }
];
