/**
 * Evergreen-inspired Design System
 * Main entry point for the design system
 */

// Tokens
export * from './tokens';

// Primitives
export * from './primitives';

// Theme
export * from './theme';

// Version
export const VERSION = '1.0.0';

// ============ RE-EXPORTS FOR CONVENIENCE ============
export {
  // Tokens
  colors,
  spacing,
  typography,
  borderRadius,
  shadows,
  transitions,
  zIndex,
  breakpoints,
  sizes,
  animations,
  semanticTokens,
  defaultTheme,
  generateCSSVariables,
  type Theme,
  type ColorMode,
  type Spacing,
  type FontSize,
  type FontWeight,
  type BorderRadius,
  type Shadow,
  type Transition,
  type ZIndex,
  type Breakpoint,
  type Size,
  type SpacingKey,
  type ColorScale,
  type Spacing as SpacingType,
  type FontSize as FontSizeType,
  type FontWeight as FontWeightType,
  type BorderRadius as BorderRadiusType,
  type Shadow as ShadowType,
  type Transition as TransitionType,
  type ZIndex as ZIndexType,
  type Breakpoint as BreakpointType,
  type Size as SizeType,
  type SpacingKey as SpacingKeyType,
} from './tokens';

export {
  // Primitives
  Box,
  Flex,
  Grid,
  Stack,
  HStack,
  VStack,
  Pane,
  primitives,
  type BoxProps,
  type FlexProps,
  type GridProps,
  type StackProps,
  type PaneProps,
} from './primitives';

export {
  // Theme
  ThemeProvider,
  useTheme,
  useColorMode,
  withTheme,
  getColorModeScript,
  ThemeContext,
  type ThemeContextValue,
  type ThemeProviderProps,
} from './theme';