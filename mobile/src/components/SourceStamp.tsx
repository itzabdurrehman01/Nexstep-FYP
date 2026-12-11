/**
 * Where a piece of data comes from and when NexStep last checked it ("Source: hec.gov.pk · Checked 3 Dec 2026").
 * The mobile twin of the website's components/common/SourceStamp.jsx.
 */
import React from 'react';
import { Linking, Text } from 'react-native';
import { FontSize } from '../utils/theme';

/** "19 Nov 2026" from an ISO date or timestamp; '' when missing. */
export function formatDay(value?: string | null): string {
  if (!value) return '';
  const d = new Date(String(value).length === 10 ? `${value}T00:00:00` : value);
  if (Number.isNaN(d.getTime())) return '';
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
}

const hostOf = (url?: string | null) => {
  const m = String(url || '').match(/^https?:\/\/([^/?#]+)/i);
  return m ? m[1].replace(/^www\./, '') : '';
};

export function SourceStamp({ sourceUrl, retrievedAt, verificationStatus, freshnessStatus, color }: {
  sourceUrl?: string | null; retrievedAt?: string | null; verificationStatus?: string | null; freshnessStatus?: string | null; color: string;
}) {
  const host = hostOf(sourceUrl);
  const checked = formatDay(retrievedAt);
  if (!host && !checked) return null;
  const warn = freshnessStatus === 'STALE' ? 'may be out of date' : verificationStatus === 'EDITORIAL' || verificationStatus === 'UNVERIFIED' ? 'dates not yet confirmed' : '';
  return (
    <Text style={{ color, fontSize: FontSize.xs, marginTop: 4 }}>
      {host ? (
        <Text style={{ color: '#0d6349' }} onPress={() => { if (sourceUrl) void Linking.openURL(sourceUrl); }} accessibilityRole="link">Source: {host}</Text>
      ) : null}
      {checked ? `${host ? ' · ' : ''}Checked ${checked}` : ''}
      {warn ? <Text style={{ color: '#a96c15' }}>{` · ${warn}`}</Text> : null}
    </Text>
  );
}
