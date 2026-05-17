import React, {useEffect, useState} from 'react';
import {RefreshControl, ScrollView, StyleSheet, Text, View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {PrimaryButton} from '@/components/PrimaryButton';
import {StatusRow} from '@/components/StatusRow';
import {signOut} from '@/features/auth/authSlice';
import {registerCurrentDevice} from '@/features/device/deviceSlice';
import {usePresenceMonitoring} from '@/hooks/usePresenceMonitoring';
import {presenceEngine} from '@/services/presence/presenceEngine';
import {useAppDispatch, useAppSelector} from '@/store/hooks';

export function DashboardScreen(): React.JSX.Element {
  const dispatch = useAppDispatch();
  const auth = useAppSelector(state => state.auth.session);
  const device = useAppSelector(state => state.device);
  const presence = useAppSelector(state => state.presence);
  const [refreshing, setRefreshing] = useState(false);
  const monitoring = usePresenceMonitoring();

  useEffect(() => {
    dispatch(registerCurrentDevice());
    presenceEngine.evaluate();
  }, [dispatch]);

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
          <StatusRow label="Device ID" value={device.registeredDevice?.deviceId ?? 'Not registered'} />
        </View>

        {presence.error ? <Text style={styles.error}>{presence.error}</Text> : null}

        <View style={styles.actions}>
          <PrimaryButton
            label="Start monitoring"
            loading={monitoring.starting}
            onPress={monitoring.start}
          />
          <PrimaryButton
            label="Stop"
            onPress={monitoring.stop}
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
    backgroundColor: '#f7f7f4',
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
    color: '#0f172a',
    fontSize: 30,
    fontWeight: '800',
  },
  student: {
    color: '#475569',
    fontSize: 15,
  },
  badge: {
    borderRadius: 8,
    backgroundColor: '#e0f2fe',
    color: '#075985',
    overflow: 'hidden',
    paddingHorizontal: 10,
    paddingVertical: 6,
    fontSize: 13,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  section: {
    gap: 6,
  },
  sectionTitle: {
    color: '#0f172a',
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
    backgroundColor: '#334155',
  },
  error: {
    color: '#b91c1c',
    fontSize: 13,
  },
});
