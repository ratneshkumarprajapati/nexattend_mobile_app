export interface ServerSettings {
  mainServerUrl: string;
  mainServerPort: string;
  adapterServerUrl: string;
  adapterServerPort: string;
  campusWifiSsids: string[];
}

export interface AppConfig {
  apiBaseUrl: string;
  mobileDeviceEventsUrl: string;
  serverSettings: ServerSettings;
  campusWifiSsid: string;
  campusWifiSsids: string[];
  heartbeatIntervalMs: number;
  wifiScanIntervalMs: number;
  connectDebounceMs: number;
  disconnectDebounceMs: number;
}
