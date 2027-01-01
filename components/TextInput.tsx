import React from 'react';
import {
  TextInput as RNTextInput,
  Text,
  TouchableOpacity,
  View,
  StyleSheet,
  type TextInputProps as RNTextInputProps,
} from 'react-native';
import { tokens } from '../theme/tokens';
import { Icon, type IconComponent } from './Icon';

export type TextInputProps = {
  value?: string;
  /** Legacy error string. Also supports BoardUI-style `errorMessage`. */
  error?: string;
  errorMessage?: string;
  hint?: string;
  editable?: boolean;
  isDisabled?: boolean;
  isInvalid?: boolean;
  secureTextEntry?: boolean;
  onChangeText?: (text: string) => void;
  onTogglePassword?: () => void;
  placeholder?: string;
  label?: string;
  accessibilityLabel?: string;
  leadingIcon?: IconComponent;
  trailingIcon?: IconComponent;
  size?: 'medium' | 'small';
} & Pick<RNTextInputProps, 'keyboardType' | 'autoCapitalize' | 'autoCorrect' | 'maxLength' | 'multiline' | 'numberOfLines' | 'onBlur' | 'onFocus'>;

function EyeIcon({ visible }: { visible: boolean }) {
  return (
    <View style={styles.eyeIcon}>
      <View style={styles.eyeOuter}>
        <View style={styles.eyePupil} />
      </View>
      {!visible && <View style={styles.eyeSlash} />}
    </View>
  );
}

export const TextInput = ({
  value,
  error,
  errorMessage,
  hint,
  editable = true,
  isDisabled,
  isInvalid,
  secureTextEntry,
  onChangeText,
  onTogglePassword,
  placeholder,
  label,
  accessibilityLabel,
  leadingIcon,
  trailingIcon,
  size = 'medium',
  ...rest
}: TextInputProps) => {
  const [showPassword, setShowPassword] = React.useState(!secureTextEntry);
  const isPassword = Boolean(secureTextEntry && onTogglePassword);
  const resolvedError = errorMessage ?? error;
  const invalid = Boolean(isInvalid || resolvedError);
  const disabled = Boolean(isDisabled || !editable);
  const controlHeight = size === 'small' ? tokens.size.controlSm : tokens.size.touchMin;
  const iconColor = invalid ? tokens.color.danger : tokens.color.iconSecondary;

  return (
    <View style={styles.root}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <View
        style={[
          styles.inputWrapper,
          { minHeight: controlHeight, height: rest.multiline ? undefined : controlHeight },
          invalid && styles.error,
          disabled && styles.disabled,
        ]}
      >
        {leadingIcon ? <View style={styles.leadingIcon}><Icon icon={leadingIcon} size={18} color={iconColor} /></View> : null}
        <RNTextInput
          style={[styles.input, rest.multiline && styles.inputMultiline]}
          value={value || ''}
          onChangeText={onChangeText}
          secureTextEntry={isPassword ? !showPassword : (secureTextEntry || false)}
          placeholder={placeholder}
          placeholderTextColor={tokens.color.textPlaceholder}
          editable={!disabled}
          accessibilityLabel={accessibilityLabel || label || placeholder}
          {...rest}
        />
        {trailingIcon && !isPassword ? <View style={styles.trailingIcon}><Icon icon={trailingIcon} size={18} color={iconColor} /></View> : null}
        {isPassword && (
          <TouchableOpacity
            onPress={() => { setShowPassword(!showPassword); onTogglePassword?.(); }}
            style={styles.passwordToggle}
            accessibilityRole="button"
            accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
            activeOpacity={tokens.motion.pressOpacity}
          >
            <EyeIcon visible={showPassword} />
          </TouchableOpacity>
        )}
      </View>
      {resolvedError ? <Text style={styles.errorText}>{resolvedError}</Text> : hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
};

const styles = StyleSheet.create({
  root: { gap: 6 },
  label: { fontSize: tokens.font.body.size, lineHeight: tokens.font.body.lineHeight, color: tokens.color.textPrimary, fontWeight: '500' },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderColor: tokens.color.borderDefault,
    borderWidth: 1,
    borderRadius: tokens.radius.md,
    backgroundColor: tokens.color.bgPrimary,
  },
  input: { flex: 1, borderWidth: 0, paddingHorizontal: 12, paddingVertical: 10, color: tokens.color.textPrimary, fontSize: tokens.font.input.size },
  inputMultiline: { minHeight: 96, textAlignVertical: 'top' },
  error: { borderColor: tokens.color.borderDanger },
  disabled: { backgroundColor: tokens.color.bgSecondary, opacity: 0.75 },
  hint: { fontSize: tokens.font.caption.size, lineHeight: tokens.font.caption.lineHeight, color: tokens.color.textSecondary },
  errorText: { fontSize: tokens.font.caption.size, lineHeight: tokens.font.caption.lineHeight, color: tokens.color.danger },
  leadingIcon: { paddingLeft: 12 },
  trailingIcon: { paddingRight: 12 },
  passwordToggle: { padding: 10, justifyContent: 'center', alignItems: 'center', minWidth: tokens.size.touchMin, minHeight: tokens.size.touchMin },
  eyeIcon: { width: 24, height: 24, justifyContent: 'center', alignItems: 'center' },
  eyeOuter: { width: 22, height: 14, borderRadius: 7, borderWidth: 1.5, borderColor: tokens.color.iconSecondary, justifyContent: 'center', alignItems: 'center' },
  eyePupil: { width: 7, height: 7, borderRadius: 3.5, backgroundColor: tokens.color.iconSecondary },
  eyeSlash: { position: 'absolute', width: 26, height: 1.5, backgroundColor: tokens.color.iconSecondary, transform: [{ rotate: '-45deg' }] },
});
