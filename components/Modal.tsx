import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { tokens } from '../theme/tokens';
import { Button } from './Button';

export type ModalButton = {
  label: string;
  onPress: () => void;
  style?: any;
  textStyle?: any;
  accessibilityLabel?: string;
  disabled?: boolean;
};

export type ModalProps = {
  title: string;
  text?: string;
  buttons: ModalButton[];
  children?: React.ReactNode;
  icon?: string;
  reverseButtons?: boolean;
};

export const Modal = ({ title, text, buttons, children, icon, reverseButtons = false }: ModalProps) => {
  return (
    <Animated.View entering={FadeIn.duration(tokens.motion.durationFast)} style={styles.overlay}>
      <Animated.View entering={FadeInDown.duration(tokens.motion.duration)} style={styles.modal}>
        {icon ? (
          <View style={styles.iconCircle}>
            <Text style={styles.iconText}>{icon}</Text>
          </View>
        ) : null}
        <Text style={styles.title}>{title}</Text>
        {text ? <Text style={styles.body}>{text}</Text> : null}
        {children ? <View style={styles.children}>{children}</View> : null}
        <View style={[styles.buttonContainer, reverseButtons && styles.buttonContainerReverse]}>
          {buttons.map((b, i) => (
            <Button
              key={`${b.label}-${i}`}
              variant="primary"
              onPress={b.onPress}
              disabled={b.disabled}
              accessibilityLabel={b.accessibilityLabel || b.label}
              style={b.style}
              textStyle={b.textStyle}
            >
              {b.label}
            </Button>
          ))}
        </View>
      </Animated.View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: tokens.color.bgOverlay,
    justifyContent: 'center',
    alignItems: 'center',
    padding: tokens.space.lg,
    zIndex: 999,
  },
  modal: {
    backgroundColor: tokens.color.bgPrimary,
    borderRadius: tokens.radius.xl,
    padding: tokens.space.lg,
    maxWidth: 360,
    width: '100%',
    shadowColor: tokens.color.textPrimary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  iconCircle: {
    width: tokens.size.touchMin,
    height: tokens.size.touchMin,
    borderRadius: 24,
    backgroundColor: tokens.color.bgSecondary,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-start',
    marginBottom: tokens.space.sm,
  },
  iconText: { fontSize: tokens.font.title.size },
  title: { fontSize: tokens.font.h2.size, lineHeight: tokens.font.h2.lineHeight, fontWeight: '600', color: tokens.color.textPrimary, marginBottom: tokens.space.sm },
  body: { fontSize: tokens.font.body.size, lineHeight: tokens.font.body.lineHeight, color: tokens.color.textSecondary, marginBottom: tokens.space.md },
  children: { marginBottom: tokens.space.md },
  buttonContainer: { flexDirection: 'column', gap: tokens.space.sm },
  buttonContainerReverse: { flexDirection: 'column-reverse' },
});
