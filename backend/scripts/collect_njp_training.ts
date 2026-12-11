/**
 * Collects the live government job ads on the National Jobs Portal (njp.gov.pk) as legitimate examples
 * for the fake-job detector's Pakistani domain adaptation (ml/src/fraud/train_fake_jobs.py).
 * Polite: robots.txt and the allow-list are checked by the shared fetcher, one page every 8 s.
 *   npm run ml:collect-njp      → ml/datasets/raw/njp/njp_live_jobs.jsonl (not committed)
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRunFetcher } from '../src/scrapers/http.js';
import { parseNjpJobs } from '../src/scrapers/parsers.js';

async function main() {
  const fetchPage = createRunFetcher();
  const out = new Map<string, any>();
  let url: string | null = 'https://www.njp.gov.pk/jobs/live';
  for (let page = 1; url && page <= 15; page += 1) {
    const { html, url: final } = await fetchPage(url);
    const { jobs, nextPage } = parseNjpJobs(html, final);
    for (const j of jobs) out.set(j.externalRef, j);
    console.log(`page ${page}: ${jobs.length} jobs (total ${out.size})`);
    url = jobs.length ? nextPage : null;
  }
  const dir = path.resolve('ml/datasets/raw/njp');
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, 'njp_live_jobs.jsonl');
  fs.writeFileSync(file, [...out.values()].map((j) => JSON.stringify({ ...j, collectedAt: new Date().toISOString() })).join('\n') + '\n');
  console.log(`Saved ${out.size} jobs to ${file}`);
}

main().catch((e) => { console.error(e?.message ?? e); process.exitCode = 1; });
