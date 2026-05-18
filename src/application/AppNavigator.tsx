import React, {useState} from 'react';
import {ActivityIndicator, StyleSheet, View} from 'react-native';
import {activeTheme} from '@/application/theme';
import {useAppSelector} from '@/store/hooks';
import {DashboardScreen} from '@/features/presence/DashboardScreen';
import {LoginScreen} from '@/features/auth/LoginScreen';
import {SignupScreen} from '@/features/auth/SignupScreen';

export function AppNavigator(): React.JSX.Element {
  const {hydrated, session} = useAppSelector(state => state.auth);
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');

  if (!hydrated) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color={activeTheme.primary} />
      </View>
    );
  }

  if (session) {
    return <DashboardScreen />;
  }

  return authMode === 'login' ? (
    <LoginScreen onSignupPress={() => setAuthMode('signup')} />
  ) : (
    <SignupScreen onLoginPress={() => setAuthMode('login')} />
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: activeTheme.background,
  },
});
