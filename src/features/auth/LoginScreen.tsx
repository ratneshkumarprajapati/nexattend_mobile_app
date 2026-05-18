import React, {useState} from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  Pressable,
  View,
} from 'react-native';
import {NexAttendLogo} from '@/components/NexAttendLogo';
import {PrimaryButton} from '@/components/PrimaryButton';
import {DebugLogPanel} from '@/components/DebugLogPanel';
import {activeTheme} from '@/application/theme';
import {persistAuthSession} from '@/features/auth/authSlice';
import {useLoginMutation} from '@/services/api/nexAttendApi';
import {phoneLogger} from '@/services/debug/phoneLogger';
import {useAppDispatch} from '@/store/hooks';

interface Props {
  onSignupPress: () => void;
}

const getApiErrorMessage = (error: unknown, fallback: string): string => {
  const maybeError = error as {
    data?: {message?: string};
    error?: string;
  };

  return maybeError.data?.message ?? maybeError.error ?? fallback;
};

export function LoginScreen({onSignupPress}: Props): React.JSX.Element {
  const dispatch = useAppDispatch();
  const [login, {isLoading}] = useLoginMutation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | undefined>();

  const onSubmit = async (): Promise<void> => {
    setError(undefined);
    phoneLogger.info('Login pressed', {email: email.trim()});
    try {
      const session = await login({email: email.trim(), password}).unwrap();
      phoneLogger.info('Login success', {studentId: session.student.id});
      await dispatch(persistAuthSession(session)).unwrap();
    } catch (err) {
      phoneLogger.error('Login failed', err);
      console.warn('[Login] failed', err);
      setError(getApiErrorMessage(err, 'Unable to sign in. Check your credentials and network.'));
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.screen}>
      <View style={styles.panel}>
        <NexAttendLogo />
        <Text style={styles.subtitle}>Secure student presence client</Text>

        <TextInput
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          onChangeText={setEmail}
          placeholder="Email"
          placeholderTextColor="#64748b"
          style={styles.input}
          value={email}
        />
        <TextInput
          autoCapitalize="none"
          onChangeText={setPassword}
          placeholder="Password"
          placeholderTextColor="#64748b"
          secureTextEntry
          style={styles.input}
          value={password}
        />
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <PrimaryButton
          disabled={!email || !password}
          label="Sign in"
          loading={isLoading}
          onPress={onSubmit}
        />
        <Pressable
          accessibilityRole="button"
          onPress={onSignupPress}
          style={({pressed}) => [styles.signupButton, pressed && styles.pressed]}>
          <Text style={styles.signupText}>New student? Create your account</Text>
        </Pressable>
        <DebugLogPanel />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    justifyContent: 'center',
    backgroundColor: activeTheme.background,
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
    padding: 20,
  },
  subtitle: {
    marginBottom: 18,
    color: activeTheme.mutedText,
    fontSize: 16,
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
  error: {
    color: activeTheme.danger,
    fontSize: 14,
  },
  signupButton: {
    minHeight: 48,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: activeTheme.primary,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: activeTheme.primarySoft,
  },
  signupText: {
    color: activeTheme.text,
    fontSize: 15,
    fontWeight: '800',
  },
  pressed: {
    opacity: 0.82,
  },
});
