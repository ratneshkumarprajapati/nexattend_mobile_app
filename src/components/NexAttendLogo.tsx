import React from 'react';
import {Image, StyleSheet, Text, View} from 'react-native';
import {ThemeColors, useTheme} from '@/application/theme';

const nexAttendIcon = require('../../assets/nexattend-logo-primary.png');
interface Props {
  compact?: boolean;
}

export function NexAttendLogo({compact = false}: Props): React.JSX.Element {
  const {colors} = useTheme();
  const styles = createStyles(colors);

  return (
    <View style={styles.row}>
      <View style={[styles.mark, compact && styles.compactMark]}>
        <Image
          accessibilityIgnoresInvertColors
          resizeMode="cover"
          source={nexAttendIcon}
          style={[styles.icon, compact && styles.compactIcon]}
        />
      </View>
      <View>
        <Text style={[styles.name, compact && styles.compactName]}>NexAttend</Text>
        {!compact ? <Text style={styles.caption}>Attendance System</Text> : null}
      </View>
    </View>
  );
}

const createStyles = (activeTheme: ThemeColors) => StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  mark: {
    width: 60,
    height: 60,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(96, 165, 250, 0.5)',
    backgroundColor: activeTheme.primary,
    overflow: 'hidden',
  },
  compactMark: {
    width: 46,
    height: 46,
    borderRadius: 12,
  },
  icon: {
    width: 60,
    height: 60,
  },
  compactIcon: {
    width: 46,
    height: 46,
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
