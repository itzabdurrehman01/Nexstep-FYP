/**
 * Groups programme names into broad fields of study for the university
 * "Field of study" filter — same groups as the website's utils/fieldOfStudy.js.
 */
export const FIELD_GROUPS: [string, RegExp][] = [
  ['Medical & Health', /mbbs|bds|medic|pharm|nurs|dpt|physio|health|dental|allied|mlt|nutrition/i],
  ['Engineering & Technology', /engineer|\bbe\b|mechatron|technolog|electrical|mechanical|civil|chemical|aerospace|petroleum|mining/i],
  ['Computing & IT', /computer|software|\bcs\b|\bit\b|data|artificial|\bai\b|cyber|information tech/i],
  ['Business & Commerce', /business|bba|mba|commerce|account|finance|econom|management|marketing/i],
  ['Arts, Law & Social Sciences', /law|llb|english|psycholog|sociolog|media|journal|international relations|political|history|education|social|islamic|urdu/i],
  ['Sciences', /physics|chemistry|mathemat|biolog|biotech|botany|zoology|statistic|environment|geolog/i],
  ['Agriculture & Veterinary', /agri|veterin|dvm|food|horticult|livestock/i],
  ['Art & Design', /\bart\b|fine art|design|architect|textile|fashion/i],
];

/** Field groups a university covers, from its programme list. */
export function fieldsForPrograms(programs: string[] = []): string[] {
  const text = programs.join(' | ');
  return FIELD_GROUPS.filter(([, re]) => re.test(text)).map(([name]) => name);
}
