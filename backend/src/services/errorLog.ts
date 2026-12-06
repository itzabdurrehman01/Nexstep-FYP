/**
 * Built-in error tracking. Every server error printed with console.error, and
 * every crash reported by the website's error boundary, is stored in the
 * error_logs table so admins can see problems in the admin portal without an
 * outside service. Kept small on purpose: messages are trimmed, at most 60 rows
 * are written a minute, and rows older than 30 days are removed.
 */
import { pool } from '../routes/db.js';

const originalError = console.error.bind(console);
const MAX_PER_MINUTE = 60;
let windowStart = Date.now();
let writtenThisWindow = 0;
let ready = false;

export async function ensureErrorLogSchema(): Promise<void> {
  await pool.query(`CREATE TABLE IF NOT EXISTS error_logs (
    id BIGSERIAL PRIMARY KEY,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    source VARCHAR(20) NOT NULL,
    message TEXT NOT NULL,
    path VARCHAR(300)
  )`);
  await pool.query(`CREATE INDEX IF NOT EXISTS idx_error_logs_created ON error_logs (created_at DESC)`);
  await pool.query(`DELETE FROM error_logs WHERE created_at < NOW() - INTERVAL '30 days'`);
  ready = true;
}

function describe(value: unknown): string {
  if (value instanceof Error) return value.message;
  if (typeof value === 'string') return value;
  try { return JSON.stringify(value); } catch { return String(value); }
}

/** Stores one error. Never throws and never logs through console.error, so it cannot loop. */
export function recordError(source: 'server' | 'client', message: string, path?: string | null): void {
  if (!ready || !message) return;
  const now = Date.now();
  if (now - windowStart > 60_000) { windowStart = now; writtenThisWindow = 0; }
  if (writtenThisWindow >= MAX_PER_MINUTE) return;
  writtenThisWindow++;
  pool.query(`INSERT INTO error_logs (source, message, path) VALUES ($1, $2, $3)`,
    [source, message.slice(0, 2000), path ? String(path).slice(0, 300) : null])
    .catch((e) => originalError('[errorLog] could not store error:', e?.message));
}

/** Makes every console.error call also go to error_logs. */
export function installErrorCapture(): void {
  console.error = (...args: unknown[]) => {
    originalError(...args);
    recordError('server', args.map(describe).join(' '));
  };
}
