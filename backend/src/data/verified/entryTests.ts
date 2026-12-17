/**
 * Entry-test facts checked on the conducting bodies' own pages (17 Dec 2026).
 *
 * MDCAT, ECAT and NUST NET were readable and are marked verified. NTS (NAT, GAT) and NUMS sites
 * could not be read, so their old cutoff text is kept but labelled unconfirmed. Historical closing
 * merit by year sits in the merit cutoffs (KEMU, AIMC, Nishtar, RMU and FJMU for MDCAT; UET
 * Lahore for ECAT); the figures quoted here are the latest of those.
 */

export const ENTRY_TESTS_VERIFIED_ON = '2026-12-17';

export interface VerifiedEntryTest {
  id: string;
  conductedBy?: string;
  cutoffRange: string;
  testPattern?: string;
  officialUrl?: string;
  sourceUrl?: string;
  latestNotice?: string;
  noticeUrl?: string;
  registrationDeadline?: string;
  testDate?: string;
  verified: boolean;
}

export const VERIFIED_ENTRY_TESTS: VerifiedEntryTest[] = [
  {
    id: 'mdcat', verified: true,
    conductedBy: 'PM&DC; held in Punjab by the University of Health Sciences (UHS), Lahore',
    cutoffRange: 'Pass marks: 55% for medical (MBBS), 50% for dental (BDS) colleges (MDCAT-2025). Closing merit at Punjab public medical colleges, 2026-27: KEMU 95.37%, AIMC 94.88%, Nishtar 94.19%, RMU 94.01%, FJMU 93.71% (aggregate).',
    testPattern: '180 paper-based MCQs in 3 hours, one mark each, no negative marking: Biology 81 (45%), Chemistry 45 (25%), Physics 36 (20%), English 9 (5%), Logical Reasoning 9 (5%).',
    officialUrl: 'https://pmdc.pk', sourceUrl: 'https://uhs.edu.pk/downloads/MDCAT-2025InformationGuide.pdf',
  },
  {
    id: 'ecat', verified: true,
    conductedBy: 'UET Lahore',
    cutoffRange: 'No passing threshold for any programme (UET). Closing merit at UET Lahore, 2026-27: BS Computer Science 85.44%, Electrical Engineering 83.52%, Computer Engineering 82.44% (aggregate).',
    testPattern: '100 MCQs in 100 minutes: 10 English, the other 90 split equally across three subjects (Maths/Physics/Chemistry, Maths/Physics/CS, Maths/Stats/CS, Biology/Physics/Chemistry or Maths/Stats/Physics). Four marks each (400 total), no negative marking.',
    officialUrl: 'https://ecat.uet.edu.pk', sourceUrl: 'https://ecat.uet.edu.pk/General/Ecat',
  },
  {
    id: 'nust-net', verified: true,
    conductedBy: 'National University of Sciences & Technology (NUST)',
    cutoffRange: 'No pass mark. Merit = NET 75% + HSSC 15% + SSC 10%; the best of your NET attempts counts.',
    testPattern: 'Subject weights: Engineering: Maths 50%, Physics 30%, English 20%. Applied Sciences: Biology 50%, Chemistry 30%, English 20%. Business & Social Sciences: Quantitative Maths 50%, English 50%. Architecture: Design Aptitude 50%, Maths 30%, English 20%.',
    officialUrl: 'https://nust.edu.pk/admissions/undergraduates/', sourceUrl: 'https://nust.edu.pk/admissions/undergraduates/merit-criteria-for-admission-on-net-basis/',
    latestNotice: 'NET-2027 Series-2 (tentative): online registration 13 Dec 2026 to 17 Jan 2027; computer-based tests in Islamabad from 23 Jan 2027.',
    noticeUrl: 'https://nust.edu.pk/admissions/undergraduates/dates-to-remember/',
    registrationDeadline: '2027-01-17', testDate: '2027-01-23',
  },
  { id: 'nts-nat', verified: false, cutoffRange: 'Not confirmed: NTS\'s website gave no NAT pass mark on 17 Dec 2026. Often quoted: 50% to pass. Check the university you apply to.' },
  { id: 'nums', verified: false, cutoffRange: 'Not confirmed: the NUMS website could not be read on 17 Dec 2026. Check numspak.edu.pk for the current pass mark and merit.' },
  { id: 'gat', verified: false, cutoffRange: 'Not confirmed: NTS\'s website gave no GAT pass mark on 17 Dec 2026. Often quoted: 50% for MS/MPhil, 60% for PhD admission.' },
];
