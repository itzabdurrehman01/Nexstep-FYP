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
| Government jobs | [National Jobs Portal — live jobs](https://www.njp.gov.pk/jobs/live), all pages | **Live, automatic**: `njp-government-jobs`, daily. Clean jobs publish at once; jobs the portal stops listing or whose closing date passes are taken down |
| PEEF scholarships | [peef.org.pk/scholarships](https://www.peef.org.pk/scholarships) | **Live**: `peef-scholarships`, weekly, reviewed |
| Free online courses | [DigiSkills.pk](https://digiskills.pk/) | **Live, automatic**: `digiskills-courses`, weekly (new and changed courses publish; removals are reviewed) |
| Provincial government posts (KP) | [KPPSC advertisement](https://www.kppsc.gov.pk/advertisement) | **Live, automatic**: `kppsc-jobs`, every 2 days. One job per post (department, BPS, vacancies, qualification, age, last date). The fee paragraph is not copied |
| Provincial government posts (Sindh) | [SPSC advertisements](https://spsc.gov.pk/advertisement.php) | **Live, automatic**: `spsc-jobs`, every 2 days. One entry per open advertisement (posts are listed in its PDF), with the closing date |
| Federal government posts | [FPSC jobs](https://www.fpsc.gov.pk/Jobs?section=GR) | **Live, automatic**: `fpsc-jobs`, every 2 days. One entry per consolidated advertisement, linking its PDF |
| Vocational and skills courses | [NAVTTC CBT](https://navttc.gov.pk/cbt-courses/) and [conventional courses](https://navttc.gov.pk/conventional-courses/) | **Live, automatic**: `navttc-courses`, every 2 weeks. About 800 courses with sector and level or length; no price is invented ("See provider") |
| Not read | PPSC (robots.txt disallows), INDUS Tech Connect (robots.txt and content signals reserve its listings; NexStep links to it instead), PSEB (redirects off the official domain), NTS (pages are images) | — |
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

## Added, changed, removed

Every run compares the official list with what NexStep publishes, for universities, scholarships, jobs and courses:

| On the official site | What NexStep does |
|---|---|
| New item | `create` |
| Item changed | `update` (only fields the site states; a missing field never clears ours) |
| Item gone | `missing_count` +1 per run. After **two runs in a row** → `remove` (soft delete: `is_active = false`, `delisted_at`; nothing is deleted). An NJP job whose closing date has passed is removed at once. |
| Removed item listed again | `restore` |
| More than 30% (min. 5) gone at once | Nothing is removed. The page layout probably changed, so an admin is told. |

`autoPublish` per source decides what applies without review, and only when the fake-data check says "clean".
Everything applied automatically is logged as an `AUTO_APPLIED` entry in the web import history. `LIVE_AUTO_PUBLISH=off` sends everything to review.
Students only see rows that are active, not blocked as fake, and (jobs) not past their closing date (`publicRowFilter`).

## Fake-data check (`src/ml/`)

- **Scam rules** (`fraudRules.ts`) for Pakistan:
  - Hard (always block): fees via JazzCash/Easypaisa, money for a job/scholarship, CNIC/bank/OTP requests.
  - Soft: "no test" government jobs, WhatsApp-only applications, easy daily earnings, a government claim with a Gmail address or a non-official link.
- **Fake-job model** (`fakeJobModel.ts`, trained by `ml/src/fraud/train_fake_jobs.py`): TF-IDF + logistic regression.
  - Trained on EMSCAD (17,879 ads) plus real NJP ads for Pakistani context.
  - Hold-out: F1 0.90 and average precision 0.93, against 0.18 for keyword rules. 0 false alarms on 32 held-out NJP ads.
  - Report: `ml/reports/fake_job_model.md`. Re-train: `npm run ml:collect-njp`, then `D:/FYP/.venv-py312/Scripts/python.exe ml/src/fraud/train_fake_jobs.py`.
  - Per the ML guardrails it is **PENDING** until an admin approves it (Admin → Web import → AI fake-job detector); until then it only marks jobs "suspicious".
  - It never blocks jobs from official portals on its own.
- **Universities**: must be on HEC's recognised list. The HEC scraper keeps a copy in `official_registry`.
- **Where it runs**:
  - Every save path: admin Content form, web import, scrapers.
  - Published content, re-checked in the background.
  - "Fake" items are hidden and listed under **Flagged content**, where an admin can clear them or take them down.
