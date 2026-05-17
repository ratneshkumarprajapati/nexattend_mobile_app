import React, {useState} from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {PrimaryButton} from '@/components/PrimaryButton';
import {persistAuthSession} from '@/features/auth/authSlice';
import {useLoginMutation} from '@/services/api/nexAttendApi';
import {useAppDispatch} from '@/store/hooks';

export function LoginScreen(): React.JSX.Element {
  const dispatch = useAppDispatch();
  const [login, {isLoading}] = useLoginMutation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | undefined>();

  const onSubmit = async (): Promise<void> => {
    setError(undefined);
    try {
      const session = await login({email: email.trim(), password}).unwrap();
      await dispatch(persistAuthSession(session)).unwrap();
    } catch {
      setError('Unable to sign in. Check your credentials and network.');
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.screen}>
      <View style={styles.panel}>
        <Text style={styles.title}>NexAttend</Text>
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
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    justifyContent: 'center',
    backgroundColor: '#f7f7f4',
    padding: 20,
  },
  panel: {
    gap: 14,
  },
  title: {
    color: '#0f172a',
    fontSize: 34,
    fontWeight: '800',
  },
  subtitle: {
    marginBottom: 18,
    color: '#475569',
    fontSize: 16,
  },
  input: {
    minHeight: 50,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    backgroundColor: '#ffffff',
    color: '#0f172a',
    paddingHorizontal: 14,
    fontSize: 16,
  },
  error: {
    color: '#b91c1c',
    fontSize: 14,
  },
});
