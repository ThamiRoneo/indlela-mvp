import React from 'react';
import { Image, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { tokens } from '../theme/tokens';

export type AvatarSize = 'xs' | 'sm' | 'md' | 'lg';
export type AvatarColor = 'neutral' | 'blue';

export type AvatarProps = {
  src?: string | null;
  alt?: string;
  initials?: string;
  size?: AvatarSize;
  color?: AvatarColor;
  style?: ViewStyle;
  accessibilityLabel?: string;
};

const sizeMap: Record<AvatarSize, { box: number; font: number; lineHeight: number }> = {
  xs: { box: 20, font: 9, lineHeight: 12 },
  sm: { box: tokens.size.controlXs, font: 10, lineHeight: 14 },
  md: { box: tokens.size.controlSm, font: tokens.font.caption.size, lineHeight: tokens.font.caption.lineHeight },
  lg: { box: tokens.size.controlMd, font: 13, lineHeight: 18 },
};

const tintMap: Record<AvatarColor, { bg: string; text: string; border: string }> = {
  neutral: {
    bg: tokens.color.bgSecondary,
    text: tokens.color.textPrimary,
    border: tokens.color.borderDefault,
  },
  blue: {
    bg: tokens.color.accentSoft,
    text: tokens.color.accent,
    border: tokens.color.borderAccentSoft,
  },
};

function getInitials(value?: string) {
  if (!value) return '?';
  const parts = value.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 1).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export const Avatar = ({
  src,
  alt,
  initials,
  size = 'md',
  color = 'neutral',
  style,
  accessibilityLabel,
}: AvatarProps) => {
  const s = sizeMap[size];
  const tint = tintMap[color];
  const [imageError, setImageError] = React.useState(false);
  const showImage = Boolean(src) && !imageError;
  const label = accessibilityLabel ?? alt ?? (initials ? `Avatar ${initials}` : 'Avatar');
  const text = (initials ?? getInitials(alt)).slice(0, 2).toUpperCase();

  return (
    <View
      style={[
        styles.base,
        { width: s.box, height: s.box, borderRadius: s.box / 2, backgroundColor: tint.bg, borderColor: tint.border },
        style,
      ]}
      accessibilityRole="image"
      accessibilityLabel={label}
    >
      {showImage ? (
        <Image
          source={{ uri: src as string }}
          style={{ width: s.box, height: s.box, borderRadius: s.box / 2 }}
          onError={() => setImageError(true)}
          accessibilityIgnoresInvertColors
        />
      ) : (
        <Text style={[styles.text, { fontSize: s.font, lineHeight: s.lineHeight, color: tint.text }]}>{text}</Text>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderWidth: 1,
  },
  text: {
    fontWeight: '600',
  },
});
