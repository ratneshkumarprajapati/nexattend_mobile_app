import React, {useEffect, useState} from 'react';
import {RefreshControl, ScrollView, StyleSheet, Text, View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {activeTheme} from '@/application/theme';
import {PrimaryButton} from '@/components/PrimaryButton';
import {NexAttendLogo} from '@/components/NexAttendLogo';
import {StatusRow} from '@/components/StatusRow';
import {signOut} from '@/features/auth/authSlice';
import {usePresenceMonitoring} from '@/hooks/usePresenceMonitoring';
import {presenceEngine} from '@/services/presence/presenceEngine';
import {useAppDispatch, useAppSelector} from '@/store/hooks';

export function DashboardScreen(): React.JSX.Element {
  const dispatch = useAppDispatch();
  const auth = useAppSelector(state => state.auth.session);
  const device = useAppSelector(state => state.device);
  const presence = useAppSelector(state => state.presence);
  const [refreshing, setRefreshing] = useState(false);
  const {start, starting, stop} = usePresenceMonitoring();

  useEffect(() => {
    start().catch(error => {
      console.warn('[Presence] auto-start failed', error);
    });
  }, [start]);

  const refresh = async (): Promise<void> => {
    setRefreshing(true);
    await presenceEngine.evaluate();
    setRefreshing(false);
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.screen}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}>
        <View style={styles.header}>
          <View>
            <NexAttendLogo compact />
            <Text style={styles.title}>Presence</Text>
            <Text style={styles.student}>{auth?.student.name ?? 'Student'}</Text>
          </View>
          <Text style={styles.badge}>{presence.status}</Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Current Signals</Text>
          <StatusRow
            label="WiFi SSID"
            value={presence.lastWifi?.ssid ?? 'Unavailable'}
            tone={presence.lastWifi?.ssid ? 'neutral' : 'warning'}
          />
          <StatusRow
            label="Campus match"
            value={presence.status === 'connected' ? 'Yes' : 'No'}
            tone={presence.status === 'connected' ? 'good' : 'warning'}
          />
          <StatusRow
            label="Internet"
            value={presence.lastWifi?.isInternetReachable === false ? 'Limited' : 'Reachable'}
          />
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Trusted Device</Text>
          <StatusRow
            label="Registration"
            value={device.registeredDevice?.trusted ? 'Trusted' : device.loading ? 'Registering' : 'Pending'}
            tone={device.registeredDevice?.trusted ? 'good' : 'warning'}
          />
          <StatusRow label="Device" value={device.registeredDevice?.deviceName ?? 'Registered after signup'} />
        </View>

        {presence.error ? <Text style={styles.error}>{presence.error}</Text> : null}

        <View style={styles.actions}>
          <PrimaryButton
            label="Start monitoring"
            loading={starting}
            onPress={start}
          />
          <PrimaryButton
            label="Stop"
            onPress={stop}
            style={styles.secondaryButton}
          />
          <PrimaryButton
            label="Logout"
            onPress={() => {
              dispatch(signOut());
            }}
            style={styles.logoutButton}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: activeTheme.background,
  },
  screen: {
    gap: 22,
    padding: 20,
  },
  header: {
    minHeight: 72,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
  },
  title: {
    marginTop: 18,
    color: activeTheme.text,
    fontSize: 30,
    fontWeight: '800',
  },
  student: {
    color: activeTheme.mutedText,
    fontSize: 15,
  },
  badge: {
    borderRadius: 8,
    backgroundColor: activeTheme.primarySoft,
    color: activeTheme.text,
    overflow: 'hidden',
    paddingHorizontal: 10,
    paddingVertical: 6,
    fontSize: 13,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  section: {
    gap: 6,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: activeTheme.border,
    backgroundColor: activeTheme.panel,
    padding: 16,
  },
  sectionTitle: {
    color: activeTheme.text,
    fontSize: 18,
    fontWeight: '800',
  },
  actions: {
    gap: 12,
  },
  secondaryButton: {
    backgroundColor: '#0f766e',
  },
  logoutButton: {
    backgroundColor: activeTheme.panelMuted,
  },
  error: {
    color: activeTheme.danger,
    fontSize: 13,
  },
});
