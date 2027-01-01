import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { ArrowLeft, Check, User } from 'lucide-react-native';
import { tokens } from '../theme/tokens';
import { Avatar } from './Avatar';
import { Icon } from './Icon';

type TopAppBarProps = {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  action?: () => void;
  actionLabel?: string | React.ReactNode;
  /** When provided, renders an Avatar action (first consumer of Avatar). */
  actionAvatarSrc?: string | null;
  actionInitials?: string;
};

export const TopAppBar = ({
  title,
  subtitle,
  onBack,
  action,
  actionLabel,
  actionAvatarSrc,
  actionInitials,
}: TopAppBarProps) => {
  const renderActionContent = () => {
    if (actionAvatarSrc || actionInitials) {
      return <Avatar size="md" src={actionAvatarSrc} initials={actionInitials} alt={typeof actionLabel === 'string' ? actionLabel : 'Profile'} />;
    }
    if (!actionLabel) return null;
    if (React.isValidElement(actionLabel)) return actionLabel;
    if (actionLabel === '👤') {
      return <Icon icon={User} size={tokens.icon.actionSize} tone="primary" />;
    }
    if (actionLabel === '✓') {
      return <Icon icon={Check} size={tokens.icon.actionSize} tone="success" />;
    }
    return <Text style={styles.actionTextLabel}>{String(actionLabel)}</Text>;
  };

  return (
    <View style={styles.bar}>
      {onBack && (
        <TouchableOpacity
          onPress={onBack}
          style={styles.backButton}
          accessibilityLabel="Back"
          accessibilityRole="button"
          activeOpacity={tokens.motion.pressOpacity}
        >
          <Icon icon={ArrowLeft} size={20} tone="primary" />
        </TouchableOpacity>
      )}
      <View style={styles.titleContainer}>
        <Text style={styles.title}>{title}</Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>
      {actionLabel || actionAvatarSrc || actionInitials ? (
        <TouchableOpacity
          onPress={action}
          style={styles.actionButton}
          accessibilityLabel={typeof actionLabel === 'string' ? actionLabel : 'Action'}
          accessibilityRole="button"
          activeOpacity={tokens.motion.pressOpacity}
        >
          {renderActionContent()}
        </TouchableOpacity>
      ) : action ? (
        <TouchableOpacity onPress={action} accessibilityLabel="Action" accessibilityRole="button" style={styles.backButton} activeOpacity={tokens.motion.pressOpacity}>
          <Text style={styles.actionText}>Action</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  bar: { padding: tokens.space.md, flexDirection: 'row', alignItems: 'center', gap: tokens.space.sm },
  titleContainer: { flex: 1 },
  title: { fontSize: tokens.font.h3.size, lineHeight: tokens.font.h3.lineHeight, fontWeight: '600', color: tokens.color.textPrimary },
  subtitle: { fontSize: tokens.font.caption.size, lineHeight: tokens.font.caption.lineHeight, color: tokens.color.textSecondary, marginTop: 2 },
  actionButton: {
    minWidth: tokens.size.touchMin,
    minHeight: tokens.size.touchMin,
    alignItems: 'center',
    justifyContent: 'center',
    padding: tokens.space.xs,
  },
  actionText: { color: tokens.color.accent, fontWeight: '500' },
  actionTextLabel: { color: tokens.color.accent, fontSize: tokens.font.body.size, lineHeight: tokens.font.body.lineHeight, fontWeight: '500' },
  backButton: {
    minWidth: tokens.size.touchMin,
    minHeight: tokens.size.touchMin,
    padding: tokens.space.sm,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: -tokens.space.sm,
  },
});
