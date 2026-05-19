import React, {useEffect, useState} from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {ThemeColors, useTheme} from '@/application/theme';
import {
  appConfig,
  resetServerSettings,
  saveServerSettings,
} from '@/application/config';
import {ServerSettings} from '@/types/env';

interface Props {
  visible: boolean;
  onClose: () => void;
  onSaved?: () => void;
}

export function ServerSettingsModal({
  visible,
  onClose,
  onSaved,
}: Props): React.JSX.Element {
  const {colors} = useTheme();
  const insets = useSafeAreaInsets();
  const styles = createStyles(colors);
  const [form, setForm] = useState<ServerSettings>(appConfig.serverSettings);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | undefined>();

  useEffect(() => {
    if (visible) {
      setForm(appConfig.serverSettings);
      setMessage(undefined);
    }
  }, [visible]);

  const updateField = (key: keyof ServerSettings, value: string): void => {
    setForm(current => ({...current, [key]: value}));
  };

  const updateWifiSsids = (value: string): void => {
    setForm(current => ({
      ...current,
      campusWifiSsids: value
        .split(/[\n,]/)
        .map(ssid => ssid.trim())
        .filter(Boolean),
    }));
  };

  const save = async (): Promise<void> => {
    setSaving(true);
    setMessage(undefined);
    try {
      const settings = await saveServerSettings(form);
      setForm(settings);
      setMessage('Server settings saved.');
      onSaved?.();
    } catch (error) {
      console.warn('[Settings] save failed', error);
      setMessage('Unable to save settings.');
    } finally {
      setSaving(false);
    }
  };

  const reset = async (): Promise<void> => {
    setSaving(true);
    setMessage(undefined);
    try {
      const settings = await resetServerSettings();
      setForm(settings);
      setMessage('Default server settings restored.');
      onSaved?.();
    } catch (error) {
      console.warn('[Settings] reset failed', error);
      setMessage('Unable to reset settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal animationType="slide" transparent visible={visible} onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View>
              <Text style={styles.title}>Settings</Text>
              <Text style={styles.subtitle}>Connection and campus WiFi</Text>
            </View>
            <Pressable
              accessibilityLabel="Close settings"
              accessibilityRole="button"
              onPress={onClose}
              style={({pressed}) => [styles.iconButton, pressed && styles.pressed]}>
              <Text style={styles.iconText}>X</Text>
            </Pressable>
          </View>

          <ScrollView
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled">
            <Field
              autoCapitalize="none"
              label="Main server URL"
              placeholder="http://192.168.1.3"
              value={form.mainServerUrl}
              onChangeText={value => updateField('mainServerUrl', value)}
            />
            <Field
              keyboardType="number-pad"
              label="Main server port"
              placeholder="4000"
              value={form.mainServerPort}
              onChangeText={value => updateField('mainServerPort', value)}
            />
            <Field
              autoCapitalize="none"
              label="Adapter URL"
              placeholder="http://192.168.1.3"
              value={form.adapterServerUrl}
              onChangeText={value => updateField('adapterServerUrl', value)}
            />
            <Field
              keyboardType="number-pad"
              label="Adapter port"
              placeholder="5200"
              value={form.adapterServerPort}
              onChangeText={value => updateField('adapterServerPort', value)}
            />
            <Field
              autoCapitalize="none"
              label="Allowed WiFi names"
              multiline
              placeholder="Library_WiFi, Lab_WiFi"
              style={styles.multilineInput}
              value={form.campusWifiSsids.join('\n')}
              onChangeText={updateWifiSsids}
            />
            <View style={styles.preview}>
              <Text style={styles.previewLabel}>Main API</Text>
              <Text style={styles.previewText}>{appConfig.apiBaseUrl}</Text>
              <Text style={styles.previewLabel}>Mobile adapter</Text>
              <Text style={styles.previewText}>{appConfig.mobileDeviceEventsUrl}</Text>
              <Text style={styles.previewLabel}>Event WiFi allowlist</Text>
              <Text style={styles.previewText}>{form.campusWifiSsids.join(', ')}</Text>
            </View>

          </ScrollView>

          <View style={[styles.footer, {paddingBottom: Math.max(insets.bottom, 14)}]}>
            {message ? <Text style={styles.message}>{message}</Text> : null}
            <View style={styles.actions}>
              <Pressable
                accessibilityRole="button"
                disabled={saving}
                onPress={save}
                style={({pressed}) => [styles.saveButton, pressed && styles.pressed, saving && styles.disabled]}>
                <Text style={styles.saveText}>{saving ? 'Saving...' : 'Save'}</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                disabled={saving}
                onPress={reset}
                style={({pressed}) => [styles.resetButton, pressed && styles.pressed, saving && styles.disabled]}>
                <Text style={styles.resetText}>Reset</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

interface FieldProps extends React.ComponentProps<typeof TextInput> {
  label: string;
}

function Field({label, style, placeholderTextColor, ...props}: FieldProps): React.JSX.Element {
  const {colors} = useTheme();
  const styles = createStyles(colors);

  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        placeholderTextColor={placeholderTextColor ?? colors.mutedText}
        style={[styles.input, style]}
        {...props}
      />
    </View>
  );
}

const createStyles = (activeTheme: ThemeColors) => StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: activeTheme.overlay,
  },
  sheet: {
    maxHeight: '86%',
    borderTopLeftRadius: 14,
    borderTopRightRadius: 14,
    borderWidth: 1,
    borderColor: activeTheme.border,
    backgroundColor: activeTheme.panel,
    overflow: 'hidden',
  },
  header: {
    minHeight: 72,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: activeTheme.border,
    paddingHorizontal: 18,
  },
  title: {
    color: activeTheme.text,
    fontSize: 24,
    fontWeight: '900',
  },
  subtitle: {
    marginTop: 2,
    color: activeTheme.mutedText,
    fontSize: 13,
    fontWeight: '700',
  },
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: activeTheme.panelMuted,
  },
  iconText: {
    color: activeTheme.text,
    fontSize: 16,
    fontWeight: '900',
  },
  content: {
    gap: 14,
    padding: 18,
    paddingBottom: 20,
  },
  field: {
    gap: 6,
  },
  label: {
    color: activeTheme.mutedText,
    fontSize: 12,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  input: {
    minHeight: 50,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: activeTheme.border,
    backgroundColor: activeTheme.input,
    color: activeTheme.text,
    paddingHorizontal: 14,
    fontSize: 16,
  },
  multilineInput: {
    minHeight: 88,
    paddingTop: 12,
    textAlignVertical: 'top',
  },
  preview: {
    gap: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: activeTheme.border,
    backgroundColor: activeTheme.panelMuted,
    padding: 12,
  },
  previewLabel: {
    color: activeTheme.mutedText,
    fontSize: 11,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  previewText: {
    color: activeTheme.primary,
    fontSize: 12,
    fontWeight: '700',
  },
  message: {
    color: activeTheme.success,
    fontSize: 13,
    fontWeight: '800',
  },
  footer: {
    gap: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: activeTheme.border,
    backgroundColor: activeTheme.panel,
    paddingHorizontal: 18,
    paddingTop: 12,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
  },
  saveButton: {
    minHeight: 48,
    flex: 1,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: activeTheme.primary,
  },
  resetButton: {
    minHeight: 48,
    flex: 1,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: activeTheme.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: activeTheme.panelMuted,
  },
  saveText: {
    color: activeTheme.onPrimary,
    fontSize: 15,
    fontWeight: '900',
  },
  resetText: {
    color: activeTheme.mutedText,
    fontSize: 15,
    fontWeight: '900',
  },
  disabled: {
    opacity: 0.55,
  },
  pressed: {
    opacity: 0.75,
  },
});
