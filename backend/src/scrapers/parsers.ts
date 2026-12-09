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
