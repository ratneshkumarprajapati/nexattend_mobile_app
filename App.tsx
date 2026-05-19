import React, {useEffect} from 'react';
import {Provider} from 'react-redux';
import {StatusBar} from 'react-native';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {store} from './src/store/store';
import {AppNavigator} from './src/application/AppNavigator';
import {hydrateAppConfig} from './src/application/config';
import {ThemeProvider, useTheme} from './src/application/theme';
import {hydrateAuthSession} from './src/features/auth/authSlice';
import {bootstrapBackgroundPresence} from './src/services/background/backgroundPresence';

function AppChrome(): React.JSX.Element {
  const {colors, mode} = useTheme();

  return (
    <>
      <StatusBar
        backgroundColor={colors.background}
        barStyle={mode === 'dark' ? 'light-content' : 'dark-content'}
      />
      <AppNavigator />
    </>
  );
}

export default function App(): React.JSX.Element {
  useEffect(() => {
    hydrateAppConfig()
      .catch(error => {
        console.warn('[Config] hydrate failed', error);
      })
      .finally(() => {
        store.dispatch(hydrateAuthSession());
        bootstrapBackgroundPresence();
      });
  }, []);

  return (
    <Provider store={store}>
      <SafeAreaProvider>
        <ThemeProvider>
          <AppChrome />
        </ThemeProvider>
      </SafeAreaProvider>
    </Provider>
  );
}
