import React from 'react';
import { Route as RouteIcon } from 'lucide-react';

/** How a student gets from their group to a career (backend: src/services/streamRoutes.ts). */
const KIND = {
  direct: { label: 'Your group fits', cls: 'is-direct' },
  via: { label: 'On track', cls: 'is-direct' },
  open: { label: 'Open to any group', cls: 'is-direct' },
  bridge: { label: 'Reachable with a bridge', cls: 'is-bridge' },
  switch: { label: 'Long route', cls: 'is-switch' },
};

export function RouteNote({ route, compact = false }) {
  if (!route) return null;
  const k = KIND[route.kind] || KIND.bridge;
  if (compact) return <span className={`route-chip ${k.cls}`}><RouteIcon className="w-3 h-3" aria-hidden="true" />{k.label}</span>;
  return (
    <div className={`route-note ${k.cls}`}>
      <p className="route-note-head"><RouteIcon className="w-4 h-4" aria-hidden="true" /><b>Your route</b><span className={`route-chip ${k.cls}`}>{k.label}</span></p>
      <p className="route-note-summary">{route.summary}</p>
      {route.steps?.length > 0 && (
        <ol className="route-note-steps">{route.steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
      )}
    </div>
  );
}

export default RouteNote;
