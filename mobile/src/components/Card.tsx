import React from 'react';
import { View, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import { Spacing, Radius, getColors, Colors } from '../utils/theme';
import { useTheme } from '../context/ThemeContext';

interface Props {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  dark?: boolean;
  elevated?: boolean;
  glow?: boolean;
}

export function Card({ children, style, dark, elevated, glow }: Props) {
  const theme = useTheme();
  const isDark = dark ?? theme.dark;
  const c = isDark === theme.dark ? theme.colors : getColors(isDark);

  return (
    <View style={[
      styles.card,
      {
        backgroundColor: c.surface,
        // Flat paper cards with a hairline; "glow" is a marigold edge, "elevated" a soft lift.
        borderColor:     glow ? Colors.marigold : c.border,
        shadowColor:     '#12201a',
        shadowOpacity:   elevated ? (isDark ? 0.3 : 0.08) : 0,
        shadowRadius:    elevated ? 16 : 0,
        elevation:       elevated ? 2 : 0,
      },
      style,
    ]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius:  Radius['2xl'],
    borderWidth:   1,
    padding:       Spacing.xl,
    shadowOffset:  { width: 0, height: 6 },
  },
});
