import React from 'react';
import { ExternalLink } from 'lucide-react';

/** "19 Nov 2026" from an ISO date or timestamp; '' when missing. */
export function formatDay(value) {
  if (!value) return '';
  const d = new Date(String(value).length === 10 ? `${value}T00:00:00` : value);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

const hostOf = (url) => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; } };

/**
 * Where a piece of data comes from and when NexStep last checked it:
 * "Source: hec.gov.pk · Checked 3 Dec 2026". Stale or unverified data says so.
 */
export function SourceStamp({ sourceUrl, retrievedAt, verificationStatus, freshnessStatus, className = '' }) {
  const host = hostOf(sourceUrl);
  const checked = formatDay(retrievedAt);
  if (!host && !checked) return null;
  const warn = freshnessStatus === 'STALE' ? 'may be out of date' : verificationStatus === 'EDITORIAL' || verificationStatus === 'UNVERIFIED' ? 'dates not yet confirmed' : '';
  return (
    <p className={`text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-1.5 ${className}`}>
      {host && (
        <a href={sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-0.5 hover:underline text-emerald-700 dark:text-emerald-400" onClick={(e) => e.stopPropagation()}>
          Source: {host}<ExternalLink className="w-3 h-3" />
        </a>
      )}
      {checked && <span>{host ? '· ' : ''}Checked {checked}</span>}
      {warn && <span className="text-amber-700 dark:text-amber-400">· {warn}</span>}
    </p>
  );
}

export default SourceStamp;
