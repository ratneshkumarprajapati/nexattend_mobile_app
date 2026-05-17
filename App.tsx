import React, {useEffect} from 'react';
import {Provider} from 'react-redux';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {store} from './src/store/store';
import {AppNavigator} from './src/application/AppNavigator';
import {hydrateAuthSession} from './src/features/auth/authSlice';
import {bootstrapBackgroundPresence} from './src/services/background/backgroundPresence';

export default function App(): React.JSX.Element {
  useEffect(() => {
    store.dispatch(hydrateAuthSession());
    bootstrapBackgroundPresence();
  }, []);

  return (
    <Provider store={store}>
      <SafeAreaProvider>
        <AppNavigator />
      </SafeAreaProvider>
    </Provider>
  );
}
