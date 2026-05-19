import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {ThemeColors, useTheme} from '@/application/theme';

interface Props {
  label: string;
  value: string;
  tone?: 'neutral' | 'good' | 'warning';
}

export function StatusRow({label, value, tone = 'neutral'}: Props): React.JSX.Element {
  const {colors} = useTheme();
  const styles = createStyles(colors);

  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <Text style={[styles.value, styles[tone]]}>{value}</Text>
    </View>
  );
}

const createStyles = (activeTheme: ThemeColors) => StyleSheet.create({
  row: {
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: activeTheme.border,
  },
  label: {
    color: activeTheme.mutedText,
    fontSize: 14,
  },
  value: {
    flexShrink: 1,
    color: activeTheme.text,
    fontSize: 14,
    fontWeight: '700',
    textAlign: 'right',
  },
  neutral: {
    color: activeTheme.text,
  },
  good: {
    color: activeTheme.success,
  },
  warning: {
    color: activeTheme.warning,
  },
});
