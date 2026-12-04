/**
 * The filled part of a percentage bar. It animates to each new value so live
 * updates (skills added, milestones done) are visible as movement.
 */
import React, { useEffect } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

export function AnimatedBarFill({ pct, style }: { pct: number; style?: StyleProp<ViewStyle> }) {
  const width = useSharedValue(0);
  useEffect(() => {
    width.value = withTiming(Math.max(0, Math.min(100, pct || 0)), { duration: 700, easing: Easing.out(Easing.cubic) });
  }, [pct, width]);
  const animated = useAnimatedStyle(() => ({ width: `${width.value}%` }));
  return <Animated.View style={[style, animated]} />;
}
