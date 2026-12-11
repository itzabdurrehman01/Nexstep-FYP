/**
 * Rule layer of NexStep's fake-data check: patterns that mark scams in Pakistan regardless of any model.
 * "hard" rules alone mark a record fake; "soft" rules raise suspicion.
 */
export interface RuleHit { id: string; level: 'hard' | 'soft'; reason: string }

const RULES: { id: string; level: 'hard' | 'soft'; re: RegExp; reason: string }[] = [
  { id: 'fee-wallet', level: 'hard', re: /(registration|processing|application|security|form|training|joining|verification)\s*(fee|charges?|amount|deposit)[^.]{0,80}(jazz\s*cash|easy\s*paisa|easypaisa|mobile wallet|bank transfer|send money)|(jazz\s*cash|easy\s*paisa|easypaisa)[^.]{0,80}(fee|charges?|deposit|pay)/i, reason: 'Asks for a fee through JazzCash/Easypaisa or a transfer — official employers and scholarships never do this.' },
  { id: 'pay-for-job', level: 'hard', re: /(pay|send|deposit)\s+(rs\.?|pkr|rupees)?\s*\d[\d,]*\s*(rs|pkr|rupees)?[^.]{0,60}(job|appointment|selection|offer letter|visa|scholarship)|guaranteed (job|appointment|selection)/i, reason: 'Asks for money in exchange for a job, appointment or scholarship, or guarantees selection.' },
  { id: 'id-secrets', level: 'hard', re: /(send|share|whatsapp|provide)[^.]{0,40}(cnic|id card|bank (account|details)|atm|password|otp|pin code)/i, reason: 'Asks for CNIC, bank details, password or OTP to be sent over chat.' },
  { id: 'no-test', level: 'soft', re: /(without|no)\s+(test|interview|merit)[^.]{0,40}(government|govt|wapda|army|police|railway)|(government|govt)[^.]{0,40}(without|no)\s+(test|interview)/i, reason: 'Claims a government job without test or interview.' },
  { id: 'whatsapp-only', level: 'soft', re: /(apply|contact|send (your )?cv)[^.]{0,30}(only )?(on|via|through)\s+whats\s*app/i, reason: 'Applications only through WhatsApp.' },
  { id: 'easy-money', level: 'soft', re: /earn\s+(rs\.?|pkr)?\s*\d[\d,]*\s*(per|a|\/)?\s*(day|daily|week|weekly|hour)|online (earning|job) for students|typing job|copy[- ]paste job/i, reason: 'Promises easy daily or weekly earnings.' },
  { id: 'urgency', level: 'soft', re: /limited seats|hurry|only today|last chance|immediate joining without/i, reason: 'Pressures the reader to act immediately.' },
];

const FREE_MAIL = /@(gmail|yahoo|hotmail|outlook|live)\.com\b/i;
const GOV_CLAIM = /\b(government|govt|ministry|wapda|nadra|fpsc|ppsc|army|police|railways?|federal|provincial)\b/i;

export function ruleHits(text: string, opts: { links?: string[]; isOfficialHost?: (host: string) => boolean } = {}): RuleHit[] {
  const hits: RuleHit[] = RULES.filter((r) => r.re.test(text)).map(({ id, level, reason }) => ({ id, level, reason }));
  if (GOV_CLAIM.test(text) && FREE_MAIL.test(text)) {
    hits.push({ id: 'gov-free-mail', level: 'soft', reason: 'Claims to be a government post but uses a free email address (Gmail/Yahoo/Hotmail).' });
  }
  const official = opts.isOfficialHost ?? ((h: string) => /\.(gov|gop|edu)\.pk$/.test(h));
  const offsite = (opts.links ?? []).filter((u) => { try { return GOV_CLAIM.test(text) && !official(new URL(u).hostname); } catch { return false; } });
  if (offsite.length) hits.push({ id: 'gov-offsite-link', level: 'soft', reason: `Claims a government post but links to a non-government site (${new URL(offsite[0]).hostname}).` });
  return hits;
}
