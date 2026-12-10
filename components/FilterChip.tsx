import React from 'react';
import { TouchableOpacity, Text, View, StyleSheet } from 'react-native';
import { tokens } from '../theme/tokens';

type FilterChipProps = {
  selected: boolean;
  label: string;
  onPress: () => void;
  accessibilityLabel?: string;
};

export const FilterChip = ({ selected, label, onPress, accessibilityLabel }: FilterChipProps) => {
  return (
    <TouchableOpacity
      onPress={onPress}
      style={styles.touchTarget}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || label}
    >
      <View style={[styles.pill, selected && styles.selectedPill]}>
        <Text style={[styles.label, selected && styles.labelSelected]}>
          {label}
        </Text>
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  touchTarget: {
    minWidth: tokens.size.touchMin,
    minHeight: tokens.size.touchMin,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pill: {
    height: 32,
    minWidth: 48,
    paddingHorizontal: 12,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    textAlign: 'center',
    color: tokens.color.text,
  },
  labelSelected: {
    color: '#ffffff',
  },
  selectedPill: {
    backgroundColor: '#1a73e8',
  },
});
