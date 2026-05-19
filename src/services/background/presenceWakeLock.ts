import {NativeModules, Platform} from 'react-native';
import {phoneLogger} from '@/services/debug/phoneLogger';

interface PresenceWakeLockModule {
  acquire: () => Promise<boolean>;
  release: () => Promise<boolean>;
}

const nativePresenceWakeLock = NativeModules.PresenceWakeLock as
  | PresenceWakeLockModule
  | undefined;

export const presenceWakeLock = {
  async acquire(): Promise<void> {
    if (Platform.OS !== 'android') {
      return;
    }

    if (!nativePresenceWakeLock) {
      phoneLogger.warn('Presence wake lock native module is unavailable');
      return;
    }

    await nativePresenceWakeLock.acquire();
    phoneLogger.info('Presence wake lock acquired');
  },

  async release(): Promise<void> {
    if (Platform.OS !== 'android' || !nativePresenceWakeLock) {
      return;
    }

    await nativePresenceWakeLock.release();
    phoneLogger.info('Presence wake lock released');
  },
};
