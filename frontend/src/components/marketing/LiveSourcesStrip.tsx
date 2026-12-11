import { useEffect, useState } from 'react';

interface Source { slug: string; name: string; publisher: string; officialUrl: string; lastSuccessAt: string | null; lastCheckedAt: string | null }

/** Shown before the API answers (or if it is offline): the same official sources, without times. */
const FALLBACK: Source[] = [
  { slug: 'hec', name: 'HEC recognised universities', publisher: 'HEC', officialUrl: 'https://www.hec.gov.pk/english/universities/pages/recognised.aspx', lastSuccessAt: null, lastCheckedAt: null },
  { slug: 'njp', name: 'Government jobs', publisher: 'National Jobs Portal', officialUrl: 'https://www.njp.gov.pk/jobs/live', lastSuccessAt: null, lastCheckedAt: null },
  { slug: 'hec-sch', name: 'HEC scholarships', publisher: 'HEC', officialUrl: 'https://www.hec.gov.pk/english/scholarshipsgrants/Pages/default.aspx', lastSuccessAt: null, lastCheckedAt: null },
  { slug: 'peef', name: 'PEEF scholarships', publisher: 'PEEF', officialUrl: 'https://www.peef.org.pk/scholarships', lastSuccessAt: null, lastCheckedAt: null },
  { slug: 'tests', name: 'Entry test dates', publisher: 'NUST · PMDC · NTS', officialUrl: 'https://ugadmissions.nust.edu.pk/', lastSuccessAt: null, lastCheckedAt: null },
  { slug: 'ds', name: 'Free courses', publisher: 'DigiSkills.pk', officialUrl: 'https://digiskills.pk/', lastSuccessAt: null, lastCheckedAt: null },
];

function ago(iso: string | null): string {
  if (!iso) return 'read from the official site';
  const mins = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (mins < 60) return `checked ${mins} min ago`;
  const h = Math.round(mins / 60);
  if (h < 48) return `checked ${h} h ago`;
  return `checked ${Math.round(h / 24)} days ago`;
}

/** A slow ticker of the official sites NexStep reads, with when each was last checked. */
export function LiveSourcesStrip() {
  const [sources, setSources] = useState<Source[]>(FALLBACK);
  useEffect(() => {
    let alive = true;
    fetch('/api/live-data/status')
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => { if (alive && Array.isArray(d?.data) && d.data.length) setSources(d.data); })
      .catch(() => {});
    return () => { alive = false; };
  }, []);
  const items = [...sources, ...sources]; // doubled for a seamless loop
  return (
    <section className="lp2-live" aria-label="Official sources NexStep reads">
      <div className="lp2-live-inner">
        <span className="lp2-live-tag"><span className="lp2-pulse" aria-hidden="true" /> Live data</span>
        <div style={{ overflow: 'hidden', flex: 1 }}>
          <div className="lp2-marquee">
            {items.map((s, i) => (
              <a key={`${s.slug}-${i}`} href={s.officialUrl} target="_blank" rel="noopener noreferrer" aria-hidden={i >= sources.length ? true : undefined} tabIndex={i >= sources.length ? -1 : undefined}>
                <b>{s.name}</b><small>{s.publisher} · {ago(s.lastSuccessAt ?? s.lastCheckedAt)}</small>
              </a>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
