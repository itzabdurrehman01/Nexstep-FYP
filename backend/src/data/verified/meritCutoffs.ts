/**
 * Closing merits read from official merit documents (17 Dec 2026).
 *
 * Only a published last-admitted (closing) aggregate is used. A first merit list, or a list of
 * every applicant without the cut-off marked, is not a closing merit and is left out.
 *
 * Checked and not usable (17 Dec 2026): UAF (first merit lists only), KMU (one province-wide MBBS
 * list, not per college), LUMHS (district lists of all applicants), IUB, BZU, GCUF, UOG, GCU Lahore,
 * COMSATS, FAST, NUST, UET Taxila and DUHS (lists behind scripts or portals, or not published).
 */

export const MERIT_VERIFIED_ON = '2026-12-17';

export interface VerifiedCutoffSource {
  university: string;          // name of the university row the cutoffs belong to
  city: string;
  academicYear: string;        // intake year, e.g. '2025-26' for Fall 2025
  sourceUrl: string;
  /** Default formula for the programmes below, as percentages (null: not stated in the document). */
  weights: { matric: number; inter: number; test: number } | null;
  programs: { program: string; meritPct: number; degreeType: string; weights?: null; entryTest?: string }[];
}

/**
 * University of the Punjab, "Undergraduate Programs Merit of Last Year 2025" (Directorate of
 * Students Affairs). Figures are BS 1st semester, morning, main Lahore campus. PU's basic formula:
 * a quarter of matric marks plus FA/FSc marks, i.e. matric 20% and intermediate 80%.
 * Engineering, Pharm-D and law have their own tests, so no formula is assumed for them.
 */
const PU: VerifiedCutoffSource = {
  university: 'University of the Punjab',
  city: 'Lahore',
  academicYear: '2025-26',
  sourceUrl: 'https://pu.edu.pk/downloads/Merit-of-Last-Year-2025.pdf',
  weights: { matric: 20, inter: 80, test: 0 },
  programs: [
    { program: 'BS Computer Science', meritPct: 87.18, degreeType: 'BS' },            // New Campus (Old Campus 86.02)
    { program: 'BS Software Engineering', meritPct: 85.6, degreeType: 'BS' },         // New Campus (Old Campus 83.55)
    { program: 'BS Data Science', meritPct: 86.1, degreeType: 'BS' },
    { program: 'BS Artificial Intelligence', meritPct: 85.51, degreeType: 'BS' },
    { program: 'BS Information Technology', meritPct: 84.13, degreeType: 'BS' },      // New Campus
    { program: 'BBA', meritPct: 81.79, degreeType: 'BBA' },                            // Institute of Business Administration
    { program: 'BS Accounting and Finance', meritPct: 78.45, degreeType: 'BS' },      // Hailey College of Commerce
    { program: 'BS Commerce', meritPct: 60.25, degreeType: 'BS' },
    { program: 'BS Economics', meritPct: 60.05, degreeType: 'BS' },
    { program: 'BS English', meritPct: 77.73, degreeType: 'BS' },                     // English Literature
    { program: 'BS Psychology', meritPct: 73.43, degreeType: 'BS' },                  // Applied Psychology
    { program: 'BS Clinical Psychology', meritPct: 79.43, degreeType: 'BS' },
    { program: 'BS Political Science', meritPct: 79.49, degreeType: 'BS' },
    { program: 'BS Sociology', meritPct: 72.0, degreeType: 'BS' },
    { program: 'BS Journalism', meritPct: 70.0, degreeType: 'BS' },
    { program: 'BS Mathematics', meritPct: 59.65, degreeType: 'BS' },
    { program: 'BS Physics', meritPct: 76.37, degreeType: 'BS' },
    { program: 'BS Chemistry', meritPct: 72.08, degreeType: 'BS' },
    { program: 'BS Statistics', meritPct: 59.07, degreeType: 'BS' },
    { program: 'BS Botany', meritPct: 65.0, degreeType: 'BS' },
    { program: 'BS Zoology', meritPct: 60.3, degreeType: 'BS' },
    { program: 'BS Biotechnology', meritPct: 79.32, degreeType: 'BS' },
    { program: 'BS Biochemistry', meritPct: 69.7, degreeType: 'BS' },
    { program: 'BS Microbiology & Molecular Genetics', meritPct: 82.54, degreeType: 'BS' },
    { program: 'BS Food Science and Technology', meritPct: 77.03, degreeType: 'BS' },
    { program: 'BS Environmental Science', meritPct: 77.26, degreeType: 'BS' },
    { program: 'BS Geology', meritPct: 59.61, degreeType: 'BS' },
    { program: 'BSc (Hons) Agriculture', meritPct: 61.22, degreeType: 'BSc' },
    { program: 'Bachelor of Architecture', meritPct: 77.05, degreeType: 'B.Arch', weights: null },
    { program: 'BSc Electrical Engineering', meritPct: 76.69, degreeType: 'BSc', weights: null },
    { program: 'BSc Chemical Engineering', meritPct: 72.89, degreeType: 'BSc', weights: null },
    { program: 'Pharm-D', meritPct: 91.34, degreeType: 'Pharm-D', weights: null },
    { program: 'LLB (5 years)', meritPct: 81.56, degreeType: 'LLB', weights: null, entryTest: 'LAT' },
  ],
};

export const VERIFIED_CUTOFF_SOURCES: VerifiedCutoffSource[] = [PU];
