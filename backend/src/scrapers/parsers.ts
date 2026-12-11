/**
 * Pure HTML parsers for the official pages NexStep reads. No network here: each takes the page HTML
 * and its URL and returns plain records, so they can be tested against saved pages
 * (scripts/__fixtures__/scrapers). Every parser is defensive: a field that is missing or looks wrong is
 * left out instead of guessed, and a page whose layout changed returns no records (the run is then
 * logged as "no data" and the published data stays as it is).
 */
import { load, type CheerioAPI } from 'cheerio';
import { findDates, daysBetween } from './dates.js';

const clean = (s: unknown, max = 255) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, max);

function absUrl(href: unknown, base: string): string | null {
  if (!href) return null;
  try {
    const u = new URL(String(href).trim(), base);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
    u.pathname = u.pathname.replace(/\/{2,}/g, '/'); // HEC writes "https://www.hec.gov.pk//english/…"
    u.hash = '';
    return u.toString();
  } catch { return null; }
}

/** Lower-case, no punctuation or bracketed abbreviations: for matching names across sources. */
export function nameKey(name: string): string {
  return clean(name, 400).toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\b(the|of|and|for)\b/g, ' ')
    .replace(/\s+/g, ' ').trim();
}

/**
 * Matching key for a university: name + city. Several universities share a name and differ only by
 * city (Government College University in Lahore, Faisalabad and Hyderabad; UET Lahore/Peshawar/Mardan).
 * HEC writes "Preston University, Kohat", so a trailing ", <city>" is dropped from the name first.
 */
export function universityKey(r: { name?: unknown; city?: unknown }): string {
  const city = clean(r.city, 100);
  let name = clean(r.name, 400);
  const at = city ? name.toLowerCase().lastIndexOf(`, ${city.toLowerCase()}`) : -1;
  if (at > 0) name = name.slice(0, at);
  return `${nameKey(name)}|${nameKey(city)}`;
}

// ── HEC recognised universities ─────────────────────────────────────────────
export interface UniversityRecord { name: string; shortName?: string; city: string; province: string; type?: string; isHecRecognized: true; hecPageUrl?: string; discipline?: string }

const PROVINCES = ['Punjab', 'Sindh', 'Khyber Pakhtunkhwa', 'Balochistan', 'Islamabad Capital Territory', 'Azad Jammu & Kashmir', 'Gilgit Baltistan'];

/**
 * hec.gov.pk/english/universities/pages/recognised.aspx lists each university as a card:
 *   <li data-position="Name"><div class="desc">Name</div> … <li City=".." Sector=".." Province=".."> … <a class="read-more-arrow" href="…">
 * A table layout (older HEC pages) is read as a fallback.
 */
export function parseHecUniversities(html: string, pageUrl: string): UniversityRecord[] {
  const $ = load(html);
  const out = new Map<string, UniversityRecord>();
  $('li[data-position]').each((_, el) => {
    const card = $(el);
    const info = card.find('li[city], li[City], li[province], li[Province]').first();
    const name = clean(card.children('.desc').first().text() || card.attr('data-position'));
    const city = clean(info.attr('city') ?? info.attr('City'), 100);
    const province = clean(info.attr('province') ?? info.attr('Province') ?? info.text(), 100);
    if (name.length < 4 || !city || !province) return;
    const sector = clean(info.attr('sector') ?? info.attr('Sector'), 50);
    const abbr = name.match(/\(([A-Z][A-Za-z&-]{1,15})\)/)?.[1];
    const rec: UniversityRecord = {
      name, city, province, isHecRecognized: true,
      ...(abbr ? { shortName: abbr } : {}),
      ...(/^(public|private)$/i.test(sector) ? { type: sector[0].toUpperCase() + sector.slice(1).toLowerCase() } : {}),
      ...(clean(info.attr('discipline') ?? info.attr('Discipline'), 80) ? { discipline: clean(info.attr('discipline') ?? info.attr('Discipline'), 80) } : {}),
    };
    const link = absUrl(card.find('a.read-more-arrow, a[href]').last().attr('href'), pageUrl);
    if (link) rec.hecPageUrl = link;
    out.set(universityKey(rec), rec);
  });
  if (out.size) return [...out.values()];

  // Fallback: a table with Name / City / Province columns.
  for (const t of tableRows($)) {
    const col = (re: RegExp) => t.header.findIndex((h) => re.test(h));
    const iName = col(/name|universit|institution/); const iCity = col(/city|location/); const iProv = col(/province|region/); const iSector = col(/sector|public|type/);
    if (iName < 0 || iCity < 0) continue;
    for (const r of t.rows) {
      const name = clean(r[iName]); const city = clean(r[iCity], 100);
      const province = clean(iProv >= 0 ? r[iProv] : PROVINCES.find((p) => r.join(' ').includes(p)), 100);
      if (name.length < 4 || !city || !province) continue;
      const sector = iSector >= 0 ? clean(r[iSector], 50) : '';
      out.set(universityKey({ name, city }), { name, city, province, isHecRecognized: true, ...(/^(public|private)$/i.test(sector) ? { type: sector[0].toUpperCase() + sector.slice(1).toLowerCase() } : {}) });
    }
  }
  return [...out.values()];
}

// ── HEC scholarships ────────────────────────────────────────────────────────
export interface ScholarshipRecord { name: string; provider: string; category?: string; officialUrl?: string; province: string; deadline?: string }

/**
 * hec.gov.pk/english/scholarshipsgrants/Pages/default.aspx: one card per programme, with its
 * group ("National Opportunities", "International Opportunities") and a link to its own page.
 */
export function parseHecScholarships(html: string, pageUrl: string, now = new Date()): ScholarshipRecord[] {
  const $ = load(html);
  const out = new Map<string, ScholarshipRecord>();
  $('li[data-position]').each((_, el) => {
    const card = $(el);
    const name = clean(card.children('.desc').first().text() || card.attr('data-position')).replace(/^[-–•\s]+/, '');
    if (name.length < 6) return;
    const category = clean(card.find('.card-actions li').first().text(), 100);
    const rec: ScholarshipRecord = { name, provider: 'Higher Education Commission (HEC)', province: 'All Pakistan' };
    if (category) rec.category = category;
    const link = absUrl(card.find('a.read-more-arrow, a[href]').last().attr('href'), pageUrl);
    if (link) rec.officialUrl = link;
    // Some cards carry "Last date: …"; only a date that has not passed is kept.
    const text = card.text();
    if (/last date|deadline|closing/i.test(text)) {
      const today = now.toISOString().slice(0, 10);
      const d = findDates(text).map((x) => x.date).find((x) => x >= today);
      if (d) rec.deadline = d;
    }
    out.set(nameKey(name), rec);
  });
  return [...out.values()];
}

// ── Entry test dates ────────────────────────────────────────────────────────
export interface TestDateEvidence { kind: 'deadline' | 'test'; date: string; text: string }
export interface TestDates { registrationDeadline?: string; testDate?: string; notice?: string; evidence: TestDateEvidence[] }

const DEADLINE_RE = /last date|deadline|closing date|apply (by|before)|registration (closes|will close|ends)|application form last date/i;
const TEST_RE = /test date|exam(ination)? date|(test|exam|mdcat|ecat|net|nat|gat)\s+(will be|shall be|is)\s+(held|conducted|scheduled)|will be (held|conducted) on|rescheduled/i;

/** Short text blocks of the page (paragraphs, list items, cells, headings), without scripts. */
function textBlocks($: CheerioAPI): string[] {
  $('script, style, noscript, template, svg').remove();
  const seen = new Set<string>(); const out: string[] = [];
  $('p, li, td, th, h1, h2, h3, h4, h5, h6, label, a, span, div, strong, b').each((_, el) => {
    const e = $(el);
    if (e.children('p, li, div, table, ul, ol').length) return; // leaf-ish blocks only
    const t = clean(e.text(), 600);
    if (t.length < 12 || t.length > 500 || seen.has(t)) return;
    seen.add(t); out.push(t);
  });
  return out;
}

/**
 * Finds the registration deadline and test date of one test on an official page.
 * A block counts only when it names the test (one of `aliases`) or `pageIsForTest` is set, has a
 * deadline/test-date phrase and a date. The nearest upcoming date wins; failing that, a date from the
 * last `maxPastDays` days (so "registration closed on …" still shows). Older dates are ignored.
 */
export function extractTestDates(html: string, aliases: string[], opts: { now?: Date; pageIsForTest?: boolean; maxPastDays?: number } = {}): TestDates {
  const $ = load(html);
  const today = (opts.now ?? new Date()).toISOString().slice(0, 10);
  const maxPast = opts.maxPastDays ?? 120;
  const aliasRe = aliases.length ? new RegExp(`\\b(${aliases.map((a) => a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})\\b`, 'i') : null;
  const evidence: TestDateEvidence[] = [];
  for (const block of textBlocks($)) {
    if (!opts.pageIsForTest && aliasRe && !aliasRe.test(block)) continue;
    const dates = findDates(block);
    if (!dates.length) continue;
    const kind: TestDateEvidence['kind'] | null = DEADLINE_RE.test(block) ? 'deadline' : TEST_RE.test(block) ? 'test' : null;
    if (!kind) continue;
    // The date right after the phrase, else the first date in the block.
    const phrase = (kind === 'deadline' ? DEADLINE_RE : TEST_RE).exec(block);
    const pick = dates.find((d) => phrase && d.index >= phrase.index) ?? dates[0];
    const age = daysBetween(today, pick.date);
    if (age > maxPast || age < -540) continue; // too old, or implausibly far ahead
    evidence.push({ kind, date: pick.date, text: block.slice(0, 300) });
  }
  const best = (kind: TestDateEvidence['kind']) => {
    const list = evidence.filter((e) => e.kind === kind);
    const upcoming = list.filter((e) => e.date >= today).sort((a, b) => a.date.localeCompare(b.date));
    if (upcoming.length) return upcoming[0];
    return list.sort((a, b) => b.date.localeCompare(a.date))[0];
  };
  const dl = best('deadline'); const td = best('test');
  return {
    ...(dl ? { registrationDeadline: dl.date } : {}),
    ...(td ? { testDate: td.date } : {}),
    ...(dl || td ? { notice: (dl ?? td)!.text } : {}),
    evidence,
  };
}

// ── Merit lists ─────────────────────────────────────────────────────────────
export interface MeritRow { programName: string; meritPct: number }

function tableRows($: CheerioAPI): { header: string[]; rows: string[][]; caption: string }[] {
  const out: { header: string[]; rows: string[][]; caption: string }[] = [];
  $('table').each((_, t) => {
    const trs = $(t).find('tr').toArray();
    if (trs.length < 2) return;
    const cells = (tr: any) => $(tr).find('th, td').toArray().map((c) => clean($(c).text(), 300));
    const header = cells(trs[0]).map((h) => h.toLowerCase());
    out.push({ header, rows: trs.slice(1).map(cells).filter((r) => r.some(Boolean)), caption: clean($(t).find('caption').text() || $(t).prevAll('h1,h2,h3,h4').first().text(), 200) });
  });
  return out;
}

/** Closing merit tables: a programme column and a closing-merit / aggregate column (0–100). */
export function parseMeritTable(html: string): MeritRow[] {
  const $ = load(html);
  const out = new Map<string, MeritRow>();
  for (const t of tableRows($)) {
    const iProg = t.header.findIndex((h) => /program|programme|discipline|degree|department|field/.test(h));
    const iMerit = t.header.findIndex((h) => /closing|last merit|merit|aggregate/.test(h) && !/s\.?\s?no|position|seat/.test(h));
    if (iProg < 0 || iMerit < 0 || iProg === iMerit) continue;
    for (const r of t.rows) {
      const programName = clean(r[iProg], 150);
      const m = String(r[iMerit] ?? '').match(/(\d{1,3}(?:\.\d+)?)/);
      if (!programName || !m) continue;
      const meritPct = Number(m[1]);
      if (!(meritPct > 0 && meritPct <= 100)) continue;
      out.set(programName.toLowerCase(), { programName, meritPct: Math.round(meritPct * 1000) / 1000 });
    }
  }
  return [...out.values()];
}

/** Links on an admissions page that point to merit lists (PDF or page). */
export function findMeritListLinks(html: string, pageUrl: string): { text: string; url: string }[] {
  const $ = load(html);
  const out = new Map<string, { text: string; url: string }>();
  $('a[href]').each((_, a) => {
    const text = clean($(a).text(), 160);
    const href = absUrl($(a).attr('href'), pageUrl);
    if (!href || !/merit\s*list|closing\s*merit|selection\s*list/i.test(`${text} ${href}`)) return;
    if (/criteria|policy|procedure/i.test(text)) return; // how merit is computed, not a list
    out.set(href, { text: text || 'Merit list', url: href });
  });
  return [...out.values()].slice(0, 25);
}

// ── National Jobs Portal (njp.gov.pk) ───────────────────────────────────────
export interface JobRecord {
  externalRef: string; title: string; company: string; province?: string; location?: string; employmentType?: string;
  description: string; applicationUrl: string; expiresAt?: string; grade?: string; vacancies?: number;
}

const PK_PROVINCES = ['Punjab', 'Sindh', 'Khyber Pakhtunkhwa', 'Balochistan', 'Islamabad', 'Gilgit Baltistan', 'Azad Jammu & Kashmir', 'AJK', 'Federal'];

/**
 * njp.gov.pk/jobs/live: one card per job (div.job-card) with the title link (/jobs/<id>), "by <employer>",
 * badges (province, Regular/Contract, BPS grade, "N Vacancy") and "Available Till <date>".
 * Returns the jobs and the next page link, if any.
 */
export function parseNjpJobs(html: string, pageUrl: string): { jobs: JobRecord[]; nextPage: string | null } {
  const $ = load(html);
  const out = new Map<string, JobRecord>();
  $('div.job-card').each((_, el) => {
    const card = $(el);
    const a = card.find('h2 a[href*="/jobs/"]').first();
    const url = absUrl(a.attr('href'), pageUrl)?.replace(/^http:/, 'https:');
    const id = url?.match(/\/jobs\/(\d+)(?:[/?#]|$)/)?.[1];
    const title = clean(a.text(), 200);
    const company = clean(card.find('p').filter((_, p) => /^\s*by\s/i.test($(p).text())).first().text().replace(/^\s*by\s+/i, ''), 200);
    if (!url || !id || title.length < 3 || !company) return;
    const badges = card.find('.job-badges-container span').toArray().map((s) => clean($(s).text(), 80)).filter(Boolean);
    const deadlineBadge = badges.find((b) => /available till|deadline|last date/i.test(b)) ?? '';
    const expiresAt = findDates(deadlineBadge)[0]?.date;
    const province = badges.find((b) => PK_PROVINCES.some((p) => b.toLowerCase() === p.toLowerCase()));
    const employmentType = badges.find((b) => /^(regular|contract|temporary|internship|daily wages|part[- ]time)$/i.test(b));
    // Pay scale badges: BPS-17, SPPS-I, NPS-5, Grade-12, MP-II …
    const grade = badges.find((b) => /^(?:[A-Z]{1,6}[- ]?(?:\d{1,2}|[IVX]{1,4})(?:\s*\([A-Z]\))?|grade[- ]?\w+)$/i.test(b) && b !== province && b !== employmentType);
    const vac = badges.map((b) => b.match(/^(\d+)\s+vacanc/i)?.[1]).find(Boolean);
    const rec: JobRecord = {
      externalRef: `njp:${id}`, title, company, applicationUrl: url,
      description: [grade, vac ? `${vac} ${Number(vac) === 1 ? 'vacancy' : 'vacancies'}` : '', employmentType, province ? `Domicile/region: ${province}` : ''].filter(Boolean).join(' · '),
      ...(province ? { province: province === 'AJK' ? 'Azad Jammu & Kashmir' : province, location: province } : {}),
      ...(employmentType ? { employmentType } : {}),
      ...(grade ? { grade } : {}),
      ...(vac ? { vacancies: Number(vac) } : {}),
      ...(expiresAt ? { expiresAt } : {}),
    };
    out.set(rec.externalRef, rec);
  });
  // Pagination: the link to page N+1 (NJP writes http:// links; fetched over https).
  const current = Number(new URL(pageUrl).searchParams.get('page') || '1');
  let nextPage: string | null = null;
  $('a[href*="page="]').each((_, a) => {
    const href = absUrl($(a).attr('href'), pageUrl);
    if (!href) return;
    const n = Number(new URL(href).searchParams.get('page'));
    if (n === current + 1) nextPage = href.replace(/^http:/, 'https:');
  });
  return { jobs: [...out.values()], nextPage };
}

// ── PEEF scholarships ───────────────────────────────────────────────────────
/** peef.org.pk/scholarships: tiles with h3.tile-title, p.tile-text and a "Read More" link. */
export function parsePeefScholarships(html: string, pageUrl: string): ScholarshipRecord[] {
  const $ = load(html);
  const out = new Map<string, ScholarshipRecord & { description?: string }>();
  $('.tile-wrap').each((_, el) => {
    const tile = $(el);
    const name = clean(tile.find('.tile-title').first().text(), 200);
    if (name.length < 4 || !/scholar|fellowship|grant|programme|program/i.test(name)) return;
    const description = clean(tile.find('.tile-text').first().text(), 1000);
    const link = absUrl(tile.find('.read-more-lnk a, a[href]').first().attr('href'), pageUrl);
    out.set(nameKey(name), {
      name, provider: 'Punjab Educational Endowment Fund (PEEF)', province: 'Punjab',
      ...(description ? { description } : {}), ...(link ? { officialUrl: link } : {}),
    });
  });
  return [...out.values()];
}

// ── DigiSkills.pk free courses ──────────────────────────────────────────────
export interface CourseRecord { externalRef: string; title: string; provider: string; format: string; pricePkr: number | null; enrollmentUrl: string; description?: string }

/** digiskills.pk: course cards (.lpr_course) with h2.course-title linking to CourseDetails.aspx?Id=<code>. */
export function parseDigiSkillsCourses(html: string, pageUrl: string): CourseRecord[] {
  const $ = load(html);
  const out = new Map<string, CourseRecord>();
  $('.lpr_course, .course-item').each((_, el) => {
    const a = $(el).find('.course-title a, h2 a').first();
    const title = clean(a.text() || $(el).find('img[title]').attr('title'), 200);
    const href = absUrl(a.attr('href') || $(el).find('a[href*="CourseDetails"]').attr('href'), pageUrl);
    const id = href ? new URL(href).searchParams.get('Id') : null;
    if (!title || !href || !id) return;
    out.set(id, {
      externalRef: `digiskills:${id}`, title, provider: 'DigiSkills.pk (Government of Pakistan)', format: 'Online', pricePkr: 0,
      enrollmentUrl: href, description: `Free online course by DigiSkills.pk (course code ${id}).`,
    });
  });
  return [...out.values()];
}

// ── Provincial and federal public service commissions ───────────────────────
/** Some official sites store punctuation double-encoded ("Master\u00e2\u20ac\u2122s" for "Master’s"): put it back. */
const MOJIBAKE: [RegExp, string][] = [[/\u00e2\u20ac\u2122/g, '’'], [/\u00e2\u20ac\u02dc/g, '‘'], [/\u00e2\u20ac\u0153/g, '“'], [/\u00e2\u20ac\u009d|\u00e2\u20ac\u201d(?=\s|$)/g, '”'], [/\u00e2\u20ac\u201c/g, '–'], [/\u00e2\u20ac\u201d/g, '—'], [/\u00c2\u00a0/g, ' ']];
export const fixMojibake = (s: string) => MOJIBAKE.reduce((t, [re, ch]) => t.replace(re, ch), s);
const titleCase = (s: string) => s.toLowerCase().replace(/\b([a-z])/g, (m) => m.toUpperCase()).replace(/\b(Bps|Kp|Khyber Pakhtunkhwa)\b/g, (m) => m.toUpperCase() === 'BPS' ? 'BPS' : m);
/** "28.12.26" or "28.12.2026" → 2026-12-28 (day first), or undefined. */
function dmy(text: string): string | undefined {
  const m = text.match(/\b(\d{1,2})[./-](\d{1,2})[./-](\d{2}|\d{4})\b/);
  if (!m) return undefined;
  const y = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
  const mo = Number(m[2]); const d = Number(m[1]);
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return undefined;
  return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/**
 * kppsc.gov.pk/advertisement: "Advertisement No: 10/2026 … by 17.12.2026", then one block per post
 * (div.volunteer) with "Serial No: N  TITLE", the qualification and a list of BPS, department, vacancies,
 * gender and age. Each post becomes a job. The fee paragraph is not copied.
 */
export function parseKppscPosts(html: string, pageUrl: string): JobRecord[] {
  const $ = load(html);
  const out = new Map<string, JobRecord>();
  let adNo = ''; let lastDate: string | undefined;
  // Walk the page in order so each post takes the advertisement heading above it.
  $('body *').each((_, el) => {
    const node = $(el);
    // The advertisement's heading and paragraph (h3 "Advertisement No: 10/2026", then "… by 17.12.2026").
    if (node.is('p, h1, h2, h3, h4, div') && node.children().length < 6 && !/Serial No/i.test(node.text())) {
      const text = clean(node.text(), 2000);
      const m = text.match(/Advertisement No[:.]?\s*(\d{1,2}\/\d{4})/i);
      if (m && m[1] !== adNo) { adNo = m[1]; lastDate = undefined; }
      // "Online applications are invited … by 17.12.2026" (often its own paragraph under the heading).
      const by = adNo && text.length < 1500 ? text.match(/applications are invited[^.]*?\bby\s+(\d{1,2}[./-]\d{1,2}[./-]\d{4})/i) : null;
      if (by) lastDate = dmy(by[1]);
    }
    // A post: a .volunteer block whose title says "Serial No", holding no other post.
    if (!node.is('.volunteer') || !adNo || node.find('.volunteer').length || !/Serial No/i.test(node.find('h5').first().text())) return;
    const head = clean(node.find('h5').first().text(), 300);
    const serial = head.match(/Serial No[:.]?\s*(\d+)/i)?.[1];
    const title = titleCase(fixMojibake(clean(head.replace(/Serial No[:.]?\s*\d+/i, ''), 200)));
    if (!serial || title.length < 3) return;
    const field = (label: string) => {
      const li = node.find('li').filter((_, x) => new RegExp(`^\\s*${label}\\s*:`, 'i').test($(x).text())).first();
      return clean(li.text().replace(new RegExp(`^\\s*${label}\\s*:`, 'i'), ''), 200);
    };
    const qualification = fixMojibake(clean(node.find('p').filter((_, p) => /qualification/i.test($(p).text())).first().text().replace(/^\s*Qualification\s*:\s*/i, ''), 600));
    const bps = field('BPS').match(/\d{1,2}/)?.[0];
    const dept = titleCase(field('Department'));
    const vac = Number(field('Vacancy').match(/\d+/)?.[0]) || undefined;
    const gender = field('Gender');
    const age = node.text().match(/Minimum Age:\s*(\d+)\s*Maximum Age:\s*(\d+)/i);
    const rec: JobRecord = {
      externalRef: `kppsc:${adNo}:${serial}`,
      title,
      company: dept ? `${dept}, Government of Khyber Pakhtunkhwa (via KPPSC)` : 'Khyber Pakhtunkhwa Public Service Commission',
      province: 'Khyber Pakhtunkhwa', location: 'Khyber Pakhtunkhwa', employmentType: 'Regular',
      applicationUrl: pageUrl,
      description: [
        `KPPSC Advertisement No. ${adNo}, serial ${serial}.`,
        bps ? `BPS-${bps}.` : '', vac ? `${vac} ${vac === 1 ? 'vacancy' : 'vacancies'}.` : '',
        gender ? `Open to: ${gender}.` : '', age ? `Age ${age[1]}–${age[2]}.` : '',
        qualification ? `Qualification: ${qualification}` : '', 'Apply online at kppsc.gov.pk; KP domicile required.',
      ].filter(Boolean).join(' '),
      ...(bps ? { grade: `BPS-${bps}` } : {}), ...(vac ? { vacancies: vac } : {}), ...(lastDate ? { expiresAt: lastDate } : {}),
    };
    out.set(rec.externalRef, rec);
  });
  return [...out.values()];
}

/** spsc.gov.pk/advertisement.php: links "Advertisement 09/26 Closing dt:28.12.26" to the PDF. Open ones only. */
export function parseSpscAdvertisements(html: string, pageUrl: string, now = new Date()): JobRecord[] {
  const $ = load(html);
  const out = new Map<string, JobRecord>();
  $('a[href$=".pdf"]').each((_, a) => {
    const text = clean($(a).text(), 200);
    const m = text.match(/Advertisement\s+(\d{1,2})\/(\d{2,4})/i);
    if (!m || /\bclosed\b/i.test(text)) return;
    const url = absUrl($(a).attr('href'), pageUrl);
    const closing = dmy(text.replace(/^.*?closing\s*dt\.?\s*:?\s*/i, ''));
    if (!url || !closing || closing < now.toISOString().slice(0, 10)) return;
    const year = m[2].length === 2 ? `20${m[2]}` : m[2];
    const no = `${m[1].padStart(2, '0')}/${year}`;
    out.set(no, {
      externalRef: `spsc:${no}`,
      title: `SPSC Advertisement No. ${no} — government posts in Sindh`,
      company: 'Sindh Public Service Commission', province: 'Sindh', location: 'Sindh', employmentType: 'Regular',
      applicationUrl: url, expiresAt: closing,
      description: `Sindh Public Service Commission advertisement ${no}: several posts in Sindh government departments. The PDF lists each post, its grade, qualification and quota. Closing date ${closing}. Sindh domicile required.`,
    });
  });
  return [...out.values()];
}

/** fpsc.gov.pk/Jobs?section=GR: "Consolidated Advertisement No. 4A/2026 … Click here" links to the PDF. */
export function parseFpscAdvertisements(html: string, pageUrl: string): JobRecord[] {
  const $ = load(html);
  const out = new Map<string, JobRecord>();
  $('a[href*=".pdf"]').each((_, a) => {
    const href = absUrl($(a).attr('href'), pageUrl);
    const file = decodeURIComponent(href?.split('/').pop() ?? '');
    const m = file.match(/Advertisement_No\.?_?(\d{1,2}[A-Z]?)[-_](\d{4})/i);
    if (!href || !m) return;
    const no = `${m[1].toUpperCase()}/${m[2]}`;
    out.set(no, {
      externalRef: `fpsc:${no}`,
      title: `FPSC Consolidated Advertisement No. ${no} — federal government posts`,
      company: 'Federal Public Service Commission', province: 'Federal', location: 'Pakistan (federal posts)', employmentType: 'Regular',
      applicationUrl: href,
      description: `Federal Public Service Commission consolidated advertisement ${no}: posts in federal ministries and departments, open to candidates from every province by quota. The PDF lists each post, grade, qualification, age limit and closing date. Apply online at fpsc.gov.pk.`,
    });
  });
  return [...out.values()];
}

// ── NAVTTC courses ──────────────────────────────────────────────────────────
/**
 * navttc.gov.pk/cbt-courses and /conventional-courses: one table row per course —
 * Code | Qualification / Course | Sector | Level (CBT) or Duration (conventional) | Resources,
 * with a link to the course page. The same course listed twice (e.g. again under a youth programme) is kept once.
 */
export function parseNavttcCourses(html: string, pageUrl: string, kind: 'cbt' | 'conventional'): CourseRecord[] {
  const $ = load(html);
  const out = new Map<string, CourseRecord>();
  $('tr').each((_, tr) => {
    const cells = $(tr).find('td').toArray().map((td) => clean($(td).text(), 200));
    if (cells.length < 4) return;
    const [code, name, sector, span] = cells;
    if (!/^[A-Z0-9]{5,12}$/i.test(code) || name.length < 4 || !/[a-z]/i.test(name)) return;
    const link = absUrl($(tr).find('a[href*="/qualifications/"]').first().attr('href'), pageUrl);
    if (!link) return;
    const tag = kind === 'cbt' ? (span.match(/Level\s*\d+/i)?.[0] ?? '') : (span.match(/\d+\s*(?:Months?|Weeks?|Years?)/i)?.[0] ?? '');
    const title = clean(tag ? `${name} (${tag})` : name, 200);
    const key = nameKey(title);
    if (out.has(key)) return;
    out.set(key, {
      // The course page's own address is unique; a code can be shared by differently named courses.
      externalRef: `navttc:${new URL(link).pathname.replace(/^\/qualifications\/|\/$/g, '') || code}`,
      title, provider: 'NAVTTC (Government of Pakistan)', format: 'On campus', pricePkr: null,
      enrollmentUrl: link,
      description: kind === 'cbt'
        ? `${sector} · ${tag} competency-based (CBT) qualification from the National Vocational & Technical Training Commission, code ${code}. Taught at NAVTTC-accredited institutes; see the course page for the curriculum and how to apply.`
        : `${sector} · ${tag} vocational course from the National Vocational & Technical Training Commission, code ${code}. Taught at NAVTTC-accredited institutes; see the course page for the lesson plan and how to apply.`,
    });
  });
  return [...out.values()];
}
