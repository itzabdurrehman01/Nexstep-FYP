# Live data from official sites

NexStep reads official Pakistani sites on a schedule, compares what it finds with what it publishes,
and puts every new or changed record in the admin review queue (**Admin → Web import**). Nothing
reaches students until an admin approves it. Rows a site confirms unchanged only get a fresh
"checked" date.

## Data areas

| Area | Official source | Status |
|---|---|---|
| Universities (name, city, province, sector, HEC recognition) | [HEC recognised universities](https://www.hec.gov.pk/english/universities/pages/recognised.aspx) | **Live**: `hec-recognised-universities`, weekly |
| Scholarships (HEC programmes, links) | [HEC scholarships & grants](https://www.hec.gov.pk/english/scholarshipsgrants/Pages/default.aspx) | **Live**: `hec-scholarships`, every 3 days |
| Entry-test registration deadlines / test dates | NUST (ugadmissions.nust.edu.pk), PMDC (pmdc.pk), NTS (nts.org.pk), NUMS (numspak.edu.pk) | **Live**: `entry-test-schedules`, daily. Only NUST currently publishes dates as text; the others show none or post them as images/PDFs, so their dates stay as entered by an admin. ECAT: `admission.uet.edu.pk` disallows robots, so it is **not** scraped. |
| Entry-test descriptions (pattern, subjects, tips) | NexStep's own guide text | Editorial, now in the `entry_tests` table and served by `/api/entry-tests` (no longer bundled in the website). |
| Merit cut-offs | University admissions pages (NUST, ETEA, PMDC) | **Partly live**: `merit-list-watch` every 2 days. HTML closing-merit tables are parsed and queued, but most merit lists are PDFs or images, so a newly published list is flagged for an admin to enter in **Merit editor**. |
| Fees, programmes offered, hostel, university websites | Each university's own site (no common format) | Admin-entered (Admin → Content, Annual refresh). Not scraped. |
| TEVTA / free IT courses | NAVTTC, TEVTA, DigiSkills | Static in `backend/src/data/tevtaAndItData.js`, served by `/api/tevta-it`. The website and app no longer bundle their own copies. Not scraped yet. |
| O/A-Level & foreign pathways (IBCC equivalence) | IBCC (ibcc.edu.pk) | Static in `backend/src/data/transnationalData.js`, served by `/api/transnational`. Not scraped yet. |
| Careers, degrees, NSCT syllabus, quizzes | NexStep editorial content | Editorial (not from a website). |
| Jobs | Admin web import / CSV ingest | Unchanged by this work. |

## How it works

- `sources.ts`: each source, its pages and refresh period.
- `parsers.ts`: pure HTML parsers. Tests: `npm run test:scrapers` (saved pages in `scripts/__fixtures__/scrapers`).
- `http.ts`: fetching. Reuses the web import's safe fetch (https only, allow-listed official domains,
  SSRF checks, robots.txt, 20 s timeout, 5 MB cap, `NexStepBot/1.0` User-Agent) and waits at least
  8 s between requests to the same site (`SCRAPER_MIN_GAP_MS`).
- `diff.ts`: new / changed / unchanged against published rows.
- `../services/liveData.service.ts` runs a source:
  1. logs the run in `scrape_runs`
  2. queues the changes in `web_imports` (origin `scheduled`)
  3. renews `retrieved_at` / `freshness_status` on unchanged rows
  4. stores the schedule and last error in `data_sources`
  - A failed run changes no published data and is retried after 6 h.
  - Rows not confirmed for 3 refresh periods become `STALE`.
  - Changes an admin turned down are not proposed again for 60 days unless they change.
- Scheduling:
  - **Long-running server** (`server.ts`): checks for due sources every 15 minutes.
  - **Vercel**: daily cron `GET /api/cron/live-data`, which needs the `CRON_SECRET` env var and runs one due source per call.
  - **Command line**: `npm run data:live:run -- --all`.
  - `LIVE_SCRAPING=off` turns scheduled scraping off.
- Admin: **Web import → Automatic sources** shows each source's last check and has a "Check now" button.
  **Web import → Entry test dates** lets an admin enter dates from the official notice for tests whose sites can't be read automatically. Entering them marks the dates confirmed and stamps the source link.
- Public: `GET /api/live-data/status`. Each university, scholarship and entry test carries
  `sourcePageUrl`/`sourceUrl`, `retrievedAt` and `freshnessStatus`, which the website and app show as
  "Source: … · Checked …".
