import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {activeTheme} from '@/application/theme';

interface Props {
  compact?: boolean;
}

export function NexAttendLogo({compact = false}: Props): React.JSX.Element {
  return (
    <View style={styles.row}>
      <View style={[styles.mark, compact && styles.compactMark]}>
        <Text style={[styles.markText, compact && styles.compactMarkText]}>NA</Text>
      </View>
      <View>
        <Text style={[styles.name, compact && styles.compactName]}>NexAttend</Text>
        {!compact ? <Text style={styles.caption}>Presence intelligence</Text> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  mark: {
    width: 58,
    height: 58,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: activeTheme.primary,
    backgroundColor: activeTheme.primarySoft,
  },
  compactMark: {
    width: 44,
    height: 44,
    borderRadius: 10,
  },
  markText: {
    color: activeTheme.text,
    fontSize: 20,
    fontWeight: '900',
  },
  compactMarkText: {
    fontSize: 15,
  },
  name: {
    color: activeTheme.text,
    fontSize: 34,
    fontWeight: '900',
    letterSpacing: 0,
  },
  compactName: {
    fontSize: 22,
  },
  caption: {
    marginTop: 4,
    color: activeTheme.mutedText,
    fontSize: 14,
    fontWeight: '600',
  },
});
