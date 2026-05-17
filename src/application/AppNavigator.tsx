import React from 'react';
import {ActivityIndicator, StyleSheet, View} from 'react-native';
import {useAppSelector} from '@/store/hooks';
import {DashboardScreen} from '@/features/presence/DashboardScreen';
import {LoginScreen} from '@/features/auth/LoginScreen';

export function AppNavigator(): React.JSX.Element {
  const {hydrated, session} = useAppSelector(state => state.auth);

  if (!hydrated) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color="#2563eb" />
      </View>
    );
  }

  return session ? <DashboardScreen /> : <LoginScreen />;
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f7f7f4',
  },
});
