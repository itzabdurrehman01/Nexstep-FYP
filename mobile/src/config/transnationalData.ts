/** Copy of the website's data/transnationalData.js (SAMPLE DATA — verify on the official websites). */
export type TransnationalPathway = { id: string; qualification: string; officialUrl?: string; hecEquivalencyFormula: string; keyRequirements: string[]; pakistanUniOptions: string[]; foreignUniOptions?: string[]; scholarshipOpportunities?: string };
export const TRANSNATIONAL_PATHWAYS: TransnationalPathway[] = [
  {
    "id": "trans-1",
    "qualification": "Cambridge GCE A-Levels / O-Levels",
    "officialUrl": "https://ibcc.edu.pk",
    "hecEquivalencyFormula": "IBCC (Inter Board Coordination Commission) Grade Conversion Formula: A* = 90%, A = 85%, B = 75%, C = 65%, D = 55%, E = 45%. Aggregate calculated out of 1100 marks with deduction for non-local subject combination.",
    "keyRequirements": [
      "Minimum 8 O-Level subjects including compulsory Pakistan Studies, Islamiyat, and Urdu.",
      "Minimum 3 principal A-Level subjects matching chosen group (e.g., Biology, Chemistry, Physics for Medical; Physics, Math, Chemistry/CS for Engineering).",
      "Attested original Cambridge certificates submitted to IBCC regional office for equivalency certificate."
    ],
    "pakistanUniOptions": [
      "NUST Islamabad (Dedicated SAT/A-Level seat quota)",
      "LUMS Lahore (Accepts A-Levels directly with SAT-I / LCAT)",
      "FAST-NUCES (Direct admission test with A-Level equivalency)",
      "Aga Khan University Karachi (Accepts A-Levels for MBBS entrance)",
      "IBA Karachi (Direct test exemption for high SAT scores)"
    ],
    "foreignUniOptions": [
      "UK Universities (Direct entry into 3-year Bachelor's)",
      "US Universities (Transferable college credits)",
      "German Universities (Direct Studienkolleg or Uni admission)",
      "Turkish & Malaysian Public Universities (HEC verified)"
    ],
    "scholarshipOpportunities": "High A-Level grades (A*A*A) qualify for merit fee waivers at LUMS, GIKI, FAST, and international university merit grants."
  },
  {
    "id": "trans-2",
    "qualification": "International Baccalaureate (IB) Diploma",
    "officialUrl": "https://ibcc.edu.pk",
    "hecEquivalencyFormula": "IB Diploma score mapped to IBCC 1100-mark scale. Maximum 45 IB points converts to ~95% IBCC equivalency score.",
    "keyRequirements": [
      "6 Subject groups (3 Higher Level + 3 Standard Level).",
      "Theory of Knowledge (TOK) + Extended Essay completion.",
      "IBCC official equivalency evaluation."
    ],
    "pakistanUniOptions": [
      "LUMS",
      "NUST",
      "Aga Khan Uni",
      "IBA Karachi",
      "FCCU Lahore"
    ],
    "foreignUniOptions": [
      "Top Global Universities (Harvard, Oxford, Melbourne, Toronto)"
    ],
    "scholarshipOpportunities": "Full IB Diploma holders enjoy global university credit exemptions and premier merit scholarships."
  }
];
