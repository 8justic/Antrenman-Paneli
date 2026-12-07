/**
 * Tema sağlayıcısı
 *
 * Renk değerleri artık yalnızca `src/design-tokens.css` içinde tanımlıdır.
 * Bu sağlayıcı sadece seçili modu (açık/koyu) yönetir ve `<html>` üzerine
 * `data-color-mode` niteliğini yazar. Çalışma zamanında CSS değişkeni
 * enjekte etmez; böylece stil katmanları arasında çakışma oluşmaz.
 */

import React, { createContext, useContext, useMemo, useState, useEffect, type ReactNode, type Context } from 'react';
import type { Theme, ColorMode } from './tokens';
import { defaultTheme } from './tokens';

const DEFAULT_STORAGE_KEY = 'fitness-dashboard-color-mode';

// ============ THEME CONTEXT ============

interface ThemeContextValue {
  theme: Theme;
  colorMode: ColorMode;
  toggleColorMode: () => void;
  setColorMode: (mode: ColorMode) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

// ============ THEME PROVIDER ============

export interface ThemeProviderProps {
  children: ReactNode;
  /** Başlangıç modu (sistem tercihi yoksa kullanılır) */
  initialColorMode?: ColorMode;
  /** Tema üzerine yazılacak değerler */
  themeOverrides?: Partial<typeof defaultTheme>;
  /** Modu localStorage'da sakla */
  persistColorMode?: boolean;
  /** localStorage anahtarı */
  storageKey?: string;
}

export const ThemeProvider: React.FC<ThemeProviderProps> = ({
  children,
  initialColorMode = 'light',
  themeOverrides = {},
  persistColorMode = true,
  storageKey = DEFAULT_STORAGE_KEY,
}) => {
  const [colorMode, setColorModeState] = useState<ColorMode>(() => {
    if (typeof window === 'undefined') return initialColorMode;

    if (persistColorMode) {
      const stored = localStorage.getItem(storageKey);
      if (stored === 'light' || stored === 'dark') return stored;
    }

    if (window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
    return initialColorMode;
  });

  // Sistem teması değişince, kullanıcı açık bir tercih yapmadıysa takip et.
  useEffect(() => {
    if (!persistColorMode) return;

    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = (event: MediaQueryListEvent) => {
      if (!localStorage.getItem(storageKey)) {
        setColorModeState(event.matches ? 'dark' : 'light');
      }
    };

    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, [persistColorMode, storageKey]);

  const setColorMode = (mode: ColorMode) => {
    setColorModeState(mode);
    if (persistColorMode && typeof window !== 'undefined') {
      localStorage.setItem(storageKey, mode);
    }
  };

  const toggleColorMode = () => {
    setColorMode(colorMode === 'light' ? 'dark' : 'light');
  };

  // Tema üzerine yazmalarını birleştir
  const theme = useMemo(() => ({
    ...defaultTheme,
    ...themeOverrides,
    colors: {
      ...defaultTheme.colors,
      ...themeOverrides.colors,
      light: {
        ...defaultTheme.colors.light,
        ...themeOverrides.colors?.light,
      },
      dark: {
        ...defaultTheme.colors.dark,
        ...themeOverrides.colors?.dark,
      },
    },
  }), [themeOverrides]);

  // Modu belgeye uygula
  useEffect(() => {
    if (typeof document === 'undefined') return;

    document.documentElement.setAttribute('data-color-mode', colorMode);
    document.documentElement.classList.toggle('dark', colorMode === 'dark');
    document.documentElement.classList.toggle('light', colorMode === 'light');
  }, [colorMode]);

  const contextValue = useMemo(() => ({
    theme,
    colorMode,
    toggleColorMode,
    setColorMode,
  }), [theme, colorMode]);

  return (
    <ThemeContext.Provider value={contextValue}>
      {children}
    </ThemeContext.Provider>
  );
};

// ============ HOOKS ============

export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
}

export function useColorMode(): { colorMode: ColorMode; toggleColorMode: () => void; setColorMode: (mode: ColorMode) => void } {
  const { colorMode, toggleColorMode, setColorMode } = useTheme();
  return { colorMode, toggleColorMode, setColorMode };
}

// ============ HIGHER-ORDER COMPONENT ============
export function withTheme<P extends object>(
  Component: React.ComponentType<P>,
  themeContext: Context<ThemeContextValue> = ThemeContext
) {
  const WithTheme = (props: P) => (
    <ThemeContext.Consumer>
      {(context) => <Component {...props} themeContext={context} />}
    </ThemeContext.Consumer>
  );
  WithTheme.displayName = `withTheme(${Component.displayName || Component.name || 'Component'})`;
  return WithTheme;
}

// ============ COLOR MODE SCRIPT (ilk boyama için) ============
export const getColorModeScript = (storageKey = DEFAULT_STORAGE_KEY): string => `
  (function() {
    try {
      var stored = localStorage.getItem('${storageKey}');
      var prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      var colorMode = stored || (prefersDark ? 'dark' : 'light');
      document.documentElement.setAttribute('data-color-mode', colorMode);
      document.documentElement.classList.toggle('dark', colorMode === 'dark');
      document.documentElement.classList.toggle('light', colorMode === 'light');
    } catch (e) {}
  })();
`;

// ============ EXPORTS ============
export { ThemeContext };
export type { ThemeContextValue, ThemeProviderProps };
