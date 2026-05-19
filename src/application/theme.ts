import AsyncStorage from '@react-native-async-storage/async-storage';
import React, {createContext, useCallback, useContext, useEffect, useMemo, useState} from 'react';

export const theme = {
  dark: {
    background: '#050914',
    panel: '#0b1220',
    panelMuted: '#101827',
    text: '#f8fafc',
    onPrimary: '#ffffff',
    mutedText: '#94a3b8',
    border: '#1e293b',
    input: '#0f172a',
    primary: '#2f6ff2',
    primarySoft: '#132c61',
    danger: '#f87171',
    success: '#22c55e',
    warning: '#fbbf24',
    disabled: '#334155',
    overlay: 'rgba(2, 6, 23, 0.74)',
  },
  light: {
    background: '#f7faff',
    panel: '#ffffff',
    panelMuted: '#eef4ff',
    text: '#0f172a',
    onPrimary: '#ffffff',
    mutedText: '#475569',
    border: '#cbd5e1',
    input: '#ffffff',
    primary: '#2f6ff2',
    primarySoft: '#dbeafe',
    danger: '#b91c1c',
    success: '#15803d',
    warning: '#b45309',
    disabled: '#94a3b8',
    overlay: 'rgba(15, 23, 42, 0.42)',
  },
} as const;

export type ThemeMode = keyof typeof theme;
export type ThemeColors = {
  [Key in keyof typeof theme.dark]: string;
};

const THEME_STORAGE_KEY = 'nexattend.appearance.theme';

interface ThemeContextValue {
  colors: ThemeColors;
  mode: ThemeMode;
  toggleTheme: () => Promise<void>;
}

const ThemeContext = createContext<ThemeContextValue>({
  colors: theme.dark,
  mode: 'dark',
  toggleTheme: async () => undefined,
});

export function ThemeProvider({children}: React.PropsWithChildren): React.JSX.Element {
  const [mode, setMode] = useState<ThemeMode>('dark');

  useEffect(() => {
    AsyncStorage.getItem(THEME_STORAGE_KEY)
      .then(value => {
        if (value === 'light' || value === 'dark') {
          setMode(value);
        }
      })
      .catch(error => {
        console.warn('[Theme] hydrate failed', error);
      });
  }, []);

  const toggleTheme = useCallback(async (): Promise<void> => {
    const nextMode: ThemeMode = mode === 'dark' ? 'light' : 'dark';
    setMode(nextMode);
    await AsyncStorage.setItem(THEME_STORAGE_KEY, nextMode);
  }, [mode]);

  const value = useMemo(
    () => ({
      colors: theme[mode],
      mode,
      toggleTheme,
    }),
    [mode, toggleTheme],
  );

  return React.createElement(ThemeContext.Provider, {value}, children);
}

export const useTheme = (): ThemeContextValue => useContext(ThemeContext);
