import {AppConfig} from '@/types/env';

export const appConfig: AppConfig = {
  apiBaseUrl: 'https://api.nexattend.example.com',
  campusWifiSsid: 'Library_WiFi',
  heartbeatIntervalMs: 60 * 60 * 1000,
  wifiScanIntervalMs: 5 * 60 * 1000,
  connectDebounceMs: 30 * 1000,
  disconnectDebounceMs: 60 * 1000,
};
