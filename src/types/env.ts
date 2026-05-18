export interface AppConfig {
  apiBaseUrl: string;
  mobileDeviceEventsUrl: string;
  campusWifiSsid: string;
  allowUnknownSsidWifiPresence: boolean;
  heartbeatIntervalMs: number;
  wifiScanIntervalMs: number;
  connectDebounceMs: number;
  disconnectDebounceMs: number;
}
