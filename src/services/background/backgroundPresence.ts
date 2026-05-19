import BackgroundActions from 'react-native-background-actions';
import BackgroundFetch from 'react-native-background-fetch';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {phoneLogger} from '@/services/debug/phoneLogger';
import {presenceWakeLock} from '@/services/background/presenceWakeLock';
import {presenceEngine} from '@/services/presence/presenceEngine';
import {wifiService} from '@/services/wifi/wifiService';

const PRESENCE_SERVICE_STOPPED_KEY = 'nexattend.presence.service.stopped';

let unsubscribeWifi: (() => void) | undefined;
let bootstrapped = false;

const foregroundScanIntervalMs = 60 * 1000;

const sleep = (ms: number): Promise<void> =>
  new Promise(resolve => {
    setTimeout(resolve, ms);
  });

const backgroundLoop = async (): Promise<void> => {
  phoneLogger.info('Foreground webhook event service loop started');
  await presenceWakeLock.acquire().catch(error => {
    phoneLogger.warn('Presence wake lock acquire failed', error);
  });

  while (BackgroundActions.isRunning()) {
    try {
      await presenceEngine.evaluate();
    } catch (error) {
      phoneLogger.error('Foreground webhook event service loop failed', error);
    }
    await sleep(foregroundScanIntervalMs);
  }

  await presenceWakeLock.release().catch(error => {
    phoneLogger.warn('Presence wake lock release failed', error);
  });
  phoneLogger.info('Foreground webhook event service loop stopped');
};

const isStoppedByUser = async (): Promise<boolean> => {
  return (await AsyncStorage.getItem(PRESENCE_SERVICE_STOPPED_KEY)) === 'true';
};

const setStoppedByUser = async (stopped: boolean): Promise<void> => {
  if (stopped) {
    await AsyncStorage.setItem(PRESENCE_SERVICE_STOPPED_KEY, 'true');
    return;
  }

  await AsyncStorage.removeItem(PRESENCE_SERVICE_STOPPED_KEY);
};

const ensureWifiSubscription = (): void => {
  if (unsubscribeWifi) {
    return;
  }

  unsubscribeWifi = wifiService.subscribe(snapshot => {
    presenceEngine.evaluate(snapshot).catch(error => {
      phoneLogger.error('WiFi webhook event evaluation failed', error);
    });
  });
};

export const bootstrapBackgroundPresence = (): void => {
  if (bootstrapped) {
    return;
  }
  bootstrapped = true;

  BackgroundFetch.registerHeadlessTask(async event => {
    if (event.timeout) {
      BackgroundFetch.finish(event.taskId);
      return;
    }

    if (await isStoppedByUser()) {
      phoneLogger.info('Headless webhook event skipped: service stopped by user');
      BackgroundFetch.finish(event.taskId);
      return;
    }

    await presenceEngine.evaluate().catch(error => {
      phoneLogger.error('Headless webhook event evaluation failed', error);
    });
    BackgroundFetch.finish(event.taskId);
  });

  ensureWifiSubscription();

  BackgroundFetch.configure(
    {
      minimumFetchInterval: 60,
      stopOnTerminate: false,
      enableHeadless: true,
      startOnBoot: true,
      requiredNetworkType: BackgroundFetch.NETWORK_TYPE_ANY,
    },
    async taskId => {
      if (!(await isStoppedByUser())) {
        await presenceEngine.evaluate().catch(error => {
          phoneLogger.error('Background fetch webhook event evaluation failed', error);
        });
      }
      BackgroundFetch.finish(taskId);
    },
    taskId => {
      BackgroundFetch.finish(taskId);
    },
  );
};

export const startForegroundPresenceService = async (): Promise<void> => {
  await setStoppedByUser(false);
  ensureWifiSubscription();
  await presenceWakeLock.acquire().catch(error => {
    phoneLogger.warn('Presence wake lock acquire failed', error);
  });

  await BackgroundFetch.start().catch(error => {
    phoneLogger.warn('Background fetch start failed', error);
  });

  if (BackgroundActions.isRunning()) {
    phoneLogger.info('Foreground webhook event service already running');
    return;
  }

  phoneLogger.info('Starting foreground webhook event service');
  await BackgroundActions.start(backgroundLoop, {
    taskName: 'NexAttend Presence',
    taskTitle: 'NexAttend events active',
    taskDesc: 'Sending mobile presence events in the background.',
    taskIcon: {
      name: 'ic_launcher',
      type: 'mipmap',
    },
    color: '#2563eb',
    linkingURI: 'nexattend://presence',
    foregroundServiceType: ['dataSync'],
    parameters: {},
  });
};

export const stopForegroundPresenceService = async (): Promise<void> => {
  phoneLogger.info('Stopping foreground webhook event service by user request');
  await presenceEngine.sendDisconnectNow();
  await setStoppedByUser(true);

  if (unsubscribeWifi) {
    unsubscribeWifi();
    unsubscribeWifi = undefined;
  }

  await BackgroundFetch.stop().catch(error => {
    phoneLogger.warn('Background fetch stop failed', error);
  });

  if (BackgroundActions.isRunning()) {
    await BackgroundActions.stop();
  }

  await presenceWakeLock.release().catch(error => {
    phoneLogger.warn('Presence wake lock release failed', error);
  });
};
