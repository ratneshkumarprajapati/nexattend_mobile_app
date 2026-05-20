import React from 'react';
import {MaterialIcons} from '@expo/vector-icons';
import {ActivityIndicator, Modal, Pressable, StyleSheet, Switch, Text, View} from 'react-native';
import {ThemeColors, useTheme} from '@/application/theme';
import {NexAttendLogo} from '@/components/NexAttendLogo';

interface Props {
  visible: boolean;
  studentName: string;
  studentEmail?: string;
  onClose: () => void;
  onOpenProfile: () => void;
  onOpenSettings: () => void;
  onLogout: () => void;
  loggingOut?: boolean;
}

export function AppMenu({
  visible,
  studentName,
  studentEmail,
  onClose,
  onOpenProfile,
  onOpenSettings,
  onLogout,
  loggingOut = false,
}: Props): React.JSX.Element {
  const {colors, mode, toggleTheme} = useTheme();
  const styles = createStyles(colors);

  return (
    <Modal animationType="fade" transparent visible={visible} onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable style={styles.drawer}>
          <View style={styles.brand}>
            <NexAttendLogo compact />
          </View>
          <View style={styles.profileSummary}>
            <Text style={styles.studentName}>{studentName}</Text>
            {studentEmail ? <Text style={styles.studentEmail}>{studentEmail}</Text> : null}
          </View>
          <MenuButton label="Profile" icon="person-outline" onPress={onOpenProfile} />
          <MenuButton label="Settings" icon="settings" onPress={onOpenSettings} />
          <View style={styles.appearanceRow}>
            <View style={styles.iconBox}>
              <MaterialIcons name="contrast" size={21} color={colors.text} />
            </View>
            <View style={styles.appearanceTextGroup}>
              <Text style={styles.menuText}>Appearance</Text>
              <Text style={styles.appearanceMeta}>{mode === 'dark' ? 'Dark theme' : 'Light theme'}</Text>
            </View>
            <Switch
              onValueChange={() => {
                toggleTheme().catch(error => {
                  console.warn('[Theme] toggle failed', error);
                });
              }}
              thumbColor={mode === 'dark' ? colors.text : colors.primary}
              trackColor={{false: colors.border, true: colors.primarySoft}}
              value={mode === 'dark'}
            />
          </View>
          <View style={styles.drawerFooter}>
            <MenuButton
              label="Logout"
              icon="logout"
              loading={loggingOut}
              onPress={onLogout}
              tone="danger"
            />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

interface MenuButtonProps {
  label: string;
  icon: React.ComponentProps<typeof MaterialIcons>['name'];
  onPress: () => void;
  loading?: boolean;
  tone?: 'default' | 'danger';
}

function MenuButton({
  label,
  icon,
  onPress,
  loading = false,
  tone = 'default',
}: MenuButtonProps): React.JSX.Element {
  const {colors} = useTheme();
  const styles = createStyles(colors);
  const iconColor = tone === 'danger' ? colors.danger : colors.text;

  return (
    <Pressable
      accessibilityRole="button"
      disabled={loading}
      onPress={onPress}
      style={({pressed}) => [styles.menuButton, pressed && styles.pressed, loading && styles.disabled]}>
      <View style={styles.iconBox}>
        {loading ? (
          <ActivityIndicator color={iconColor} size="small" />
        ) : (
          <MaterialIcons name={icon} size={21} color={iconColor} />
        )}
      </View>
      <Text style={[styles.menuText, tone === 'danger' && styles.dangerText]}>{label}</Text>
    </Pressable>
  );
}

const createStyles = (activeTheme: ThemeColors) => StyleSheet.create({
  overlay: {
    flex: 1,
    alignItems: 'flex-start',
    backgroundColor: activeTheme.overlay,
  },
  drawer: {
    width: 286,
    height: '100%',
    borderRightWidth: 1,
    borderRightColor: activeTheme.border,
    backgroundColor: activeTheme.panel,
    paddingTop: 54,
    paddingHorizontal: 16,
    gap: 12,
  },
  drawerFooter: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: activeTheme.border,
    paddingTop: 12,
  },
  brand: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: activeTheme.border,
    paddingBottom: 18,
  },
  profileSummary: {
    borderRadius: 8,
    backgroundColor: activeTheme.panelMuted,
    padding: 12,
    gap: 4,
  },
  studentName: {
    color: activeTheme.text,
    fontSize: 16,
    fontWeight: '900',
  },
  studentEmail: {
    color: activeTheme.mutedText,
    fontSize: 12,
    fontWeight: '700',
  },
  menuButton: {
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 8,
    paddingHorizontal: 10,
  },
  appearanceRow: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 8,
    paddingHorizontal: 10,
  },
  appearanceTextGroup: {
    flex: 1,
    gap: 2,
  },
  appearanceMeta: {
    color: activeTheme.mutedText,
    fontSize: 12,
    fontWeight: '700',
  },
  iconBox: {
    width: 34,
    height: 34,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: activeTheme.primarySoft,
  },
  menuText: {
    color: activeTheme.text,
    fontSize: 15,
    fontWeight: '800',
  },
  dangerText: {
    color: activeTheme.danger,
  },
  disabled: {
    opacity: 0.58,
  },
  pressed: {
    opacity: 0.75,
  },
});
