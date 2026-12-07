/** Same FAQ list as the website (frontend/src/components/faq/FaqAccordion.jsx). Keep both in step. */
export type FaqCategoryId = 'all' | 'ai' | 'academics' | 'scholarships' | 'pricing' | 'career';
export const FAQ_CATEGORIES: { id: FaqCategoryId; label: string; icon: string }[] = [
  {
    "id": "all",
    "label": "All Questions",
    "icon": "Layers"
  },
  {
    "id": "ai",
    "label": "AI Intelligence & Engine",
    "icon": "Sparkles"
  },
  {
    "id": "academics",
    "label": "Academic Merit & Streams",
    "icon": "GraduationCap"
  },
  {
    "id": "scholarships",
    "label": "Scholarships & Grants",
    "icon": "Award"
  },
  {
    "id": "pricing",
    "label": "Subscriptions & Pricing",
    "icon": "DollarSign"
  },
  {
    "id": "career",
    "label": "Career, Resume & Interviews",
    "icon": "Briefcase"
  }
];
export const FAQS: { id: number; category: FaqCategoryId; question: string; answer: string }[] = [
  {
    "id": 1,
    "category": "ai",
    "question": "How does the NexStep AI Engine predict university admission chances?",
    "answer": "The NexStep AI Engine synthesizes 3 years of historical HEC, NTS, MDCAT, and ECAT merit cutoff trends alongside your Matric/FSc percentages. Using weighted aggregate algorithms, it estimates your admission chances (High, Target, Reach) for the 100 Pakistani public and private universities in NexStep."
  },
  {
    "id": 2,
    "category": "ai",
    "question": "What is the Holland RIASEC Personality Quiz used for?",
    "answer": "The Holland RIASEC Quiz measures six primary personality dimensions: Realistic, Investigative, Artistic, Social, Enterprising, and Conventional. NexStep maps your unique Holland profile code to the 32 career paths in NexStep to recommend fields where you are statistically most likely to thrive."
  },
  {
    "id": 3,
    "category": "academics",
    "question": "How are BISE Federal, Punjab, and Sindh board marks normalized?",
    "answer": "NexStep applies standardized HEC-approved weightage formulas (typically 10% Matric, 40% FSc/Inter, and 50% Entry Test) to calculate uniform merit scores across FBISE, BISE Rawalpindi, BISE Lahore, BISE Karachi, and AKU-EB examination systems."
  },
  {
    "id": 4,
    "category": "academics",
    "question": "What is the IBCC Equivalency calculation for Cambridge O/A-Levels?",
    "answer": "Inter Board Coordination Commission (IBCC) conversion rules map letter grades to percentages: A* = 90%, A = 85%, B = 75%, C = 65%, D = 55%, E = 45%. NexStep automates this conversion so O/A-Level students can instantly evaluate their eligibility for HEC universities."
  },
  {
    "id": 5,
    "category": "academics",
    "question": "Can I switch streams from FSc Pre-Medical to ICS / Artificial Intelligence?",
    "answer": "Yes! Under updated HEC rules, Pre-Medical students can transition into Computer Science, AI, and Software Engineering by clearing a zero-semester deficiency Math course or taking the Additional Mathematics board examination."
  },
  {
    "id": 6,
    "category": "scholarships",
    "question": "How does the Ehsaas and PEEF Need-Based Scholarship Matcher work?",
    "answer": "When you complete your financial profile (monthly family income, annual budget capacity, region), NexStep checks the 51 national and provincial scholarships in its database (such as Ehsaas Undergraduate, PEEF, HEC Need-Based, BEEF and the Sindh Endowment Fund) and highlights the ones whose eligibility rules you meet."
  },
  {
    "id": 7,
    "category": "scholarships",
    "question": "Are there partial tuition waiver scholarships for Transnational and Study Abroad programs?",
    "answer": "Some are listed. The Study Abroad page shows transnational pathways and how your O/A-Level grades convert for IBCC, and the Scholarships page lists the funding that is open to Pakistani students. Always confirm waivers on the official university website."
  },
  {
    "id": 8,
    "category": "pricing",
    "question": "What is included in the NexStep Free Tier versus Premium?",
    "answer": "Free (PKR 0) gives you your top 3 Career AI matches, Skill Gap for those matches, the interest quiz, universities, scholarships, merit lists, calendar alerts, mentor sessions and 20 AI requests a day. Premium (PKR 999 a month or PKR 9,990 a year) adds all Career AI matches, side-by-side career comparison, the full Skill Gap learning plan for any career, mock interviews reviewed by your mentor and 200 AI requests a day."
  },
  {
    "id": 9,
    "category": "pricing",
    "question": "How do I pay for Premium?",
    "answer": "Open Upgrade, choose a plan and pay with JazzCash, Easypaisa or bank transfer, then enter the payment details and attach the receipt. An admin checks the payment, usually within 24 hours, and Premium switches on as soon as it is approved."
  },
  {
    "id": 10,
    "category": "career",
    "question": "How does the Resume Builder work?",
    "answer": "Fill in your personal details, objective, education, experience, skills, projects and certifications. NexStep shows a live preview, saves your draft and lets you print or download it as a PDF."
  },
  {
    "id": 11,
    "category": "career",
    "question": "What happens during an AI Mock Interview session?",
    "answer": "Pick the interview type and number of questions, then record a spoken answer to each question (you can also type one). When you finish, the interview goes to your mentor, who listens, scores each answer and leaves feedback under My results."
  }
];
