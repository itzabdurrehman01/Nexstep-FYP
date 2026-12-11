/**
 * Plan helpers — same as the website's premium/premium.jsx:
 * usePlan (reads /api/payments/me), PlanBadge and UpgradeCard.
 */
import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { ArrowRight, Crown, Lock } from 'lucide-react-native';
import { apiClient } from '../api/client';
import { useTheme } from '../context/ThemeContext';
import { FontSize, FontWeight, Radius, Spacing } from '../utils/theme';

export type Plan = { tier: string; planName?: string } | null;

export function usePlan() {
  const [plan, setPlan] = useState<Plan>(null);
  const reload = useCallback(async () => {
    try {
      const { data } = await apiClient.get('/api/payments/me');
      setPlan(data?.data || { tier: 'free', planName: 'Free' });
    } catch { setPlan({ tier: 'free', planName: 'Free' }); }
  }, []);
  useEffect(() => { void reload(); }, [reload]);
  return { plan, isPremium: plan?.tier === 'premium', reload };
}

export function PlanBadge({ plan }: { plan: Plan }) {
  const { dark, colors: c } = useTheme();
  if (!plan) return null;
  const premium = plan.tier === 'premium';
  return (
    <View style={[styles.badge, { backgroundColor: premium ? (dark ? 'rgba(245,158,11,0.15)' : '#fcf6ea') : c.surface2 }]}>
      {premium && <Crown size={13} color="#a96c15" />}
      <Text style={{ fontSize: FontSize.xs, fontWeight: FontWeight.medium, color: premium ? '#855413' : c.muted }}>{premium ? 'Premium' : 'Free plan'}</Text>
    </View>
  );
}

/** Box shown where a Premium feature would be. */
export function UpgradeCard({ title, text, onUpgrade }: { title: string; text?: string; onUpgrade?: () => void }) {
  const { dark, colors: c } = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: dark ? 'rgba(245,158,11,0.08)' : '#fcf6ea', borderColor: dark ? 'rgba(245,158,11,0.35)' : '#fde68a' }]}>
      <View style={{ flexDirection: 'row', gap: Spacing.md }}>
        <View style={styles.lock}><Lock size={18} color="#a96c15" /></View>
        <View style={{ flex: 1 }}>
          <Text style={{ color: c.text, fontWeight: FontWeight.semibold, fontSize: FontSize.sm }}>{title}</Text>
          {!!text && <Text style={{ color: c.muted, fontSize: FontSize.sm, marginTop: 2 }}>{text}</Text>}
        </View>
      </View>
      {onUpgrade && (
        <TouchableOpacity onPress={onUpgrade} style={styles.btn} accessibilityRole="button">
          <Crown size={15} color="#fff" /><Text style={{ color: '#fff', fontWeight: FontWeight.semibold, fontSize: FontSize.sm }}>See Premium</Text><ArrowRight size={15} color="#fff" />
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { flexDirection: 'row', alignItems: 'center', gap: 5, height: 28, paddingHorizontal: 10, borderRadius: Radius.lg },
  card:  { borderWidth: 1, borderRadius: Radius['2xl'], padding: Spacing.lg, gap: Spacing.md },
  lock:  { width: 40, height: 40, borderRadius: Radius.lg, backgroundColor: '#f8e9c9', alignItems: 'center', justifyContent: 'center' },
  btn:   { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, height: 40, borderRadius: Radius.lg, backgroundColor: '#e3a03a' },
});
