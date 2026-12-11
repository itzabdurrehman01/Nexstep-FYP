/**
 * Career profiles and degrees come from the API (the database), never from files in the app.
 * One request per list while the app is open, shared by every screen that needs it.
 */
import { useEffect, useState } from 'react';
import { apiClient } from '../api/client';
import type { Career, Degree } from './degreeMatch';

const cache = new Map<string, Promise<any[]>>();
function load<T>(url: string): Promise<T[]> {
  if (!cache.has(url)) {
    cache.set(url, apiClient.get(url)
      .then((r) => (Array.isArray(r.data?.data) ? r.data.data : []))
      .catch((e) => { cache.delete(url); throw e; }));
  }
  return cache.get(url) as Promise<T[]>;
}

function useList<T>(url: string) {
  const [state, setState] = useState<{ data: T[]; loading: boolean; error: string }>({ data: [], loading: true, error: '' });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let alive = true;
    setState((s) => ({ ...s, loading: true, error: '' }));
    load<T>(url).then(
      (data) => { if (alive) setState({ data, loading: false, error: '' }); },
      () => { if (alive) setState({ data: [], loading: false, error: 'Could not load this list. Check your connection and try again.' }); },
    );
    return () => { alive = false; };
  }, [url, attempt]);
  return { ...state, retry: () => setAttempt((n) => n + 1) };
}

/** Career profiles (title, skills, salaries, comparison metrics, employability…). */
export const useCareers = () => useList<Career>('/api/catalog/careers');
/** Bachelor degrees with their field, eligibility, fees and fit. */
export const useDegrees = () => useList<Degree>('/api/degrees');
