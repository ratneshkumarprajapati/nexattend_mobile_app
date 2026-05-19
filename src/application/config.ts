import AsyncStorage from '@react-native-async-storage/async-storage';
import {AppConfig, ServerSettings} from '@/types/env';

const apiPath = 'api/v1';
const mobileDeviceEventsPath = 'webhooks/mobile/device-events';
const serverSettingsStorageKey = 'nexattend.server.settings';

export const defaultServerSettings: ServerSettings = {
  mainServerUrl: 'http://192.168.1.3',
  mainServerPort: '4000',
  adapterServerUrl: 'http://192.168.1.3',
  adapterServerPort: '5200',
  campusWifiSsids: ['Library_WiFi'],
};

const normalizeServerUrl = (value: string): string => {
  const trimmed = value.trim().replace(/\/+$/, '');
  if (!trimmed) {
    return '';
  }

  const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `http://${trimmed}`;
  return withProtocol.replace(/:\d+$/, '');
};

const sanitizePort = (value: string): string => value.trim().replace(/[^\d]/g, '');

const normalizeWifiSsids = (value: unknown): string[] => {
  const rawValues = Array.isArray(value)
    ? value
    : typeof value === 'string'
      ? value.split(/[\n,]/)
      : defaultServerSettings.campusWifiSsids;

  const seen = new Set<string>();
  const names: string[] = [];

  for (const rawValue of rawValues) {
    if (typeof rawValue !== 'string') {
      continue;
    }

    const name = rawValue.trim();
    const key = name.toLowerCase();
    if (!name || seen.has(key)) {
      continue;
    }

    seen.add(key);
    names.push(name);
  }

  return names.length ? names : defaultServerSettings.campusWifiSsids;
};

const withPortAndPath = (serverUrl: string, port: string, path: string): string => {
  const normalizedUrl = normalizeServerUrl(serverUrl);
  const normalizedPort = sanitizePort(port);
  const portSegment = normalizedPort ? `:${normalizedPort}` : '';
  return `${normalizedUrl}${portSegment}/${path}`;
};

const buildApiBaseUrl = (settings: ServerSettings): string =>
  withPortAndPath(settings.mainServerUrl, settings.mainServerPort, apiPath);

const buildMobileDeviceEventsUrl = (settings: ServerSettings): string =>
  withPortAndPath(settings.adapterServerUrl, settings.adapterServerPort, mobileDeviceEventsPath);

const toServerSettings = (value: Partial<ServerSettings> | null | undefined): ServerSettings => ({
  mainServerUrl: normalizeServerUrl(value?.mainServerUrl ?? defaultServerSettings.mainServerUrl),
  mainServerPort: sanitizePort(value?.mainServerPort ?? defaultServerSettings.mainServerPort),
  adapterServerUrl: normalizeServerUrl(value?.adapterServerUrl ?? defaultServerSettings.adapterServerUrl),
  adapterServerPort: sanitizePort(value?.adapterServerPort ?? defaultServerSettings.adapterServerPort),
  campusWifiSsids: normalizeWifiSsids(value?.campusWifiSsids),
});

const applyServerSettings = (settings: ServerSettings): void => {
  appConfig.serverSettings = settings;
  appConfig.apiBaseUrl = buildApiBaseUrl(settings);
  appConfig.mobileDeviceEventsUrl = buildMobileDeviceEventsUrl(settings);
  appConfig.campusWifiSsids = settings.campusWifiSsids;
  appConfig.campusWifiSsid = settings.campusWifiSsids[0] ?? 'Library_WiFi';
};

export const appConfig: AppConfig = {
  apiBaseUrl: buildApiBaseUrl(defaultServerSettings),
  mobileDeviceEventsUrl: buildMobileDeviceEventsUrl(defaultServerSettings),
  serverSettings: defaultServerSettings,
  campusWifiSsid: 'Library_WiFi',
  campusWifiSsids: defaultServerSettings.campusWifiSsids,
  heartbeatIntervalMs: 60 * 60 * 1000,
  wifiScanIntervalMs: 5 * 60 * 1000,
  connectDebounceMs: 30 * 1000,
  disconnectDebounceMs: 60 * 1000,
};

export const hydrateAppConfig = async (): Promise<ServerSettings> => {
  const rawSettings = await AsyncStorage.getItem(serverSettingsStorageKey);
  const settings = rawSettings
    ? toServerSettings(JSON.parse(rawSettings) as Partial<ServerSettings>)
    : defaultServerSettings;
  applyServerSettings(settings);
  return settings;
};

export const saveServerSettings = async (settings: ServerSettings): Promise<ServerSettings> => {
  const nextSettings = toServerSettings(settings);
  await AsyncStorage.setItem(serverSettingsStorageKey, JSON.stringify(nextSettings));
  applyServerSettings(nextSettings);
  return nextSettings;
};

export const resetServerSettings = async (): Promise<ServerSettings> => {
  await AsyncStorage.removeItem(serverSettingsStorageKey);
  applyServerSettings(defaultServerSettings);
  return defaultServerSettings;
};
