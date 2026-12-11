/**
 * Voice career counselor — the mobile version of the website's tabs/VoiceAssistantTab.jsx:
 * the hero card, then the shared NexStep AI Voice Assistant.
 */
import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { Mic, Volume2 } from 'lucide-react-native';
import { useTheme } from '../../context/ThemeContext';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import { FontSize, FontWeight, Radius, Spacing, Fonts } from '../../utils/theme';
import { Card } from '../../components/Card';
import { VoiceAssistant } from '../../components/VoiceAssistant';
import { fetchProfile } from '../../api/careers';

export function VoiceAssistantScreen() {
  const { dark, colors: c } = useTheme();
  const { language } = useLanguage();
  const { user } = useAuth();
  const [profile, setProfile] = useState<any>(null);
  useEffect(() => { fetchProfile().then(setProfile).catch(() => {}); }, []);

  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.bg }} contentContainerStyle={styles.content}>
      <Card dark={dark} elevated style={styles.card}>
        <View style={{ flexDirection: 'row', gap: Spacing.md, alignItems: 'flex-start' }}>
          <View style={styles.heroIcon}><Mic size={28} color="#020617" strokeWidth={2.25} /></View>
          <View style={{ flex: 1, gap: 6 }}>
            <View style={styles.pill}>
              <Volume2 size={13} color="#0284c7" />
              <Text style={{ color: '#0284c7', fontSize: 11, fontWeight: FontWeight.bold }}>NexStep Voice AI • Device Speech</Text>
            </View>
            <Text style={{ color: c.text, fontFamily: Fonts.display, fontSize: FontSize['2xl'], fontWeight: FontWeight.extrabold }}>Voice Career Counselor</Text>
            <Text style={{ color: c.muted, fontSize: FontSize.sm, lineHeight: 20 }}>
              Speak naturally in English or Urdu — get live spoken guidance for degree choices, merit cutoffs, scholarships, and job pathways in Pakistan.
            </Text>
          </View>
        </View>
      </Card>
      <VoiceAssistant profile={profile ?? {}} name={user?.name?.trim() || `${user?.firstName || ''} ${user?.lastName || ''}`.trim() || undefined} lang={language === 'ur' ? 'ur' : 'en'} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.lg, paddingBottom: 60, gap: Spacing.lg },
  card: { padding: Spacing.lg, borderRadius: Radius['2xl'] },
  heroIcon: { width: 56, height: 56, borderRadius: Radius['2xl'], backgroundColor: '#38bdf8', alignItems: 'center', justifyContent: 'center' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: 'rgba(14,165,233,0.1)', borderWidth: 1, borderColor: 'rgba(14,165,233,0.2)' },
});
