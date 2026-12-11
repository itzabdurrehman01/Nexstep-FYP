/**
 * backend/src/services/scheduler.ts
 *
 * Restart-safe scheduler for the live-data scrapers (src/scrapers/sources.ts).
 * The schedule lives in the database (data_sources.next_sync_at), so a restart neither skips nor
 * repeats runs, and pg advisory locks keep two server instances from running the same source.
 *
 * Each run compares the official site with what NexStep publishes: new items, changed items, items the
 * site no longer lists (removed after two runs in a row) and items listed again. Every item goes through
 * the fake-data check (src/ml/fraudCheck.ts). Sources marked autoPublish (NJP jobs, DigiSkills courses)
 * publish clean changes at once; everything else, and anything flagged, waits for an admin in
 * Admin → Web import. A failed run is logged (scrape_runs, data_sources.last_error), leaves the
 * published data untouched and is retried six hours later.
 *
 * On a long-running server (npm run dev / start) this polls every 15 minutes. On Vercel, where there
 * is no long-running process, the daily cron in vercel.json calls /api/cron/live-data instead.
 * Set LIVE_SCRAPING=off to stop all scheduled scraping.
 */
import { rescanPublished, runDueLiveSources } from './liveData.service.js';

let running = false;

export async function processPendingScheduledSyncs(_pool?: unknown) {
  if (running) return;
  running = true;
  try {
    const results = await runDueLiveSources();
    // Items added by hand or before the fake-data check existed get checked too.
    const scan = await rescanPublished({ limit: 300 }).catch((e) => { console.warn('[live-data] rescan', e?.message); return null as Awaited<ReturnType<typeof rescanPublished>> | null; });
    if (scan) for (const [t, v] of Object.entries(scan)) if (v.fake || v.suspicious) console.log(`[live-data] ${t}: ${v.fake} fake, ${v.suspicious} suspicious of ${v.checked} checked`);
    for (const r of results) {
      if (r.status === 'FAILED') console.warn(`[live-data] ${r.slug}: failed — ${r.error}`);
      else console.log(`[live-data] ${r.slug}: ${r.status} (${r.recordsFound} read, ${r.unchanged} unchanged, ${r.queued} queued for review)`);
    }
  } catch (err: any) {
    console.error('[live-data] scheduler check failed:', err?.message);
  } finally {
    running = false;
  }
}

export function startBackgroundScheduler(_pool?: unknown) {
  if (process.env.LIVE_SCRAPING === 'off') {
    console.log('[live-data] Scheduled scraping is off (LIVE_SCRAPING=off).');
    return;
  }
  console.log('[live-data] Scheduler started: official sources are checked when due (every 15 minutes).');
  // Give the server a minute to settle before the first network-heavy check.
  setTimeout(() => { void processPendingScheduledSyncs(); }, 60_000).unref?.();
  setInterval(() => { void processPendingScheduledSyncs(); }, 15 * 60 * 1000).unref?.();
}
