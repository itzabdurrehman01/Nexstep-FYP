/**
 * Keeps screens in step with the student's data without a manual refresh.
 * Any successful save through apiClient calls notifyDataChanged(); screens
 * that show profile-derived numbers (readiness ring, skills, progress) use
 * useLiveRefresh to reload on that signal, when the app returns to the
 * foreground, and on a slow poll so edits made on the website show up too.
 */
import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';

type Listener = () => void;
const listeners = new Set<Listener>();

export function notifyDataChanged() {
  listeners.forEach((listener) => {
    try { listener(); } catch { /* a broken listener must not stop the others */ }
  });
}

export function onDataChanged(listener: Listener) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

/** POSTs that only compute or read something; they do not change saved data. */
const READ_ONLY_POST = /\/api\/(chat|ai|translate|calculate-fsc|recommendations|merit-cutoffs\/calculator|scholarships\/match|auth\/check-gmail|career-ai\/(chat|explain))/;

export function isDataChangingRequest(method?: string, url?: string) {
  const m = String(method || 'get').toUpperCase();
  if (m === 'GET' || m === 'HEAD' || m === 'OPTIONS') return false;
  return !READ_ONLY_POST.test(String(url || ''));
}

/**
 * Calls load() whenever saved data changes, the app comes back to the
 * foreground, or every pollMs while the screen is open. Calls are coalesced so
 * a burst of saves causes one reload.
 */
export function useLiveRefresh(load: () => unknown, pollMs = 20000) {
  const loadRef = useRef(load);
  useEffect(() => { loadRef.current = load; }, [load]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const schedule = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => { timer = null; void loadRef.current(); }, 300);
    };
    const offData = onDataChanged(schedule);
    const appState = AppState.addEventListener('change', (state) => { if (state === 'active') schedule(); });
    const poll = setInterval(() => { if (AppState.currentState === 'active') void loadRef.current(); }, pollMs);
    return () => {
      offData();
      appState.remove();
      clearInterval(poll);
      if (timer) clearTimeout(timer);
    };
  }, [pollMs]);
}
