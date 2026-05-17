import BackgroundActions from 'react-native-background-actions';
import BackgroundFetch from 'react-native-background-fetch';
import {appConfig} from '@/application/config';
import {presenceEngine} from '@/services/presence/presenceEngine';
import {wifiService} from '@/services/wifi/wifiService';

let unsubscribeWifi: (() => void) | undefined;
let bootstrapped = false;

const sleep = (ms: number): Promise<void> =>
  new Promise(resolve => {
    setTimeout(resolve, ms);
  });

const backgroundLoop = async (): Promise<void> => {
  while (BackgroundActions.isRunning()) {
    await presenceEngine.evaluate();
    await sleep(appConfig.wifiScanIntervalMs);
  }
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

    await presenceEngine.evaluate();
    BackgroundFetch.finish(event.taskId);
  });

  unsubscribeWifi = wifiService.subscribe(snapshot => {
    presenceEngine.evaluate(snapshot);
  });

  BackgroundFetch.configure(
    {
      minimumFetchInterval: 60,
      stopOnTerminate: false,
      enableHeadless: true,
      startOnBoot: true,
      requiredNetworkType: BackgroundFetch.NETWORK_TYPE_ANY,
    },
    async taskId => {
      await presenceEngine.evaluate();
      BackgroundFetch.finish(taskId);
    },
    taskId => {
      BackgroundFetch.finish(taskId);
    },
  );
};

export const startForegroundPresenceService = async (): Promise<void> => {
  if (BackgroundActions.isRunning()) {
    return;
  }

  await BackgroundActions.start(backgroundLoop, {
    taskName: 'NexAttend Presence',
    taskTitle: 'NexAttend presence active',
    taskDesc: 'Monitoring campus WiFi for attendance confidence.',
    taskIcon: {
      name: 'ic_launcher',
      type: 'mipmap',
    },
    color: '#2563eb',
    linkingURI: 'nexattend://presence',
    parameters: {},
  });
};

export const stopForegroundPresenceService = async (): Promise<void> => {
  if (unsubscribeWifi) {
    unsubscribeWifi();
    unsubscribeWifi = undefined;
  }

  if (BackgroundActions.isRunning()) {
    await BackgroundActions.stop();
  }
};
