import React, {useState} from 'react';
import {ActivityIndicator, StyleSheet, Text, View} from 'react-native';
import {ThemeColors, useTheme} from '@/application/theme';
import {NexAttendLogo} from '@/components/NexAttendLogo';
import {useAppSelector} from '@/store/hooks';
import {DashboardScreen} from '@/features/presence/DashboardScreen';
import {LoginScreen} from '@/features/auth/LoginScreen';
import {SignupScreen} from '@/features/auth/SignupScreen';

export function AppNavigator(): React.JSX.Element {
  const {colors} = useTheme();
  const styles = createStyles(colors);
  const {hydrated, session} = useAppSelector(state => state.auth);
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');

  if (!hydrated) {
    return (
      <View style={styles.loading}>
        <NexAttendLogo />
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.loadingText}>Loading attendance client</Text>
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

const createStyles = (activeTheme: ThemeColors) => StyleSheet.create({
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 18,
    backgroundColor: activeTheme.background,
  },
  loadingText: {
    color: activeTheme.mutedText,
    fontSize: 14,
    fontWeight: '700',
  },
});
