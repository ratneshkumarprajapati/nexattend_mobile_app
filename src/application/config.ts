import {AppConfig} from '@/types/env';

const apiPort = 4000;
const apiPath = 'api/v1';
const mobileAdapterPort = 5200;

const getApiBaseUrl = (): string => {
  return `http://192.168.1.3:${apiPort}/${apiPath}`;
};

const getMobileDeviceEventsUrl = (): string => {
  return `http://192.168.1.3:${mobileAdapterPort}/webhooks/mobile/device-events`;
};

export const appConfig: AppConfig = {
  apiBaseUrl: getApiBaseUrl(),
  mobileDeviceEventsUrl: getMobileDeviceEventsUrl(),
  campusWifiSsid: 'Library_WiFi',
  allowUnknownSsidWifiPresence: true,
  heartbeatIntervalMs: 60 * 60 * 1000,
  wifiScanIntervalMs: 5 * 60 * 1000,
  connectDebounceMs: 30 * 1000,
  disconnectDebounceMs: 60 * 1000,
};
