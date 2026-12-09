/**
 * Runs the live-data scrapers once from the command line.
 *   npm run data:live:run                 every source that is due
 *   npm run data:live:run -- --all        every source now
 *   npm run data:live:run -- hec-scholarships
 * Changes still go to the admin review queue (Admin → Web import); nothing is published directly.
 */
import '../src/preloadEnv.js';
import { pool } from '../src/routes/db.js';
import { runDueLiveSources, runLiveSource } from '../src/services/liveData.service.js';
import { LIVE_SOURCES } from '../src/scrapers/sources.js';

async function main() {
  const args = process.argv.slice(2);
  const slugs = args.includes('--all') ? LIVE_SOURCES.map((s) => s.slug) : args.filter((a) => !a.startsWith('--'));
  const results = slugs.length ? [] as Awaited<ReturnType<typeof runLiveSource>>[] : await runDueLiveSources();
  for (const slug of slugs) results.push(await runLiveSource(slug, 'admin', 'cli'));
  for (const r of results) console.log(`${r.slug}: ${r.status} — ${r.recordsFound} read, ${r.unchanged} unchanged, ${r.queued} queued${r.error ? ` — ${r.error}` : ''}`);
  if (!results.length) console.log('No source is due. Use --all to run them anyway.');
}

main().catch((e) => { console.error(e); process.exitCode = 1; }).finally(() => pool.end());
