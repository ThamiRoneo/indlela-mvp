import React from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { tokens } from '../theme/tokens';

type LegacySize = 'small' | 'large';
export type SpinnerSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | LegacySize;

export type SpinnerProps = {
  size?: SpinnerSize;
  color?: string;
  track?: boolean;
  style?: ViewStyle;
  accessibilityLabel?: string;
};

const sizeMap: Record<string, { box: number; border: number }> = {
  xs: { box: 14, border: 2 },
  sm: { box: 18, border: 2 },
  md: { box: 24, border: 2.5 },
  lg: { box: 32, border: 3 },
  xl: { box: 40, border: 3.5 },
  small: { box: 20, border: 2.5 },
  large: { box: 36, border: 3.5 },
};

export const Spinner = ({
  size = 'sm',
  color = tokens.color.accent,
  track = true,
  style,
  accessibilityLabel = 'Loading',
}: SpinnerProps) => {
  const s = sizeMap[size] ?? sizeMap.sm;
  const rotation = useSharedValue(0);

  React.useEffect(() => {
    rotation.value = withRepeat(
      withTiming(360, { duration: 900, easing: Easing.linear }),
      -1,
      false,
    );
  }, [rotation]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${rotation.value}deg` }],
  }));

  return (
    <View style={[styles.container, style]} accessibilityRole="progressbar" accessibilityLabel={accessibilityLabel}>
      <View
        style={[
          styles.track,
          {
            width: s.box,
            height: s.box,
            borderRadius: s.box / 2,
            borderWidth: s.border,
            borderColor: track ? tokens.color.borderSeparator : 'transparent',
          },
        ]}
      />
      <Animated.View
        style={[
          styles.arc,
          {
            width: s.box,
            height: s.box,
            borderRadius: s.box / 2,
            borderWidth: s.border,
            borderColor: 'transparent',
            borderTopColor: color,
            borderRightColor: color,
          },
          animatedStyle,
        ]}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: tokens.space.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  track: {
    position: 'absolute',
  },
  arc: {},
});
