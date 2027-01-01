import React from 'react';
import { TouchableOpacity, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { tokens } from '../theme/tokens';

export type ToggleProps = {
  /** Legacy controlled value */
  value?: boolean;
  /** Legacy change handler */
  onChange?: (value: boolean) => void;
  /** BoardUI-style alias */
  isSelected?: boolean;
  onValueChange?: (value: boolean) => void;
  label?: string;
  accessibilityLabel?: string;
  disabled?: boolean;
  isDisabled?: boolean;
  size?: 'md' | 'sm';
};

export const Toggle = ({
  value,
  onChange,
  isSelected,
  onValueChange,
  label,
  accessibilityLabel,
  disabled,
  isDisabled,
  size = 'md',
}: ToggleProps) => {
  const selected = Boolean(isSelected ?? value);
  const isToggleDisabled = Boolean(disabled || isDisabled);
  const dims = size === 'sm'
    ? { trackW: 36, trackH: 20, thumb: 14, pad: 3, travel: 16 }
    : { trackW: 44, trackH: 24, thumb: 18, pad: 3, travel: 20 };
  const x = useSharedValue(selected ? dims.travel : 0);

  React.useEffect(() => {
    x.value = withTiming(selected ? dims.travel : 0, { duration: tokens.motion.duration });
  }, [selected, dims.travel, x]);

  const thumbStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }],
  }));

  const handlePress = () => {
    if (isToggleDisabled) return;
    const next = !selected;
    onChange?.(next);
    onValueChange?.(next);
  };

  return (
    <TouchableOpacity
      onPress={handlePress}
      disabled={isToggleDisabled}
      accessibilityRole="switch"
      accessibilityLabel={accessibilityLabel || label}
      accessibilityState={{ checked: selected, disabled: isToggleDisabled }}
      activeOpacity={tokens.motion.pressOpacity}
      style={[styles.container, isToggleDisabled && styles.disabled]}
    >
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <Text style={styles.stateText}>{selected ? 'On' : 'Off'}</Text>
      <View
        style={[
          styles.track,
          { width: dims.trackW, height: dims.trackH, borderRadius: dims.trackH / 2, padding: dims.pad },
          selected ? styles.trackOn : styles.trackOff,
        ]}
      >
        <Animated.View style={[styles.thumb, { width: dims.thumb, height: dims.thumb, borderRadius: dims.thumb / 2 }, thumbStyle]} />
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    minWidth: tokens.size.touchMin,
    minHeight: tokens.size.touchMin,
    paddingVertical: 8,
    paddingHorizontal: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space.sm,
  },
  label: { flex: 1, color: tokens.color.textPrimary, fontSize: tokens.font.body.size, lineHeight: tokens.font.body.lineHeight },
  stateText: { color: tokens.color.textSecondary, fontSize: tokens.font.caption.size, lineHeight: tokens.font.caption.lineHeight, minWidth: 24, textAlign: 'right' },
  track: {
    justifyContent: 'center',
    borderWidth: 1,
  },
  trackOn: {
    backgroundColor: tokens.color.accent,
    borderColor: tokens.color.accent,
  },
  trackOff: {
    backgroundColor: tokens.color.bgControlOff,
    borderColor: tokens.color.borderStrong,
  },
  thumb: {
    backgroundColor: tokens.color.bgPrimary,
    shadowColor: tokens.color.textPrimary,
    shadowOpacity: 0.18,
    shadowRadius: 2,
    shadowOffset: { width: 0, height: 1 },
    elevation: 2,
  },
  disabled: { opacity: tokens.opacity.disabled },
});
