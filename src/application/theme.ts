export const theme = {
  dark: {
    background: '#050914',
    panel: '#0b1220',
    panelMuted: '#101827',
    text: '#f8fafc',
    mutedText: '#94a3b8',
    border: '#1e293b',
    input: '#0f172a',
    primary: '#2f6ff2',
    primarySoft: '#132c61',
    danger: '#f87171',
    success: '#22c55e',
  },
  light: {
    background: '#f7faff',
    panel: '#ffffff',
    panelMuted: '#eef4ff',
    text: '#0f172a',
    mutedText: '#475569',
    border: '#cbd5e1',
    input: '#ffffff',
    primary: '#2f6ff2',
    primarySoft: '#dbeafe',
    danger: '#b91c1c',
    success: '#15803d',
  },
} as const;

export const activeTheme = theme.dark;
