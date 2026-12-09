/**
 * Polite page fetching for the scheduled scrapers.
 * Reuses the admin web import's safe fetch (https only, allow-listed official sites, SSRF checks on
 * every redirect, robots.txt, 20 s timeout, 5 MB cap, HTML/text only, generic NexStepBot User-Agent)
 * and adds a per-site gap between requests plus a per-run cache so one page is read once per run.
 */
import { safeFetch } from '../routes/webImport.routes.js';

/** Minimum time between two requests to the same site. */
const MIN_GAP_MS = Math.max(2000, Number(process.env.SCRAPER_MIN_GAP_MS) || 8000);
const lastHit = new Map<string, number>();

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export interface FetchedPage { url: string; html: string; fetchedAt: Date }
export type PageFetcher = (url: string) => Promise<FetchedPage>;

/** A fetcher for one run: pages are cached, and each site is asked at most once every MIN_GAP_MS. */
export function createRunFetcher(): PageFetcher & { pagesFetched: () => number } {
  const cache = new Map<string, Promise<FetchedPage>>();
  const fetcher = (async (raw: string) => {
    if (!cache.has(raw)) {
      cache.set(raw, (async () => {
        const host = new URL(raw).hostname.replace(/^www\./, '');
        const wait = (lastHit.get(host) ?? 0) + MIN_GAP_MS - Date.now();
        if (wait > 0) await sleep(wait);
        lastHit.set(host, Date.now());
        const { url, html } = await safeFetch(raw);
        return { url: url.toString(), html, fetchedAt: new Date() };
      })());
    }
    return cache.get(raw)!;
  }) as PageFetcher & { pagesFetched: () => number };
  fetcher.pagesFetched = () => cache.size;
  return fetcher;
}
