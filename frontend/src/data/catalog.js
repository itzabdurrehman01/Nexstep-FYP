/**
 * Career profiles and degrees come from the API (the database), never from files in the app.
 * One request per list per page load, shared by every page that needs it.
 */
import { useEffect, useState } from 'react';

const cache = new Map();
function load(url) {
  if (!cache.has(url)) {
    cache.set(url, fetch(url)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((d) => (Array.isArray(d?.data) ? d.data : []))
      .catch((e) => { cache.delete(url); throw e; }));
  }
  return cache.get(url);
}

function useList(url) {
  const [state, setState] = useState({ data: [], loading: true, error: '' });
  useEffect(() => {
    let alive = true;
    load(url).then(
      (data) => { if (alive) setState({ data, loading: false, error: '' }); },
      () => { if (alive) setState({ data: [], loading: false, error: 'Could not load this list. Check your connection and try again.' }); },
    );
    return () => { alive = false; };
  }, [url]);
  return state;
}

/** The career list as a promise, for code outside render (empty when it cannot load). */
export const loadCareers = () => load('/api/catalog/careers').catch(() => []);

/** Career profiles (title, skills, salaries, roadmap, employability…). */
export const useCareers = () => useList('/api/catalog/careers');
/** Bachelor degrees with their field, eligibility, fees and fit. */
export const useDegrees = () => useList('/api/degrees');
