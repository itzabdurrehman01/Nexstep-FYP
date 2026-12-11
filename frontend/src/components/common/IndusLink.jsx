import React from 'react';
import { ExternalLink } from 'lucide-react';

/**
 * A link to the same kind of listing on INDUS Tech Connect, PSEB's national IT talent platform.
 * NexStep links to it rather than copying it: the site reserves its listings for reference use.
 */
const PORTAL = 'https://portal.industechconnect.pk/guest';
const SECTIONS = {
  jobs: { path: 'jobs', label: 'IT jobs and internships' },
  courses: { path: 'courses', label: 'IT trainings and bootcamps' },
  scholarships: { path: 'scholarships', label: 'IT scholarships' },
};

export function IndusLink({ section }) {
  const s = SECTIONS[section];
  if (!s) return null;
  return (
    <a href={`${PORTAL}/${s.path}`} target="_blank" rel="noopener noreferrer"
      className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--ns-primary-700)] dark:text-[var(--ns-primary-300)] hover:underline">
      More {s.label} on INDUS Tech Connect (PSEB) <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
    </a>
  );
}

export default IndusLink;
