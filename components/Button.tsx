import React from 'react';
import { StyleSheet, Text, TouchableOpacity, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { tokens } from '../theme/tokens';
import { Icon, type IconComponent } from './Icon';
import { Spinner } from './Spinner';

type LegacyVariant = 'text';
export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | LegacyVariant;
export type ButtonSize = 'medium' | 'small' | 'xs';

export type ButtonProps = {
  variant?: ButtonVariant;
  size?: ButtonSize;
  disabled?: boolean;
  loading?: boolean;
  onPress?: () => void;
  children?: React.ReactNode;
  leadingIcon?: IconComponent;
  trailingIcon?: IconComponent;
  iconOnly?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  testID?: string;
};

const sizeStyles: Record<ButtonSize, { height: number; px: number; gap: number; fontSize: number; icon: number; radius: number }> = {
  medium: { height: tokens.size.touchMin, px: tokens.space.md, gap: tokens.space.sm, fontSize: tokens.font.body.size, icon: tokens.icon.compactSize, radius: tokens.radius.md },
  small: { height: tokens.size.controlSm, px: 12, gap: 6, fontSize: 13, icon: 18, radius: tokens.radius.md },
  xs: { height: tokens.size.controlXs, px: 10, gap: tokens.space.xs, fontSize: tokens.font.caption.size, icon: 14, radius: tokens.radius.sm },
};

function normalizeVariant(v: ButtonVariant): 'primary' | 'secondary' | 'ghost' | 'danger' {
  if (v === 'text') return 'ghost';
  return v;
}

const wrapChildren = (
  children: React.ReactNode,
  color: string,
  fontSize: number,
  textStyle?: StyleProp<TextStyle>,
): React.ReactNode => {
  const mapped = React.Children.map(children, (child) => {
    if (typeof child === 'string' || typeof child === 'number') {
      return <Text style={[styles.text, { color, fontSize }, textStyle]}>{child}</Text>;
    }
    if (React.isValidElement<{ style?: StyleProp<TextStyle> }>(child) && child.type === Text) {
      return React.cloneElement(child, { style: [child.props.style, { color, fontSize }, textStyle] });
    }
    return child;
  });
  if (!mapped) return mapped;
  return mapped.length === 1 ? mapped[0] : mapped;
};

export const Button = ({
  variant = 'primary',
  size = 'medium',
  disabled = false,
  loading = false,
  onPress,
  children,
  leadingIcon,
  trailingIcon,
  iconOnly = false,
  accessibilityLabel,
  style,
  textStyle,
  testID,
}: ButtonProps) => {
  const v = normalizeVariant(variant);
  const s = sizeStyles[size];
  const fg = v === 'primary' || v === 'danger' || v === 'secondary' ? tokens.color.textOnPrimary : tokens.color.accent;
  const isDisabled = disabled || loading;

  const content = (() => {
    if (loading) return <Spinner size={size === 'xs' ? 'xs' : 'sm'} color={fg} track={false} />;
    if (iconOnly) {
      const icon = leadingIcon ?? trailingIcon;
      return icon ? <Icon icon={icon} size={s.icon} color={fg} /> : null;
    }
    const label = children != null ? wrapChildren(children, fg, s.fontSize, textStyle) : null;
    const leading = leadingIcon ? <Icon icon={leadingIcon} size={s.icon} color={fg} /> : null;
    const trailing = trailingIcon ? <Icon icon={trailingIcon} size={s.icon} color={fg} /> : null;
    if (!leading && !trailing) return label;
    const parts: React.ReactNode[] = [];
    if (leading) parts.push(React.cloneElement(leading, { key: 'leading' }));
    if (label != null) {
      if (React.isValidElement(label)) parts.push(React.cloneElement(label as React.ReactElement<{ key?: React.Key }>, { key: 'label' }));
      else if (Array.isArray(label)) parts.push(<React.Fragment key="label">{label}</React.Fragment>);
      else parts.push(<React.Fragment key="label">{label}</React.Fragment>);
    }
    if (trailing) parts.push(React.cloneElement(trailing, { key: 'trailing' }));
    return parts;
  })();

  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={isDisabled}
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      activeOpacity={tokens.motion.pressOpacity}
      style={[
        styles.base,
        {
          minHeight: s.height,
          height: iconOnly ? s.height : undefined,
          minWidth: iconOnly ? s.height : tokens.size.touchMin,
          paddingHorizontal: iconOnly ? 0 : s.px,
          gap: s.gap,
          borderRadius: s.radius,
        },
        stylesByVariant[v],
        isDisabled && styles.disabled,
        style,
      ]}
    >
      {content}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  text: {
    fontWeight: '500',
  },
  disabled: {
    opacity: tokens.opacity.disabled,
    backgroundColor: tokens.color.disabled,
    borderColor: tokens.color.disabled,
  },
});

const stylesByVariant = StyleSheet.create({
  primary: {
    backgroundColor: tokens.color.accent,
    borderColor: tokens.color.accent,
  },
  secondary: {
    backgroundColor: tokens.color.secondary,
    borderColor: tokens.color.secondary,
  },
  ghost: {
    backgroundColor: 'transparent',
    borderColor: 'transparent',
  },
  danger: {
    backgroundColor: tokens.color.danger,
    borderColor: tokens.color.danger,
  },
});
