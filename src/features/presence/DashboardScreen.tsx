import React, {useEffect, useRef, useState} from 'react';
import {
  Animated,
  Easing,
  Linking,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {ThemeColors, useTheme} from '@/application/theme';
import {AppMenu} from '@/components/AppMenu';
import {PrimaryButton} from '@/components/PrimaryButton';
import {NexAttendLogo} from '@/components/NexAttendLogo';
import {ServerSettingsModal} from '@/components/ServerSettingsModal';
import {StatusRow} from '@/components/StatusRow';
import {signOut} from '@/features/auth/authSlice';
import {usePresenceMonitoring} from '@/hooks/usePresenceMonitoring';
import {presenceEngine} from '@/services/presence/presenceEngine';
import {wifiService} from '@/services/wifi/wifiService';
import {useAppDispatch, useAppSelector} from '@/store/hooks';

export function DashboardScreen(): React.JSX.Element {
  const {colors} = useTheme();
  const styles = createStyles(colors);
  const dispatch = useAppDispatch();
  const auth = useAppSelector(state => state.auth.session);
  const device = useAppSelector(state => state.device);
  const presence = useAppSelector(state => state.presence);
  const [refreshing, setRefreshing] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [introAnim] = useState(() => new Animated.Value(0));
  const lastAutoCheckInKey = useRef<string | null>(null);
  const {start, starting, stopping, stop} = usePresenceMonitoring();
  const checkedIn = presence.status === 'connected';
  const attendanceLoading = checkedIn ? stopping : starting;

  useEffect(() => {
    Animated.timing(introAnim, {
      toValue: 1,
      duration: 360,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
    start().catch(error => {
      console.warn('[Presence] auto-start failed', error);
    });
  }, [introAnim, start]);

  useEffect(() => {
    const lastWifi = presence.lastWifi;
    if (!lastWifi || !wifiService.isCampusWifi(lastWifi)) {
      lastAutoCheckInKey.current = null;
      return;
    }

    const autoCheckInKey = `${lastWifi.ssid ?? 'unknown'}:${lastWifi.ipAddress ?? 'no-ip'}`;
    if (checkedIn || lastAutoCheckInKey.current === autoCheckInKey) {
      return;
    }

    lastAutoCheckInKey.current = autoCheckInKey;
    presenceEngine.evaluate(lastWifi).catch(error => {
      console.warn('[Presence] auto check-in failed', error);
    });
  }, [checkedIn, presence.lastWifi]);

  const refresh = async (): Promise<void> => {
    setRefreshing(true);
    await presenceEngine.evaluate();
    setRefreshing(false);
  };

  const openLocationSettings = async (): Promise<void> => {
    if (Platform.OS === 'android' && Linking.sendIntent) {
      await Linking.sendIntent('android.settings.LOCATION_SOURCE_SETTINGS');
      return;
    }

    await Linking.openSettings();
  };

  const logout = async (): Promise<void> => {
    setLoggingOut(true);
    try {
      await stop();
    } finally {
      dispatch(signOut());
      setLoggingOut(false);
    }
  };

  const toggleAttendance = async (): Promise<void> => {
    if (checkedIn) {
      await stop();
      return;
    }

    await start();
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <AppMenu
        visible={menuOpen}
        studentName={auth?.student.name ?? 'Student'}
        studentEmail={auth?.student.email}
        onClose={() => setMenuOpen(false)}
        onOpenProfile={() => {
          setMenuOpen(false);
          setProfileOpen(true);
        }}
        onOpenSettings={() => {
          setMenuOpen(false);
          setSettingsOpen(true);
        }}
        onLogout={() => {
          setMenuOpen(false);
          logout().catch(error => {
            console.warn('[Auth] logout failed', error);
          });
        }}
        loggingOut={loggingOut}
      />
      <ServerSettingsModal
        visible={settingsOpen}
        onClose={() => setSettingsOpen(false)}
      />
      <Modal
        animationType="fade"
        transparent
        visible={profileOpen}
        onRequestClose={() => setProfileOpen(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.profileCard}>
            <View style={styles.profileHeader}>
              <Text style={styles.profileTitle}>Profile</Text>
              <Pressable
                accessibilityLabel="Close profile"
                accessibilityRole="button"
                onPress={() => setProfileOpen(false)}
                style={({pressed}) => [styles.iconButton, pressed && styles.pressed]}>
                <Text style={styles.iconText}>X</Text>
              </Pressable>
            </View>
            <StatusRow label="Name" value={auth?.student.name ?? 'Student'} />
            <StatusRow label="Email" value={auth?.student.email ?? 'Unavailable'} />
            <StatusRow label="Phone" value={auth?.student.phoneNo ?? 'Unavailable'} />
            <StatusRow label="Enrollment" value={auth?.student.enrollmentNo ?? 'Unavailable'} />
          </View>
        </View>
      </Modal>
      <ScrollView
        contentContainerStyle={styles.screen}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}>
        <Animated.View
          style={[
            styles.contentShell,
            {
              opacity: introAnim,
              transform: [
                {
                  translateY: introAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [14, 0],
                  }),
                },
              ],
            },
          ]}>
          <View style={styles.topBar}>
            <Pressable
              accessibilityLabel="Open menu"
              accessibilityRole="button"
              onPress={() => setMenuOpen(true)}
              style={({pressed}) => [styles.menuButton, pressed && styles.pressed]}>
              <View style={styles.menuLine} />
              <View style={styles.menuLine} />
              <View style={styles.menuLine} />
            </Pressable>
            <NexAttendLogo compact />
            <Text style={styles.badge}>{presence.status}</Text>
          </View>

          <View style={styles.hero}>
            <View>
              <Text style={styles.eyebrow}>Live attendance</Text>
              <Text style={styles.title}>Presence</Text>
              <Text style={styles.student}>{auth?.student.name ?? 'Student'}</Text>
            </View>
            <View
              style={[
                styles.statusDot,
                presence.status === 'connected' ? styles.statusDotConnected : styles.statusDotMuted,
              ]}
            />
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Current Signals</Text>
            <StatusRow
              label="WiFi SSID"
              value={presence.lastWifi?.ssid ?? 'Unavailable'}
              tone={presence.lastWifi?.ssid ? 'neutral' : 'warning'}
            />
            <StatusRow
              label="SSID issue"
              value={
                presence.lastWifi?.ssidIssue === 'location-services-off'
                  ? 'Location service is off'
                  : presence.lastWifi?.ssidIssue ?? 'None'
              }
              tone={presence.lastWifi?.ssidIssue ? 'warning' : 'good'}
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
            {presence.lastWifi?.ssidIssue === 'location-services-off' ? (
              <PrimaryButton
                label="Open Location Settings"
                onPress={openLocationSettings}
                style={styles.locationButton}
              />
            ) : null}
            <PrimaryButton
              label={checkedIn ? 'Check Out' : 'Check In'}
              loading={attendanceLoading}
              onPress={toggleAttendance}
              style={checkedIn ? styles.checkoutButton : undefined}
            />
          </View>
        </Animated.View>
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (activeTheme: ThemeColors) => StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: activeTheme.background,
  },
  screen: {
    padding: 20,
    paddingBottom: 32,
  },
  contentShell: {
    gap: 18,
  },
  topBar: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
  },
  menuButton: {
    width: 46,
    height: 46,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    borderWidth: 1,
    borderColor: activeTheme.border,
    backgroundColor: activeTheme.panel,
  },
  menuLine: {
    width: 20,
    height: 2,
    borderRadius: 2,
    backgroundColor: activeTheme.text,
  },
  hero: {
    minHeight: 132,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: activeTheme.border,
    backgroundColor: activeTheme.panel,
    padding: 18,
  },
  eyebrow: {
    color: activeTheme.primary,
    fontSize: 12,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  title: {
    marginTop: 6,
    color: activeTheme.text,
    fontSize: 34,
    fontWeight: '900',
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
  statusDot: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 3,
    borderColor: activeTheme.panel,
  },
  statusDotConnected: {
    backgroundColor: activeTheme.success,
  },
  statusDotMuted: {
    backgroundColor: activeTheme.mutedText,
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
  checkoutButton: {
    backgroundColor: activeTheme.success,
  },
  locationButton: {
    backgroundColor: activeTheme.warning,
  },
  error: {
    color: activeTheme.danger,
    fontSize: 13,
  },
  modalOverlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: activeTheme.overlay,
    padding: 20,
  },
  profileCard: {
    width: '100%',
    gap: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: activeTheme.border,
    backgroundColor: activeTheme.panel,
    padding: 16,
  },
  profileHeader: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  profileTitle: {
    color: activeTheme.text,
    fontSize: 24,
    fontWeight: '900',
  },
  iconButton: {
    width: 38,
    height: 38,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: activeTheme.panelMuted,
  },
  iconText: {
    color: activeTheme.text,
    fontSize: 15,
    fontWeight: '900',
  },
  pressed: {
    opacity: 0.75,
  },
});
