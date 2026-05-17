import React from 'react';
import {StyleSheet, Text, View} from 'react-native';

interface Props {
  label: string;
  value: string;
  tone?: 'neutral' | 'good' | 'warning';
}

export function StatusRow({label, value, tone = 'neutral'}: Props): React.JSX.Element {
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <Text style={[styles.value, styles[tone]]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#d7dce2',
  },
  label: {
    color: '#475569',
    fontSize: 14,
  },
  value: {
    flexShrink: 1,
    color: '#0f172a',
    fontSize: 14,
    fontWeight: '700',
    textAlign: 'right',
  },
  neutral: {
    color: '#0f172a',
  },
  good: {
    color: '#15803d',
  },
  warning: {
    color: '#b45309',
  },
});
