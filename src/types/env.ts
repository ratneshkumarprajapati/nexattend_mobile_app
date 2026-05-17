export interface AppConfig {
  apiBaseUrl: string;
  campusWifiSsid: string;
  heartbeatIntervalMs: number;
  wifiScanIntervalMs: number;
  connectDebounceMs: number;
  disconnectDebounceMs: number;
}
