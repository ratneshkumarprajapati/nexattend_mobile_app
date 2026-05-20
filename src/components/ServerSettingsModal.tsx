import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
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

const parseWifiSsids = (value: string): string[] => {
  const seen = new Set<string>();
  const ssids: string[] = [];

  for (const rawSsid of value.split(/[\n,]/)) {
    const ssid = rawSsid.trim();
    const key = ssid.toLowerCase();
    if (!ssid || seen.has(key)) {
      continue;
    }

    seen.add(key);
    ssids.push(ssid);
  }

  return ssids;
};

const mergeWifiSsids = (currentSsids: string[], nextSsids: string[]): string[] => {
  const seen = new Set<string>();
  const mergedSsids: string[] = [];

  for (const ssid of [...currentSsids, ...nextSsids]) {
    const trimmedSsid = ssid.trim();
    const key = trimmedSsid.toLowerCase();
    if (!trimmedSsid || seen.has(key)) {
      continue;
    }

    seen.add(key);
    mergedSsids.push(trimmedSsid);
  }

  return mergedSsids;
};

export function ServerSettingsModal({
  visible,
  onClose,
  onSaved,
}: Props): React.JSX.Element {
  const {colors} = useTheme();
  const insets = useSafeAreaInsets();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [form, setForm] = useState<ServerSettings>(appConfig.serverSettings);
  const [wifiDraft, setWifiDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | undefined>();
  const draftWifiSsids = useMemo(() => parseWifiSsids(wifiDraft), [wifiDraft]);
  const canAddWifi = draftWifiSsids.length > 0;

  useEffect(() => {
    if (visible) {
      setForm(appConfig.serverSettings);
      setWifiDraft('');
      setMessage(undefined);
    }
  }, [visible]);

  const updateField = (key: keyof ServerSettings, value: string): void => {
    setForm(current => ({...current, [key]: value}));
  };

  const updateWifiSsids = useCallback((value: string): void => {
    setWifiDraft(value);
  }, []);

  const addWifiSsids = (): void => {
    if (!draftWifiSsids.length) {
      return;
    }

    setForm(current => ({
      ...current,
      campusWifiSsids: mergeWifiSsids(current.campusWifiSsids, draftWifiSsids),
    }));
    setWifiDraft('');
  };

  const removeWifiSsid = (ssidToRemove: string): void => {
    const nextSsids = form.campusWifiSsids.filter(ssid => ssid !== ssidToRemove);
    setForm(current => ({...current, campusWifiSsids: nextSsids}));
  };

  const save = async (): Promise<void> => {
    setSaving(true);
    setMessage(undefined);
    try {
      const nextWifiSsids = mergeWifiSsids(form.campusWifiSsids, draftWifiSsids);
      const settings = await saveServerSettings({...form, campusWifiSsids: nextWifiSsids});
      setForm(settings);
      setWifiDraft('');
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
      setWifiDraft('');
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
      <KeyboardAvoidingView
        behavior="padding"
        keyboardVerticalOffset={Platform.OS === 'ios' ? insets.top : 0}
        style={styles.overlay}>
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
            keyboardDismissMode="on-drag"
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
              label="Add WiFi name"
              helperText="Add one name, or paste several separated by commas."
              placeholder="Library_WiFi"
              value={wifiDraft}
              onChangeText={updateWifiSsids}
              onSubmitEditing={addWifiSsids}
              returnKeyType="done"
            />
            <Pressable
              accessibilityRole="button"
              disabled={!canAddWifi}
              onPress={addWifiSsids}
              style={({pressed}) => [
                styles.addWifiButton,
                pressed && styles.pressed,
                !canAddWifi && styles.disabled,
              ]}>
              <Text style={styles.addWifiText}>Add WiFi Name</Text>
            </Pressable>
            {form.campusWifiSsids.length ? (
              <View style={styles.chipRow}>
                {form.campusWifiSsids.map(ssid => (
                  <Pressable
                    key={ssid}
                    accessibilityLabel={`Remove ${ssid}`}
                    accessibilityRole="button"
                    onPress={() => removeWifiSsid(ssid)}
                    style={({pressed}) => [styles.chip, pressed && styles.pressed]}>
                    <Text style={styles.chipText}>{ssid}</Text>
                    <Text style={styles.chipRemove}>X</Text>
                  </Pressable>
                ))}
              </View>
            ) : null}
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
      </KeyboardAvoidingView>
    </Modal>
  );
}

interface FieldProps extends React.ComponentProps<typeof TextInput> {
  label: string;
  helperText?: string;
}

function Field({
  label,
  helperText,
  style,
  placeholderTextColor,
  ...props
}: FieldProps): React.JSX.Element {
  const {colors} = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        placeholderTextColor={placeholderTextColor ?? colors.mutedText}
        style={[styles.input, style]}
        {...props}
      />
      {helperText ? <Text style={styles.helperText}>{helperText}</Text> : null}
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
    minHeight: 104,
    paddingTop: 12,
    textAlignVertical: 'top',
  },
  addWifiButton: {
    minHeight: 44,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: activeTheme.primary,
  },
  addWifiText: {
    color: activeTheme.onPrimary,
    fontSize: 14,
    fontWeight: '900',
  },
  helperText: {
    color: activeTheme.mutedText,
    fontSize: 12,
    fontWeight: '600',
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    minHeight: 36,
    maxWidth: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: activeTheme.border,
    backgroundColor: activeTheme.primarySoft,
    paddingHorizontal: 10,
  },
  chipText: {
    maxWidth: 220,
    color: activeTheme.text,
    fontSize: 13,
    fontWeight: '800',
  },
  chipRemove: {
    color: activeTheme.mutedText,
    fontSize: 12,
    fontWeight: '900',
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
