/**
 * Keeps pages in step with the student's data without a manual refresh.
 * Any successful save through window.fetch announces DATA_CHANGED; pages that
 * show profile-derived numbers (readiness ring, skills, progress) use
 * useLiveRefresh to reload on that signal, when the tab becomes visible again,
 * and on a slow poll so edits made in the mobile app show up too.
 */
import { useEffect, useRef } from 'react';

export const DATA_CHANGED = 'nexstep:data-changed';

/** POSTs that only compute or read something; they do not change saved data. */
const READ_ONLY_POST = /\/api\/(chat|ai|translate|calculate-fsc|recommendations|merit-cutoffs\/calculator|scholarships\/match|auth\/check-gmail|career-ai\/(chat|explain))/;

export function isDataChangingRequest(method, url) {
  const m = String(method || 'GET').toUpperCase();
  if (m === 'GET' || m === 'HEAD' || m === 'OPTIONS') return false;
  return !READ_ONLY_POST.test(String(url || ''));
}

export function notifyDataChanged() {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(DATA_CHANGED));
}

/**
 * Calls load() whenever saved data changes, the tab becomes visible, or every
 * pollMs while the tab is visible. Bursts of saves are coalesced into one reload.
 */
export function useLiveRefresh(load, pollMs = 20000) {
  const loadRef = useRef(load);
  useEffect(() => { loadRef.current = load; }, [load]);

  useEffect(() => {
    let timer = null;
    const schedule = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => { timer = null; loadRef.current?.(); }, 300);
    };
    const onVisible = () => { if (document.visibilityState === 'visible') schedule(); };
    window.addEventListener(DATA_CHANGED, schedule);
    document.addEventListener('visibilitychange', onVisible);
    const poll = setInterval(() => { if (document.visibilityState === 'visible') loadRef.current?.(); }, pollMs);
    return () => {
      window.removeEventListener(DATA_CHANGED, schedule);
      document.removeEventListener('visibilitychange', onVisible);
      clearInterval(poll);
      if (timer) clearTimeout(timer);
    };
  }, [pollMs]);
}
