import React, { createContext, useContext, useEffect, useMemo } from 'react';
import { Platform } from 'react-native';
import { COLORS, LIGHT_COLORS, getColors } from '../constants/colors';
import { useSettings } from './SettingsContext';

const ThemeColorsContext = createContext(null);

export function ThemeColorsProvider({ children }) {
  const { theme } = useSettings();
  const isDark = theme === 'dark';
  const colors = isDark ? COLORS : LIGHT_COLORS;

  useEffect(() => {
    if (Platform.OS === 'web') {
      applyWebTheme(isDark, colors);
    }
  }, [isDark, colors]);

  const value = useMemo(() => ({
    colors,
    isDark,
    theme,
  }), [colors, isDark, theme]);

  return (
    <ThemeColorsContext.Provider value={value}>
      {children}
    </ThemeColorsContext.Provider>
  );
}

export function useThemeColors() {
  const context = useContext(ThemeColorsContext);
  if (!context) {
    return { colors: COLORS, isDark: true, theme: 'dark' };
  }
  return context;
}

const STYLE_ID = 'gigshield-web-theme';

function applyWebTheme(isDark, colors) {
  let styleEl = document.getElementById(STYLE_ID);
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = STYLE_ID;
    document.head.appendChild(styleEl);
  }

  // Dark is now the native base — no aggressive CSS override needed.
  // Only handle light mode toggle: map light-mode tokens to CSS vars for completeness.
  if (!isDark) {
    const c = colors;
    document.body.style.backgroundColor = c.background;
    styleEl.textContent = `
      :root {
        --color-bg-base: ${c.bgBase};
        --color-bg-surface: ${c.bgSurface};
        --color-bg-surface-2: ${c.bgSurface2};
        --color-bg-parchment: ${c.bgParchment};
        --color-text-primary: ${c.textPrimary};
        --color-text-secondary: ${c.textSecondary};
        --color-text-muted: ${c.textMuted};
        --color-text-on-parchment: ${c.textOnParchment};
        --color-accent: ${c.accent};
        --color-accent-dark: ${c.accentDark};
        --color-accent-glow: ${c.accentGlow};
        --color-accent-muted: ${c.accentMuted};
        --color-success: ${c.success};
        --color-success-glow: ${c.successGlow};
        --color-danger: ${c.danger};
        --color-border: ${c.border};
        --color-border-strong: ${c.borderStrong};
        --color-border-focus: ${c.borderFocus};
        --color-glass-bg: ${c.glassBg};
        --color-glass-border: ${c.glassBorder};
        --shadow-elevation-1: 0 1px 2px rgba(0,0,0,0.4), 0 2px 8px rgba(0,0,0,0.24);
        --shadow-elevation-2: 0 2px 4px rgba(0,0,0,0.45), 0 8px 24px rgba(0,0,0,0.32);
        --shadow-elevation-3: 0 4px 8px rgba(0,0,0,0.5), 0 16px 48px rgba(0,0,0,0.4);
        --shadow-glow-accent: 0 0 24px rgba(246, 59, 5, 0.25);
      }
      #root { background-color: ${c.background} !important; }
      ::-webkit-scrollbar { width: 6px; }
      ::-webkit-scrollbar-track { background: ${c.background}; }
      ::-webkit-scrollbar-thumb { background: ${c.surfaceLighter}; border-radius: 3px; }
    `;
    return;
  }

  // Dark mode — native base already matches, clear any light-mode vars
  document.body.style.backgroundColor = colors.background;
  styleEl.textContent = `
    :root {
      --color-bg-base: ${colors.bgBase};
      --color-bg-surface: ${colors.bgSurface};
      --color-bg-surface-2: ${colors.bgSurface2};
      --color-bg-parchment: ${colors.bgParchment};
      --color-text-primary: ${colors.textPrimary};
      --color-text-secondary: ${colors.textSecondary};
      --color-text-muted: ${colors.textMuted};
      --color-text-on-parchment: ${colors.textOnParchment};
      --color-accent: ${colors.accent};
      --color-accent-dark: ${colors.accentDark};
      --color-accent-glow: ${colors.accentGlow};
      --color-accent-muted: ${colors.accentMuted};
      --color-success: ${colors.success};
      --color-success-glow: ${colors.successGlow};
      --color-danger: ${colors.danger};
      --color-border: ${colors.border};
      --color-border-strong: ${colors.borderStrong};
      --color-border-focus: ${colors.borderFocus};
      --color-glass-bg: ${colors.glassBg};
      --color-glass-border: ${colors.glassBorder};
    }
    #root { background-color: ${colors.background} !important; }
    ::-webkit-scrollbar { width: 6px; }
    ::-webkit-scrollbar-track { background: ${colors.background}; }
    ::-webkit-scrollbar-thumb { background: ${colors.surfaceLighter}; border-radius: 3px; }
  `;
}

export default ThemeColorsContext;