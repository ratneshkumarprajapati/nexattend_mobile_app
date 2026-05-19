import React, {useEffect, useState} from 'react';
import {Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import {ThemeColors, useTheme} from '@/application/theme';
import {appConfig} from '@/application/config';
import {phoneLogger, PhoneLogEntry} from '@/services/debug/phoneLogger';

export function DebugLogPanel(): React.JSX.Element {
  const {colors} = useTheme();
  const styles = createStyles(colors);
  const [open, setOpen] = useState(false);
  const [logs, setLogs] = useState<PhoneLogEntry[]>(phoneLogger.getSnapshot());

  useEffect(() => phoneLogger.subscribe(setLogs), []);

  return (
    <View style={styles.container}>
      <Pressable
        accessibilityRole="button"
        onPress={() => setOpen(current => !current)}
        style={({pressed}) => [styles.header, pressed && styles.pressed]}>
        <Text style={styles.headerText}>Phone logs</Text>
        <Text style={styles.headerMeta}>{open ? 'Hide' : `${logs.length} items`}</Text>
      </Pressable>

      {open ? (
        <View style={styles.body}>
          <Text style={styles.apiText}>API: {appConfig.apiBaseUrl}</Text>
          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              onPress={() => phoneLogger.clear()}
              style={({pressed}) => [styles.clearButton, pressed && styles.pressed]}>
              <Text style={styles.clearText}>Clear</Text>
            </Pressable>
          </View>
          <ScrollView style={styles.logList} nestedScrollEnabled>
            {logs.length === 0 ? (
              <Text style={styles.emptyText}>No phone logs yet.</Text>
            ) : (
              logs.map(log => (
                <View key={log.id} style={styles.logItem}>
                  <Text style={[styles.logTitle, styles[log.level]]}>
                    {log.at} [{log.level}] {log.message}
                  </Text>
                  {log.details ? <Text style={styles.logDetails}>{log.details}</Text> : null}
                </View>
              ))
            )}
          </ScrollView>
        </View>
      ) : null}
    </View>
  );
}

const createStyles = (activeTheme: ThemeColors) => StyleSheet.create({
  container: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: activeTheme.border,
    backgroundColor: activeTheme.panelMuted,
    overflow: 'hidden',
  },
  header: {
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
  },
  headerText: {
    color: activeTheme.text,
    fontSize: 13,
    fontWeight: '900',
  },
  headerMeta: {
    color: activeTheme.mutedText,
    fontSize: 12,
    fontWeight: '700',
  },
  body: {
    gap: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: activeTheme.border,
    padding: 10,
  },
  apiText: {
    color: activeTheme.primary,
    fontSize: 11,
    fontWeight: '700',
  },
  actions: {
    alignItems: 'flex-end',
  },
  clearButton: {
    borderRadius: 6,
    borderWidth: 1,
    borderColor: activeTheme.border,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  clearText: {
    color: activeTheme.mutedText,
    fontSize: 12,
    fontWeight: '800',
  },
  logList: {
    maxHeight: 190,
  },
  logItem: {
    gap: 3,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: activeTheme.border,
    paddingVertical: 7,
  },
  logTitle: {
    fontSize: 11,
    fontWeight: '900',
  },
  info: {
    color: activeTheme.text,
  },
  warn: {
    color: activeTheme.warning,
  },
  error: {
    color: activeTheme.danger,
  },
  logDetails: {
    color: activeTheme.mutedText,
    fontSize: 11,
    lineHeight: 16,
  },
  emptyText: {
    color: activeTheme.mutedText,
    fontSize: 12,
  },
  pressed: {
    opacity: 0.75,
  },
});
