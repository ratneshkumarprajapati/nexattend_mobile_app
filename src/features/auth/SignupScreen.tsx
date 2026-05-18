import React, {useEffect, useState} from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {activeTheme} from '@/application/theme';
import {DebugLogPanel} from '@/components/DebugLogPanel';
import {NexAttendLogo} from '@/components/NexAttendLogo';
import {PrimaryButton} from '@/components/PrimaryButton';
import {persistAuthSession} from '@/features/auth/authSlice';
import {useRegisterDeviceMutation, useRegisterMutation} from '@/services/api/nexAttendApi';
import {deviceIdentityService} from '@/services/device/deviceIdentity';
import {phoneLogger} from '@/services/debug/phoneLogger';
import {AuthSession} from '@/types/api';
import {useAppDispatch} from '@/store/hooks';

interface Props {
  onLoginPress: () => void;
}

const initialUserForm = {
  firstName: '',
  lastName: '',
  email: '',
  phoneNo: '',
  password: '',
  confirmPassword: '',
};

const initialDeviceForm = {
  deviceName: '',
};

const getApiErrorMessage = (error: unknown, fallback: string): string => {
  const maybeError = error as {
    data?: {message?: string};
    error?: string;
    status?: string | number;
  };

  return maybeError.data?.message ?? maybeError.error ?? fallback;
};

export function SignupScreen({onLoginPress}: Props): React.JSX.Element {
  const dispatch = useAppDispatch();
  const [register, registerState] = useRegisterMutation();
  const [registerDevice, deviceState] = useRegisterDeviceMutation();
  const [step, setStep] = useState<'user' | 'device'>('user');
  const [pendingSession, setPendingSession] = useState<AuthSession | null>(null);
  const [userForm, setUserForm] = useState(initialUserForm);
  const [deviceForm, setDeviceForm] = useState(initialDeviceForm);
  const [error, setError] = useState<string | undefined>();
  const [fetchingDevice, setFetchingDevice] = useState(false);

  const isLoading = registerState.isLoading || deviceState.isLoading || fetchingDevice;

  const fetchDeviceDetails = async (): Promise<void> => {
    setFetchingDevice(true);
    setError(undefined);
    phoneLogger.info('Fetching phone device details');

    try {
      const deviceName = await deviceIdentityService.getDeviceName();
      setDeviceForm({
        deviceName,
      });
      phoneLogger.info('Phone device details fetched', {
        deviceName,
        phoneNo: userForm.phoneNo.trim(),
      });
    } catch (err) {
      phoneLogger.error('Fetch phone device details failed', err);
      setError('Unable to fetch device name. Enter it manually.');
    } finally {
      setFetchingDevice(false);
    }
  };

  useEffect(() => {
    if (step === 'device' && !deviceForm.deviceName) {
      fetchDeviceDetails();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  const updateUser = (key: keyof typeof initialUserForm, value: string): void => {
    setUserForm(current => ({...current, [key]: value}));
  };

  const updateDevice = (key: keyof typeof initialDeviceForm, value: string): void => {
    setDeviceForm(current => ({
      ...current,
      [key]: value,
    }));
  };

  const submitUser = async (): Promise<void> => {
    setError(undefined);
    phoneLogger.info('Create user pressed', {
      email: userForm.email.trim(),
      role: 'STUDENT',
    });

    if (
      !userForm.firstName.trim() ||
      !userForm.lastName.trim() ||
      !userForm.email.trim() ||
      !userForm.phoneNo.trim() ||
      !userForm.password
    ) {
      setError('Please fill the required user details.');
      return;
    }

    if (userForm.password !== userForm.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    try {
      const session = await register({
        email: userForm.email.trim(),
        password: userForm.password,
        role: 'STUDENT',
        firstName: userForm.firstName.trim(),
        lastName: userForm.lastName.trim(),
        phoneNo: userForm.phoneNo.trim(),
      }).unwrap();

      phoneLogger.info('User created, moving to device step', {
        studentId: session.student.id,
      });
      setPendingSession(session);
      setStep('device');
    } catch (err) {
      phoneLogger.error('Create user failed', err);
      console.warn('[Signup] register failed', err);
      setError(getApiErrorMessage(err, 'Unable to create user. Check the details and backend connection.'));
    }
  };

  const submitDevice = async (): Promise<void> => {
    setError(undefined);
    phoneLogger.info('Register device pressed', {
      deviceName: deviceForm.deviceName.trim(),
      phoneNo: userForm.phoneNo.trim(),
    });

    if (!pendingSession) {
      setError('Create the user before registering a device.');
      setStep('user');
      return;
    }

    const phoneNo = pendingSession.student.phoneNo ?? userForm.phoneNo.trim();

    if (!deviceForm.deviceName.trim() || !phoneNo.trim()) {
      setError('Please add device name and phone number.');
      return;
    }

    try {
      await registerDevice({
        accessToken: pendingSession.tokens.accessToken,
        device: {
          deviceName: deviceForm.deviceName.trim(),
          phoneNo: phoneNo.trim(),
        },
      }).unwrap();

      phoneLogger.info('Device registered, saving session');
      await dispatch(persistAuthSession(pendingSession)).unwrap();
    } catch (err) {
      phoneLogger.error('Register device failed', err);
      console.warn('[Signup] device register failed', err);
      setError(getApiErrorMessage(err, 'Unable to register device. Check the phone number and backend connection.'));
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.panel}>
          <NexAttendLogo compact />
          <View>
            <Text style={styles.title}>
              {step === 'user' ? 'Student signup' : 'Register device'}
            </Text>
            <Text style={styles.subtitle}>
              {step === 'user'
                ? 'Create the user account first.'
                : 'Confirm this phone as the registered device.'}
            </Text>
          </View>

          {step === 'user' ? (
            <>
              <View style={styles.grid}>
                <Field
                  label="First name"
                  value={userForm.firstName}
                  onChangeText={value => updateUser('firstName', value)}
                />
                <Field
                  label="Last name"
                  value={userForm.lastName}
                  onChangeText={value => updateUser('lastName', value)}
                />
              </View>
              <Field
                autoCapitalize="none"
                keyboardType="email-address"
                label="Email"
                value={userForm.email}
                onChangeText={value => updateUser('email', value)}
              />
              <Field
                keyboardType="phone-pad"
                label="Phone"
                value={userForm.phoneNo}
                onChangeText={value => updateUser('phoneNo', value)}
              />
              <View style={styles.grid}>
                <Field
                  label="Password"
                  secureTextEntry
                  value={userForm.password}
                  onChangeText={value => updateUser('password', value)}
                />
                <Field
                  label="Confirm"
                  secureTextEntry
                  value={userForm.confirmPassword}
                  onChangeText={value => updateUser('confirmPassword', value)}
                />
              </View>
            </>
          ) : (
            <>
              <View style={styles.stepNotice}>
                <Text style={styles.stepNoticeText}>
                  User created. Device name comes from this phone and phone number comes from signup.
                </Text>
              </View>
              <Pressable
                accessibilityRole="button"
                disabled={fetchingDevice}
                onPress={fetchDeviceDetails}
                style={({pressed}) => [
                  styles.fetchButton,
                  pressed && styles.pressed,
                  fetchingDevice && styles.disabledButton,
                ]}>
                <Text style={styles.fetchButtonText}>
                  {fetchingDevice ? 'Fetching device...' : 'Fetch this phone'}
                </Text>
              </Pressable>
              <Field
                label="Device name"
                placeholder="Phone hostname"
                value={deviceForm.deviceName}
                onChangeText={value => updateDevice('deviceName', value)}
              />
              <Field
                editable={false}
                keyboardType="phone-pad"
                label="Phone"
                value={pendingSession?.student.phoneNo ?? userForm.phoneNo}
              />
            </>
          )}

          {error ? <Text style={styles.error}>{error}</Text> : null}

          <PrimaryButton
            label={step === 'user' ? 'Create user' : 'Register device'}
            loading={isLoading}
            onPress={step === 'user' ? submitUser : submitDevice}
          />

          {step === 'device' ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setError(undefined);
                setStep('user');
              }}
              style={({pressed}) => [styles.secondaryLink, pressed && styles.pressed]}>
              <Text style={styles.secondaryLinkText}>Edit user details</Text>
            </Pressable>
          ) : null}

          <Pressable
            accessibilityRole="button"
            onPress={onLoginPress}
            style={({pressed}) => [styles.loginButton, pressed && styles.pressed]}>
            <Text style={styles.loginText}>Already registered? Sign in</Text>
          </Pressable>
          <DebugLogPanel />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

interface FieldProps extends React.ComponentProps<typeof TextInput> {
  label: string;
}

function Field({label, style, placeholderTextColor, ...props}: FieldProps): React.JSX.Element {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        placeholderTextColor={placeholderTextColor ?? activeTheme.mutedText}
        style={[styles.input, style]}
        {...props}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: activeTheme.background,
  },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingTop: 46,
    paddingBottom: 46,
  },
  panel: {
    gap: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: activeTheme.border,
    backgroundColor: activeTheme.panel,
    padding: 18,
  },
  title: {
    marginTop: 4,
    color: activeTheme.text,
    fontSize: 26,
    fontWeight: '900',
  },
  subtitle: {
    marginTop: 4,
    color: activeTheme.mutedText,
    fontSize: 14,
  },
  grid: {
    flexDirection: 'row',
    gap: 10,
  },
  field: {
    flex: 1,
    gap: 6,
  },
  label: {
    color: activeTheme.mutedText,
    fontSize: 12,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  input: {
    minHeight: 48,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: activeTheme.border,
    backgroundColor: activeTheme.input,
    color: activeTheme.text,
    paddingHorizontal: 12,
    fontSize: 15,
  },
  stepNotice: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: activeTheme.primary,
    backgroundColor: activeTheme.primarySoft,
    padding: 12,
  },
  stepNoticeText: {
    color: activeTheme.text,
    fontSize: 13,
    fontWeight: '800',
  },
  fetchButton: {
    minHeight: 42,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: activeTheme.primary,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: activeTheme.primarySoft,
  },
  fetchButtonText: {
    color: activeTheme.text,
    fontSize: 13,
    fontWeight: '900',
  },
  disabledButton: {
    opacity: 0.55,
  },
  error: {
    color: activeTheme.danger,
    fontSize: 13,
  },
  loginButton: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loginText: {
    color: activeTheme.primary,
    fontSize: 14,
    fontWeight: '800',
  },
  secondaryLink: {
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryLinkText: {
    color: activeTheme.mutedText,
    fontSize: 13,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.75,
  },
});
