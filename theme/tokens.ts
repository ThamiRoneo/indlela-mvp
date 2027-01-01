/**
 * Design tokens (RN).
 * BoardUI-inspired semantic roles, expressed as React Native values.
 * Existing keys are preserved for backward compatibility.
 */
export const tokens = {
  color: {
    // Legacy / existing keys (compat)
    primary: '#1a73e8',
    secondary: '#34a853',
    background: '#ffffff',
    surface: '#f8f9fa',
    text: '#202124',
    textSecondary: '#5f6368',
    error: '#ea4335',
    success: '#34a853',
    successStrong: '#137333',
    warning: '#fbbc04',
    border: '#dadce0',
    disabled: '#bdc1c6',

    // Semantic roles (BoardUI-inspired)
    textPrimary: '#202124',
    textTertiary: '#80868b',
    textPlaceholder: '#9aa0a6',
    textOnPrimary: '#ffffff',
    textOnDanger: '#ffffff',
    textDisabled: '#9aa0a6',

    bgPrimary: '#ffffff',
    bgSecondary: '#f8f9fa',
    bgSecondaryHover: '#f1f3f4',
    bgSurface: '#ffffff',
    bgFull: '#ffffff',
    bgOverlay: 'rgba(32, 33, 36, 0.45)',
    bgAccentSoft: '#e8f0fe',
    bgDangerSoft: '#fce8e6',
    bgSuccessSoft: '#e6f4ea',
    bgWarningSoft: '#fef7e0',
    bgControlOff: '#d7dbe0',

    borderDefault: '#dadce0',
    borderStrong: '#bdc1c6',
    borderFocus: '#1a73e8',
    borderDanger: '#ea4335',
    borderSeparator: '#e8eaed',
    borderAccentSoft: '#c7d7fe',

    accent: '#1a73e8',
    accentHover: '#1765cc',
    accentPressed: '#1557b0',
    accentSoft: '#e8f0fe',
    danger: '#ea4335',
    dangerHover: '#d93025',
    dangerPressed: '#c5221f',

    iconPrimary: '#202124',
    iconSecondary: '#5f6368',
    iconTertiary: '#9aa0a6',
    iconOnPrimary: '#ffffff',
  },
  font: {
    family: 'System',
    h1: { size: 24, lineHeight: 32, weight: '700' as const },
    h2: { size: 20, lineHeight: 28, weight: '600' as const },
    h3: { size: 16, lineHeight: 24, weight: '600' as const },
    body: { size: 14, lineHeight: 20, weight: '400' as const },
    caption: { size: 12, lineHeight: 16, weight: '400' as const },
    button: { size: 14, lineHeight: 20, weight: '500' as const },
    input: { size: 14, lineHeight: 20, weight: '400' as const },

    // Semantic roles
    title: { size: 20, lineHeight: 28, weight: '600' as const },
    titleSm: { size: 16, lineHeight: 24, weight: '600' as const },
    bodyMd: { size: 14, lineHeight: 20, weight: '500' as const },
    bodyRegular: { size: 14, lineHeight: 20, weight: '400' as const },
    captionMd: { size: 12, lineHeight: 16, weight: '500' as const },
  },
  space: {
    xs: 4,
    sm: 8,
    md: 16,
    lg: 24,
    xl: 32,
  },
  radius: {
    sm: 6,
    md: 8,
    lg: 12,
    xl: 16,
    pill: 999,
  },
  size: {
    touchMin: 48,
    controlMd: 36,
    controlSm: 32,
    controlXs: 24,
  },
  icon: {
    size: 24,
    compactSize: 20,
    actionSize: 18,
    style: 'material-outlined',
  },
  motion: {
    pressOpacity: 0.82,
    durationFast: 120,
    duration: 180,
  },
  opacity: {
    disabled: 0.5,
  },
} as const;

export type Tokens = typeof tokens;
