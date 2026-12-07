/**
 * Institutions offered in the "School / college / university" field, by stage.
 * Only well-known, real Pakistani institutions; students can always type their own.
 * Universities come from the universities table, so they are not listed here.
 */

import { MORE_COLLEGES, MORE_POLYTECHNICS, MORE_SCHOOLS, MORE_UNIVERSITIES, mergeUnique } from './pakistanInstitutions.js';

export type InstitutionStage = 'school' | 'college' | 'polytechnic' | 'university';

export interface InstitutionOption { name: string; hint?: string }

/** Classes 8–10 (Middle, Matric, O-Levels). */
export const SCHOOLS: InstitutionOption[] = [
  { name: 'Aitchison College', hint: 'Lahore' },
  { name: 'Allied School', hint: 'Nationwide' },
  { name: 'Army Public School (APS)', hint: 'Nationwide' },
  { name: 'Bahria Foundation School', hint: 'Nationwide' },
  { name: 'Beaconhouse School System', hint: 'Nationwide' },
  { name: 'Bloomfield Hall School', hint: 'Lahore / Multan' },
  { name: 'Convent of Jesus and Mary', hint: 'Lahore / Murree' },
  { name: 'Dar-e-Arqam Schools', hint: 'Nationwide' },
  { name: 'Divisional Public School', hint: 'Punjab' },
  { name: 'Fauji Foundation Model School', hint: 'Nationwide' },
  { name: 'Fazaia School', hint: 'Nationwide' },
  { name: 'Froebel\'s International School', hint: 'Islamabad' },
  { name: 'Government Girls High School (your city)', hint: 'Government' },
  { name: 'Government High School (your city)', hint: 'Government' },
  { name: 'Habib Public School', hint: 'Karachi' },
  { name: 'Headstart School', hint: 'Islamabad' },
  { name: 'Islamabad Model School (Federal Directorate)', hint: 'Islamabad' },
  { name: 'Karachi Grammar School', hint: 'Karachi' },
  { name: 'Lahore Grammar School (LGS)', hint: 'Nationwide' },
  { name: 'Pak-Turk Maarif International Schools', hint: 'Nationwide' },
  { name: 'Roots International Schools', hint: 'Nationwide' },
  { name: 'Roots Millennium Schools', hint: 'Nationwide' },
  { name: 'St. Anthony\'s High School', hint: 'Lahore' },
  { name: 'St. Patrick\'s High School', hint: 'Karachi' },
  { name: 'The City School', hint: 'Nationwide' },
  { name: 'The Educators', hint: 'Nationwide' },
  { name: 'The Smart School', hint: 'Nationwide' },
];

/** Classes 11–12 (FSc / ICS / ICom / FA, A-Levels). */
export const COLLEGES: InstitutionOption[] = [
  { name: 'Adamjee Government Science College', hint: 'Karachi' },
  { name: 'Aitchison College', hint: 'Lahore' },
  { name: 'Aspire Group of Colleges', hint: 'Punjab' },
  { name: 'Beaconhouse A-Level campus', hint: 'Nationwide' },
  { name: 'Cadet College Hasan Abdal', hint: 'Hasan Abdal' },
  { name: 'Cadet College Petaro', hint: 'Jamshoro' },
  { name: 'D.J. Sindh Government Science College', hint: 'Karachi' },
  { name: 'Edwardes College', hint: 'Peshawar' },
  { name: 'Fazaia Inter College', hint: 'Nationwide' },
  { name: 'Government Associate College (your city)', hint: 'Government' },
  { name: 'Government College for Women (your city)', hint: 'Government' },
  { name: 'Government Degree College (your city)', hint: 'Government' },
  { name: 'Government Gordon College', hint: 'Rawalpindi' },
  { name: 'Government Islamia College', hint: 'Lahore' },
  { name: 'Government Superior Science College', hint: 'Peshawar' },
  { name: 'Islamabad Model College for Boys', hint: 'Islamabad' },
  { name: 'Islamabad Model College for Girls', hint: 'Islamabad' },
  { name: 'Karachi Grammar School (A-Levels)', hint: 'Karachi' },
  { name: 'KIPS College', hint: 'Punjab' },
  { name: 'Lahore Grammar School (A-Levels)', hint: 'Nationwide' },
  { name: 'PAF College Sargodha', hint: 'Sargodha' },
  { name: 'Punjab Group of Colleges', hint: 'Nationwide' },
  { name: 'Superior College', hint: 'Punjab' },
  { name: 'The Lyceum', hint: 'Karachi' },
];

/** DAE / polytechnic. */
export const POLYTECHNICS: InstitutionOption[] = [
  { name: 'Government College of Technology, Faisalabad', hint: 'Faisalabad' },
  { name: 'Government College of Technology, Railway Road', hint: 'Lahore' },
  { name: 'Government College of Technology, Rawalpindi', hint: 'Rawalpindi' },
  { name: 'Government Polytechnic Institute (your city)', hint: 'Government' },
  { name: 'Government Technical Training Institute (your city)', hint: 'Government' },
  { name: 'Pakistan Swedish Institute of Technology', hint: 'Karachi' },
  { name: 'Swedish Pak Institute of Technology', hint: 'Gujrat' },
];

/** Which list a class shows. */
export function stageForLevel(level: unknown): InstitutionStage {
  switch (String(level || '').toLowerCase()) {
    case 'class8': case 'class9': case 'class10': return 'school';
    case 'class11': case 'class12': return 'college';
    case 'dae': return 'polytechnic';
    case 'university': return 'university';
    default: return 'university';
  }
}

export const STAGE_LISTS: Record<Exclude<InstitutionStage, 'university'>, InstitutionOption[]> = {
  school: mergeUnique(SCHOOLS, MORE_SCHOOLS),
  college: mergeUnique(COLLEGES, MORE_COLLEGES),
  polytechnic: mergeUnique(POLYTECHNICS, MORE_POLYTECHNICS),
};

/** Universities for the dropdown: the detailed table first, then every other HEC-recognised name. */
export function universityOptions(fromTable: InstitutionOption[]): InstitutionOption[] {
  return mergeUnique(fromTable, MORE_UNIVERSITIES);
}

export const STAGE_LABELS: Record<InstitutionStage, string> = {
  school: 'school',
  college: 'college',
  polytechnic: 'polytechnic / institute',
  university: 'university',
};
