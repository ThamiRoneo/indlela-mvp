import React from 'react';
import type { LucideIcon } from 'lucide-react-native';
import { tokens } from '../theme/tokens';

export type IconTone = 'primary' | 'secondary' | 'tertiary' | 'onPrimary' | 'accent' | 'danger' | 'success';

const toneColor: Record<IconTone, string> = {
  primary: tokens.color.iconPrimary,
  secondary: tokens.color.iconSecondary,
  tertiary: tokens.color.iconTertiary,
  onPrimary: tokens.color.iconOnPrimary,
  accent: tokens.color.accent,
  danger: tokens.color.danger,
  success: tokens.color.successStrong,
};

export type IconComponent = LucideIcon | React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;

export type IconProps = {
  icon: IconComponent;
  size?: number;
  color?: string;
  tone?: IconTone;
  strokeWidth?: number;
  accessibilityLabel?: string;
};

/**
 * Standard icon renderer for lucide-react-native.
 * Prefer `tone` for semantic color; `color` overrides when needed.
 */
export const Icon = ({ icon: IconCmp, size = tokens.icon.compactSize, color, tone = 'secondary', strokeWidth = 2, accessibilityLabel }: IconProps) => {
  const Cmp = IconCmp as React.ComponentType<{ size?: number; color?: string; strokeWidth?: number; accessibilityLabel?: string }>;
  return <Cmp size={size} color={color ?? toneColor[tone]} strokeWidth={strokeWidth} accessibilityLabel={accessibilityLabel} />;
};
