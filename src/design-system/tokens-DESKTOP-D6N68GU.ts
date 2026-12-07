/**
 * Evergreen-inspired Design Tokens
 * TypeScript-based design tokens for programmatic access
 * Similar to Evergreen's design token approach
 */

// ============ COLOR TOKENS ============
export const colors = {
  // Brand colors
  primary: {
    50: '#f0fdf4',
    100: '#dcfce7',
    200: '#bbf7d0',
    300: '#86efac',
    400: '#4ade80',
    500: '#22c55e',
    600: '#16a34a',
    700: '#15803d',
    800: '#166534',
    900: '#14532d',
  },
  secondary: {
    50: '#fff7ed',
    100: '#ffedd5',
    200: '#fed7aa',
    300: '#fdba74',
    400: '#fb923c',
    500: '#f97316',
    600: '#ea580c',
    700: '#c2410c',
    800: '#9a3412',
    900: '#7c2d12',
  },
  accent: {
    50: '#eff6ff',
    100: '#dbeafe',
    200: '#bfdbfe',
    300: '#93c5fd',
    400: '#60a5fa',
    500: '#3b82f6',
    600: '#2563eb',
    700: '#1d4ed8',
    800: '#1e40af',
    900: '#1e3a8a',
  },
  destructive: {
    50: '#fef2f2',
    100: '#fee2e2',
    200: '#fecaca',
    300: '#fca5a5',
    400: '#f87171',
    500: '#ef4444',
    600: '#dc2626',
    700: '#b91c1c',
    800: '#991b1b',
    900: '#7f1d1d',
  },
  warning: {
    50: '#fffbeb',
    100: '#fef3c7',
    200: '#fde68a',
    300: '#fcd34d',
    400: '#fbbf24',
    500: '#f59e0b',
    600: '#d97706',
    700: '#b45309',
    800: '#92400e',
    900: '#78350f',
  },
  success: {
    50: '#f0fdf4',
    100: '#dcfce7',
    200: '#bbf7d0',
    300: '#86efac',
    400: '#4ade80',
    500: '#22c55e',
    600: '#16a34a',
    700: '#15803d',
    800: '#166534',
    900: '#14532d',
  },

  // Neutral colors
  neutral: {
    0: '#ffffff',
    50: '#f9fafb',
    100: '#f3f4f6',
    200: '#e5e7eb',
    300: '#d1d5db',
    400: '#9ca3af',
    500: '#6b7280',
    600: '#4b5563',
    700: '#374151',
    800: '#1f2937',
    900: '#111827',
    950: '#030712',
  },

  // Semantic color aliases for easy theming
  light: {
    bg: {
      primary: '#ffffff',
      secondary: '#f9fafb',
      tertiary: '#f3f4f6',
      card: '#ffffff',
      hover: '#f3f4f6',
      active: '#e5e7eb',
    },
    text: {
      primary: '#111827',
      secondary: '#4b5563',
      tertiary: '#6b7280',
      muted: '#9ca3af',
      inverse: '#ffffff',
      link: '#2563eb',
    },
    border: {
      light: '#e5e7eb',
      medium: '#d1d5db',
      dark: '#d1d5db',
      focus: '#2563eb',
    },
    success: '#16a34a',
    successLight: '#dcfce7',
    warning: '#f59e0b',
    warningLight: '#fef3c7',
    danger: '#dc2626',
    dangerLight: '#fef2f2',
    primary: '#16a34a',
    primaryHover: '#15803d',
    primaryLight: '#dcfce7',
  },

  dark: {
    bg: {
      primary: '#111827',
      secondary: '#1f2937',
      tertiary: '#374151',
      card: '#1f2937',
      hover: '#374151',
      active: '#4b5563',
    },
    text: {
      primary: '#f9fafb',
      secondary: '#d1d5db',
      tertiary: '#9ca3af',
      muted: '#6b7280',
      inverse: '#111827',
      link: '#60a5fa',
    },
    border: {
      light: '#374151',
      medium: '#4b5563',
      dark: '#4b5563',
      focus: '#60a5fa',
    },
    success: '#22c55e',
    successLight: '#14532d',
    warning: '#fbbf24',
    warningLight: '#78350f',
    danger: '#ef4444',
    dangerLight: '#7f1d1d',
    primary: '#22c55e',
    primaryHover: '#16a34a',
    primaryLight: '#14532d',
  },
};

// ============ SPACING TOKENS ============
export const spacing = {
  0: '0',
  1: '0.25rem',
  2: '0.5rem',
  3: '0.75rem',
  4: '1rem',
  5: '1.25rem',
  6: '1.5rem',
  8: '2rem',
  10: '2.5rem',
  12: '3rem',
  16: '4rem',
  20: '5rem',
  24: '6rem',
} as const;

export type SpacingKey = keyof typeof spacing;

// ============ TYPOGRAPHY TOKENS ============
export const typography = {
  fontFamilies: {
    sans: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
    mono: 'ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, monospace',
  },
  fontSizes: {
    xs: '0.75rem',
    sm: '0.875rem',
    base: '1rem',
    lg: '1.125rem',
    xl: '1.25rem',
    '2xl': '1.5rem',
    '3xl': '1.875rem',
    '4xl': '2.25rem',
    '5xl': '3rem',
  },
  fontWeights: {
    normal: 400,
    medium: 500,
    semibold: 600,
    bold: 700,
  },
  lineHeights: {
    tight: 1.25,
    normal: 1.5,
    relaxed: 1.75,
  },
} as const;

// ============ BORDER RADIUS TOKENS ============
export const borderRadius = {
  none: '0',
  xs: '2px',
  sm: '4px',
  md: '6px',
  lg: '8px',
  xl: '12px',
  '2xl': '16px',
  full: '9999px',
} as const;

// ============ SHADOW TOKENS ============
export const shadows = {
  xs: '0 1px 2px 0 rgb(0 0 0 / 0.05)',
  sm: '0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1)',
  md: '0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)',
  lg: '0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)',
  xl: '0 20px 25px -5px rgb(0 0 0 / 0.1), 0 8px 10px -6px rgb(0 0 0 / 0.1)',
  '2xl': '0 25px 50px -12px rgb(0 0 0 / 0.25)',
  inner: 'inset 0 2px 4px 0 rgb(0 0 0 / 0.05)',
} as const;

// ============ TRANSITION TOKENS ============
export const transitions = {
  fast: '150ms ease',
  normal: '200ms ease',
  slow: '300ms ease',
  transform: 'transform 160ms cubic-bezier(0.4, 0, 0.2, 1)',
  opacity: 'opacity 160ms cubic-bezier(0.4, 0, 0.2, 1)',
  colors: 'background-color 160ms cubic-bezier(0.4, 0, 0.2, 1), border-color 160ms cubic-bezier(0.4, 0, 0.2, 1), color 160ms cubic-bezier(0.4, 0, 0.2, 1)',
} as const;

// ============ Z-INDEX TOKENS ============
export const zIndex = {
  dropdown: 100,
  sticky: 200,
  modal: 300,
  popover: 400,
  tooltip: 500,
  toast: 600,
} as const;

// ============ BREAKPOINT TOKENS ============
export const breakpoints = {
  sm: '640px',
  md: '768px',
  lg: '1024px',
  xl: '1280px',
  '2xl': '1536px',
} as const;

// ============ COMPONENT SIZE TOKENS ============
export const sizes = {
  button: {
    sm: '32px',
    md: '40px',
    lg: '48px',
    icon: '40px',
  },
  input: {
    sm: '32px',
    md: '40px',
    lg: '48px',
  },
  radius: {
    button: '9999px',
    input: '8px',
    card: '12px',
    modal: '16px',
    badge: '9999px',
  },
} as const;

// ============ LAYOUT TOKENS ============
export const layout = {
  maxWidth: {
    sm: '640px',
    md: '768px',
    lg: '1024px',
    xl: '1280px',
    '2xl': '1400px',
    full: '100%',
  },
  container: {
    padding: '1.5rem',
    paddingSm: '1rem',
    paddingLg: '2rem',
  },
  headerHeight: '64px',
  sidebarWidth: '280px',
  sidebarCollapsedWidth: '72px',
} as const;

// ============ ANIMATION TOKENS ============
export const animations = {
  durations: {
    fast: '150ms',
    normal: '200ms',
    slow: '300ms',
  },
  easings: {
    easeOut: 'cubic-bezier(0.4, 0, 0.2, 1)',
    easeIn: 'cubic-bezier(0.4, 0, 1, 1)',
    easeInOut: 'cubic-bezier(0.4, 0, 0.2, 1)',
    spring: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
  },
  scale: 'transform 160ms cubic-bezier(0.4, 0, 0.2, 1)',
  fade: 'opacity 160ms cubic-bezier(0.4, 0, 0.2, 1)',
  slide: 'transform 200ms cubic-bezier(0.4, 0, 0.2, 1)',
} as const;

// ============ SEMANTIC TOKEN MAP ============
export const semanticTokens = {
  'bg-primary': 'colors.light.bg.primary',
  'bg-secondary': 'colors.light.bg.secondary',
  'bg-tertiary': 'colors.light.bg.tertiary',
  'bg-card': 'colors.light.bg.card',
  'bg-hover': 'colors.light.bg.hover',
  'bg-active': 'colors.light.bg.active',
  'text-primary': 'colors.light.text.primary',
  'text-secondary': 'colors.light.text.secondary',
  'text-tertiary': 'colors.light.text.tertiary',
  'text-muted': 'colors.light.text.muted',
  'text-inverse': 'colors.light.text.inverse',
  'text-link': 'colors.light.text.link',
  'border-light': 'colors.light.border.light',
  'border-medium': 'colors.light.border.medium',
  'border-focus': 'colors.light.border.focus',
  'color-primary': 'colors.light.primary',
  'color-primary-hover': 'colors.light.primaryHover',
  'color-primary-light': 'colors.light.primaryLight',
  'color-success': 'colors.light.success',
  'color-success-light': 'colors.light.successLight',
  'color-warning': 'colors.light.warning',
  'color-warning-light': 'colors.light.warningLight',
  'color-danger': 'colors.light.danger',
  'color-danger-light': 'colors.light.dangerLight',
  'shadow-xs': 'shadows.xs',
  'shadow-sm': 'shadows.sm',
  'shadow-md': 'shadows.md',
  'shadow-lg': 'shadows.lg',
  'shadow-xl': 'shadows.xl',
} as const;

// ============ TYPE EXPORTS ============
export type ColorScale = typeof colors.primary;
export type Spacing = typeof spacing;
export type FontSize = keyof typeof typography.fontSizes;
export type FontWeight = keyof typeof typography.fontWeights;
export type BorderRadius = keyof typeof borderRadius;
export type Shadow = keyof typeof shadows;
export type Transition = keyof typeof transitions;
export type ZIndex = keyof typeof zIndex;
export type Breakpoint = keyof typeof breakpoints;
export type Size = keyof typeof sizes;
export type SpacingKey = keyof typeof spacing;

// ============ DEFAULT THEME ============
export const defaultTheme = {
  colors: {
    light: colors.light,
    dark: colors.dark,
  },
  spacing,
  typography,
  borderRadius,
  shadows,
  transitions,
  zIndex,
  breakpoints,
  sizes,
  animations,
} as const;

// ============ CSS VARIABLE GENERATOR ============
export function generateCSSVariables(theme = defaultTheme): string {
  const lines: string[] = [':root {'];

  // Colors
  for (const [scaleName, scale] of Object.entries(theme.colors)) {
    if (typeof scale === 'object' && !Array.isArray(scale)) {
      for (const [shade, value] of Object.entries(scale)) {
        lines.push(`  --color-${scaleName}-${shade}: ${value};`);
      }
    }
  }

  // Spacing
  for (const [key, value] of Object.entries(theme.spacing)) {
    lines.push(`  --space-${key}: ${value};`);
  }

  // Typography
  for (const [key, value] of Object.entries(theme.typography.fontSizes)) {
    lines.push(`  --font-size-${key}: ${value};`);
  }
  for (const [key, value] of Object.entries(theme.typography.fontWeights)) {
    lines.push(`  --font-weight-${key}: ${value};`);
  }

  // Border radius
  for (const [key, value] of Object.entries(theme.borderRadius)) {
    lines.push(`  --radius-${key}: ${value};`);
  }

  // Shadows
  for (const [key, value] of Object.entries(theme.shadows)) {
    lines.push(`  --shadow-${key}: ${value};`);
  }

  // Transitions
  for (const [key, value] of Object.entries(theme.transitions)) {
    lines.push(`  --transition-${key}: ${value};`);
  }

  // Z-index
  for (const [key, value] of Object.entries(theme.zIndex)) {
    lines.push(`  --z-${key}: ${value};`);
  }

  lines.push('}');
  return lines.join('\n');
}

// ============ EXPORTS ============
export type Theme = typeof defaultTheme;
export type ColorMode = 'light' | 'dark';
export type { Spacing, FontSize, FontWeight, BorderRadius, Shadow, Transition, ZIndex, Breakpoint, Size, SpacingKey };
export type { Theme, ColorMode, Spacing as SpacingType, FontSize as FontSizeType, FontWeight as FontWeightType, BorderRadius as BorderRadiusType, Shadow as ShadowType, Transition as TransitionType, ZIndex as ZIndexType, Breakpoint as BreakpointType, Size as SizeType, SpacingKey as SpacingKeyType };