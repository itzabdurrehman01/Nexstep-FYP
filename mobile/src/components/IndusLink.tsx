/**
 * A link to the same kind of listing on INDUS Tech Connect, PSEB's national IT talent platform.
 * NexStep links to it rather than copying it: the site reserves its listings for reference use.
 * The mobile version of the website's common/IndusLink.jsx.
 */
import React from 'react';
import { Linking, Text, TouchableOpacity } from 'react-native';
import { ExternalLink } from 'lucide-react-native';
import { useTheme } from '../context/ThemeContext';
import { FontSize, FontWeight } from '../utils/theme';

const PORTAL = 'https://portal.industechconnect.pk/guest';
const SECTIONS = {
  jobs: { path: 'jobs', label: 'IT jobs and internships' },
  courses: { path: 'courses', label: 'IT trainings and bootcamps' },
  scholarships: { path: 'scholarships', label: 'IT scholarships' },
} as const;

export function IndusLink({ section }: { section: keyof typeof SECTIONS }) {
  const { colors: c } = useTheme();
  const s = SECTIONS[section];
  return (
    <TouchableOpacity onPress={() => Linking.openURL(`${PORTAL}/${s.path}`).catch(() => {})} accessibilityRole="link"
      style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 6 }}>
      <Text style={{ color: c.primary, fontWeight: FontWeight.bold, fontSize: FontSize.sm, flexShrink: 1 }}>More {s.label} on INDUS Tech Connect (PSEB)</Text>
      <ExternalLink size={14} color={c.primary} />
    </TouchableOpacity>
  );
}

export default IndusLink;
