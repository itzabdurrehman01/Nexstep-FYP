/**
 * The official sites NexStep reads on a schedule, and what each one supplies.
 * Each source only reads public listing pages, a few times a week at most, through the polite
 * fetcher (robots.txt, allow-listed official sites, one request per site every few seconds).
 */
import type { PageFetcher } from './http.js';
import { extractTestDates, findMeritListLinks, parseDigiSkillsCourses, parseFpscAdvertisements, parseHecScholarships, parseHecUniversities, parseKppscPosts, parseMeritTable, parseNavttcCourses, parseNjpJobs, parsePeefScholarships, parseSpscAdvertisements } from './parsers.js';

export type LiveContentType = 'universities' | 'scholarships' | 'jobs' | 'courses' | 'entry_tests' | 'merit_cutoffs';

export interface CollectResult {
  records: Record<string, any>[];
  /** Page the records came from (for a source with several pages, the main one). */
  sourceUrl: string;
  /** Things an admin should look at that are not records (e.g. a new merit list PDF). */
  notices: string[];
  /** Pages that could not be read this run (the run still counts if others worked). */
  pageErrors: string[];
  /** Links seen this run, so the next run can tell which ones are new. */
  linksSeen?: string[];
}

export interface LiveSource {
  slug: string;
  name: string;
  publisher: string;
  officialUrl: string;
  description: string;
  contentType: LiveContentType;
  refreshDays: number;
  /** An official government / statutory site: the AI model alone never blocks its records. */
  official: boolean;
  /**
   * What may be published without a person approving it, when the fake-data check says "clean".
   * Anything not listed, and anything flagged, waits in the review queue. LIVE_AUTO_PUBLISH=off turns this off.
   */
  autoPublish?: { creates?: boolean; updates?: boolean; removals?: boolean };
  collect(fetch: PageFetcher, ctx: { now: Date; previousLinks: string[] }): Promise<CollectResult>;
}

const errText = (e: any) => String(e?.message ?? e).slice(0, 200);

/** Entry tests NexStep describes, and the official page that announces each one's dates. */
export const ENTRY_TEST_PAGES: { id: string; page: string; aliases: string[] }[] = [
  { id: 'mdcat', page: 'https://pmdc.pk/', aliases: ['MDCAT'] },
  // ECAT: admission.uet.edu.pk disallows robots (robots.txt), so ECAT dates stay admin-entered.
  { id: 'nts-nat', page: 'https://www.nts.org.pk/new/', aliases: ['NAT'] },
  { id: 'nums', page: 'https://numspak.edu.pk/', aliases: ['NUMS', 'MDCAT'] },
  { id: 'nust-net', page: 'https://ugadmissions.nust.edu.pk/', aliases: ['NET', 'Entry Test'] },
  { id: 'gat', page: 'https://www.nts.org.pk/new/', aliases: ['GAT'] },
];

/** Admissions pages watched for new merit lists. `institution` is set only where the page is one university's own. */
const MERIT_PAGES: { page: string; institution?: { name: string; type: 'university'; entryTest?: string } }[] = [
  { page: 'https://ugadmissions.nust.edu.pk/', institution: { name: 'National University of Sciences and Technology (NUST)', type: 'university', entryTest: 'NET' } },
  { page: 'https://etea.edu.pk/' },
  { page: 'https://pmdc.pk/' },
];

/** Admission season of a date: June 2026 – May 2027 is "2026-27". */
export function admissionYear(now: Date) {
  const y = now.getUTCMonth() >= 5 ? now.getUTCFullYear() : now.getUTCFullYear() - 1;
  return `${y}-${String((y + 1) % 100).padStart(2, '0')}`;
}

export const LIVE_SOURCES: LiveSource[] = [
  {
    slug: 'hec-recognised-universities',
    name: 'HEC recognised universities',
    publisher: 'Higher Education Commission of Pakistan',
    officialUrl: 'https://www.hec.gov.pk/english/universities/pages/recognised.aspx',
    description: 'Universities and degree-awarding institutes recognised by HEC: name, city, province and sector.',
    contentType: 'universities',
    refreshDays: 7,
    official: true,
    async collect(fetch) {
      const page = await fetch(this.officialUrl);
      const records = parseHecUniversities(page.html, page.url);
      if (records.length < 50) throw new Error(`Only ${records.length} universities found — the HEC page layout may have changed.`);
      return { records, sourceUrl: page.url, notices: [], pageErrors: [] };
    },
  },
  {
    slug: 'hec-scholarships',
    name: 'HEC scholarships and grants',
    publisher: 'Higher Education Commission of Pakistan',
    officialUrl: 'https://www.hec.gov.pk/english/scholarshipsgrants/Pages/default.aspx',
    description: 'National and international scholarship programmes listed by HEC.',
    contentType: 'scholarships',
    refreshDays: 3,
    official: true,
    async collect(fetch, { now }) {
      const page = await fetch(this.officialUrl);
      const records = parseHecScholarships(page.html, page.url, now);
      if (records.length < 5) throw new Error(`Only ${records.length} scholarships found — the HEC page layout may have changed.`);
      return { records, sourceUrl: page.url, notices: [], pageErrors: [] };
    },
  },
  {
    slug: 'entry-test-schedules',
    name: 'Entry test registration and test dates',
    publisher: 'PMDC, NTS, NUMS, NUST',
    officialUrl: 'https://ugadmissions.nust.edu.pk/',
    description: 'Registration deadlines and test dates announced on each testing body’s official site.',
    contentType: 'entry_tests',
    refreshDays: 1,
    official: true,
    async collect(fetch, { now }) {
      const records: Record<string, any>[] = []; const pageErrors: string[] = [];
      for (const t of ENTRY_TEST_PAGES) {
        try {
          const page = await fetch(t.page);
          const found = extractTestDates(page.html, t.aliases, { now });
          if (found.registrationDeadline || found.testDate) {
            records.push({ id: t.id, ...(found.registrationDeadline ? { registrationDeadline: found.registrationDeadline } : {}), ...(found.testDate ? { testDate: found.testDate } : {}), notice: found.notice, noticeUrl: page.url });
          }
        } catch (e) { pageErrors.push(`${t.id} (${new URL(t.page).hostname}): ${errText(e)}`); }
      }
      if (pageErrors.length === ENTRY_TEST_PAGES.length) throw new Error(`No entry test page could be read. ${pageErrors[0]}`);
      return { records, sourceUrl: this.officialUrl, notices: [], pageErrors };
    },
  },
  {
    slug: 'merit-list-watch',
    name: 'Published merit lists',
    publisher: 'University and testing-body admissions pages',
    officialUrl: 'https://ugadmissions.nust.edu.pk/',
    description: 'Watches admissions pages for new merit lists; closing merit in HTML tables is read, PDFs are flagged for an admin.',
    contentType: 'merit_cutoffs',
    refreshDays: 2,
    official: true,
    async collect(fetch, { now, previousLinks }) {
      const records: Record<string, any>[] = []; const notices: string[] = []; const pageErrors: string[] = []; const linksSeen: string[] = [];
      const year = admissionYear(now);
      const known = new Set(previousLinks);
      let followed = 0;
      for (const m of MERIT_PAGES) {
        try {
          const page = await fetch(m.page);
          for (const link of findMeritListLinks(page.html, page.url)) {
            linksSeen.push(link.url);
            if (known.has(link.url)) continue;
            const isPdf = /\.pdf(\?|$)/i.test(link.url);
            if (!m.institution || isPdf || followed >= 3) { notices.push(`New merit list on ${new URL(m.page).hostname}: "${link.text}" — ${link.url}`); continue; }
            followed += 1;
            try {
              const list = await fetch(link.url);
              const rows = parseMeritTable(list.html);
              if (!rows.length) { notices.push(`Merit list with no readable table: "${link.text}" — ${link.url}`); continue; }
              for (const r of rows) records.push({ institutionType: m.institution.type, institutionName: m.institution.name, programName: r.programName, meritPct: r.meritPct, academicYear: year, entryTest: m.institution.entryTest, sourceUrl: list.url });
            } catch (e) { notices.push(`Could not open merit list ${link.url}: ${errText(e)}`); }
          }
        } catch (e) { pageErrors.push(`${new URL(m.page).hostname}: ${errText(e)}`); }
      }
      if (pageErrors.length === MERIT_PAGES.length) throw new Error(`No admissions page could be read. ${pageErrors[0]}`);
      return { records, sourceUrl: this.officialUrl, notices, pageErrors, linksSeen };
    },
  },
];


/** Sources added for jobs, more scholarships and free courses. */
LIVE_SOURCES.push(
  {
    slug: 'njp-government-jobs',
    name: 'National Jobs Portal — live government jobs',
    publisher: 'National Information Technology Board, Government of Pakistan',
    officialUrl: 'https://www.njp.gov.pk/jobs/live',
    description: 'Every government job currently open for applications on njp.gov.pk (all pages): title, department, grade, vacancies and closing date.',
    contentType: 'jobs',
    refreshDays: 1,
    official: true,
    // Official, employer-verified postings that change daily: clean ones publish straight away, and jobs
    // the portal stops listing (or whose closing date passes) are taken down. Flagged ones wait for review.
    autoPublish: { creates: true, updates: true, removals: true },
    async collect(fetch) {
      const records: Record<string, any>[] = []; const pageErrors: string[] = [];
      let url: string | null = this.officialUrl;
      for (let page = 1; url && page <= 15; page += 1) {
        try {
          const p = await fetch(url);
          const { jobs, nextPage } = parseNjpJobs(p.html, p.url);
          records.push(...jobs);
          url = jobs.length ? nextPage : null;
        } catch (e) { pageErrors.push(`page ${page}: ${errText(e)}`); url = null; }
      }
      if (!records.length) throw new Error(pageErrors[0] ? `No jobs read. ${pageErrors[0]}` : 'No jobs found — the NJP page layout may have changed.');
      // A missed page would look like dozens of removed jobs; the removal safety check in the service catches that.
      return { records, sourceUrl: this.officialUrl, notices: [], pageErrors };
    },
  },
  {
    slug: 'peef-scholarships',
    name: 'PEEF scholarship programmes',
    publisher: 'Punjab Educational Endowment Fund',
    officialUrl: 'https://www.peef.org.pk/scholarships',
    description: 'Scholarship programmes of the Punjab Educational Endowment Fund.',
    contentType: 'scholarships',
    refreshDays: 7,
    official: true,
    async collect(fetch) {
      const page = await fetch(this.officialUrl);
      const records = parsePeefScholarships(page.html, page.url);
      if (!records.length) throw new Error('No scholarships found — the PEEF page layout may have changed.');
      return { records, sourceUrl: page.url, notices: [], pageErrors: [] };
    },
  },
  {
    slug: 'digiskills-courses',
    name: 'DigiSkills.pk free courses',
    publisher: 'DigiSkills.pk (Ministry of IT & Telecom)',
    officialUrl: 'https://digiskills.pk/',
    description: 'Free online skills courses currently offered by the government DigiSkills programme.',
    contentType: 'courses',
    refreshDays: 7,
    official: true,
    autoPublish: { creates: true, updates: true, removals: false },
    async collect(fetch) {
      const page = await fetch(this.officialUrl);
      const records = parseDigiSkillsCourses(page.html, page.url);
      if (records.length < 3) throw new Error(`Only ${records.length} courses found — the DigiSkills page layout may have changed.`);
      return { records, sourceUrl: page.url, notices: [], pageErrors: [] };
    },
  },
);

/**
 * Public service commissions and NAVTTC: the official sites behind most government job and skills
 * listings. PPSC (Punjab) is not read: its robots.txt asks robots not to.
 */
LIVE_SOURCES.push(
  {
    slug: 'kppsc-jobs',
    name: 'KPPSC — Khyber Pakhtunkhwa government posts',
    publisher: 'Khyber Pakhtunkhwa Public Service Commission',
    officialUrl: 'https://www.kppsc.gov.pk/advertisement',
    description: 'Each post in the current KPPSC advertisement: department, BPS grade, vacancies, qualification, age limit and last date.',
    contentType: 'jobs',
    refreshDays: 2,
    official: true,
    autoPublish: { creates: true, updates: true, removals: true },
    async collect(fetch) {
      const page = await fetch(this.officialUrl);
      const records = parseKppscPosts(page.html, page.url);
      if (!records.length) throw new Error('No posts found — the KPPSC advertisement page layout may have changed.');
      return { records, sourceUrl: page.url, notices: [], pageErrors: [] };
    },
  },
  {
    slug: 'spsc-jobs',
    name: 'SPSC — Sindh government advertisements',
    publisher: 'Sindh Public Service Commission',
    officialUrl: 'https://spsc.gov.pk/advertisement.php',
    description: 'Open SPSC advertisements (several posts each) with their closing dates and PDF.',
    contentType: 'jobs',
    refreshDays: 2,
    official: true,
    autoPublish: { creates: true, updates: true, removals: true },
    async collect(fetch, { now }) {
      const page = await fetch(this.officialUrl);
      const records = parseSpscAdvertisements(page.html, page.url, now);
      // An empty list is normal between advertisements; only a page with no advertisement links at all is a layout change.
      if (!records.length && !/Advertisement\s+\d{1,2}\/\d{2}/i.test(page.html)) throw new Error('No advertisements found — the SPSC page layout may have changed.');
      return { records, sourceUrl: page.url, notices: [], pageErrors: [] };
    },
  },
  {
    slug: 'fpsc-jobs',
    name: 'FPSC — federal government advertisements',
    publisher: 'Federal Public Service Commission',
    officialUrl: 'https://www.fpsc.gov.pk/Jobs?section=GR',
    description: 'Current FPSC consolidated advertisements for federal posts, with their PDF.',
    contentType: 'jobs',
    refreshDays: 2,
    official: true,
    autoPublish: { creates: true, updates: true, removals: true },
    async collect(fetch) {
      const page = await fetch(this.officialUrl);
      const records = parseFpscAdvertisements(page.html, page.url);
      if (!records.length) throw new Error('No advertisements found — the FPSC jobs page layout may have changed.');
      return { records, sourceUrl: page.url, notices: [], pageErrors: [] };
    },
  },
  {
    slug: 'navttc-courses',
    name: 'NAVTTC skills courses',
    publisher: 'National Vocational & Technical Training Commission',
    officialUrl: 'https://navttc.gov.pk/cbt-courses/',
    description: 'Competency-based (CBT) qualifications and conventional short courses offered through NAVTTC-accredited institutes.',
    contentType: 'courses',
    refreshDays: 14,
    official: true,
    autoPublish: { creates: true, updates: true, removals: false },
    async collect(fetch) {
      const records: Record<string, any>[] = []; const pageErrors: string[] = [];
      for (const [url, kind] of [['https://navttc.gov.pk/cbt-courses/', 'cbt'], ['https://navttc.gov.pk/conventional-courses/', 'conventional']] as const) {
        try { const p = await fetch(url); records.push(...parseNavttcCourses(p.html, p.url, kind)); }
        catch (e) { pageErrors.push(`${kind}: ${errText(e)}`); }
      }
      if (records.length < 20) throw new Error(pageErrors[0] ? `No courses read. ${pageErrors[0]}` : 'Too few courses found — the NAVTTC course pages may have changed.');
      return { records, sourceUrl: this.officialUrl, notices: [], pageErrors };
    },
  },
);

export const liveSource = (slug: string) => LIVE_SOURCES.find((s) => s.slug === slug);
