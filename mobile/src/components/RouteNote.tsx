/**
 * How a student gets from their group to a career — the mobile twin of the website's RouteNote.
 * Interest decides the ranking; the group is a route, not a wall.
 */
import React from 'react';
import { Text, View } from 'react-native';
import { FontSize, FontWeight, Radius, Spacing } from '../utils/theme';

const KIND: Record<string, { label: string; fg: string; bg: string; border: string }> = {
  direct: { label: 'Your group fits', fg: '#0d6349', bg: '#e6f4ee', border: '#bfe3d3' },
  via: { label: 'On track', fg: '#0d6349', bg: '#e6f4ee', border: '#bfe3d3' },
  open: { label: 'Open to any group', fg: '#0d6349', bg: '#e6f4ee', border: '#bfe3d3' },
  bridge: { label: 'Reachable with a bridge', fg: '#8a5714', bg: '#fbf0dc', border: '#f0cf93' },
  switch: { label: 'Long route', fg: '#a54a2e', bg: '#f8e6df', border: '#e8b9a8' },
};

export function RouteChip({ kind }: { kind?: string }) {
  const k = KIND[kind || ''] || KIND.bridge;
  return (
    <View style={{ alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, backgroundColor: k.bg }}>
      <Text style={{ color: k.fg, fontSize: 11, fontWeight: FontWeight.semibold }}>{k.label}</Text>
    </View>
  );
}

export function RouteNote({ route, textColor, mutedColor }: { route?: { kind: string; summary: string; steps?: string[] } | null; textColor: string; mutedColor: string }) {
  if (!route) return null;
  const k = KIND[route.kind] || KIND.bridge;
  return (
    <View style={{ borderWidth: 1, borderColor: k.border, borderRadius: Radius.lg, padding: Spacing.md, gap: 6 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Text style={{ color: textColor, fontWeight: FontWeight.bold, fontSize: FontSize.sm }}>Your route</Text>
        <RouteChip kind={route.kind} />
      </View>
      <Text style={{ color: textColor, fontSize: FontSize.sm, lineHeight: 20 }}>{route.summary}</Text>
      {(route.steps || []).map((s, i) => (
        <Text key={i} style={{ color: mutedColor, fontSize: FontSize.xs, lineHeight: 18 }}>{i + 1}. {s}</Text>
      ))}
    </View>
  );
}
