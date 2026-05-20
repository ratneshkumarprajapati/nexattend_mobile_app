import NetInfo from '@react-native-community/netinfo';
import WifiManager from 'react-native-wifi-reborn';
import {NativeModules} from 'react-native';
import {appConfig} from '@/application/config';
import {phoneLogger} from '@/services/debug/phoneLogger';
import {presencePermissions} from '@/services/permissions/presencePermissions';
import {WifiSnapshot} from '@/types/api';

type SsidSource = NonNullable<WifiSnapshot['ssidSource']>;
type SsidIssue = NonNullable<WifiSnapshot['ssidIssue']>;

interface SsidLookup {
  ssid: string | null;
  issue: SsidIssue | null;
}

const stringDetail = (value: unknown): string | null =>
  typeof value === 'string' && value.length > 0 ? value : null;

const numberDetail = (value: unknown): number | null =>
  typeof value === 'number' && Number.isFinite(value) ? value : null;

NetInfo.configure({
  shouldFetchWiFiSSID: true,
});

const normalizeSsid = (value: unknown): string | null => {
  if (typeof value !== 'string') {
    return null;
  }

  const trimmed = value.trim().replace(/^"|"$/g, '');
  if (!trimmed || trimmed.toLowerCase() === '<unknown ssid>') {
    return null;
  }

  return trimmed;
};

const netInfoSsid = (details: unknown): string | null => {
  if (!details || typeof details !== 'object' || !('ssid' in details)) {
    return null;
  }

  return normalizeSsid((details as {ssid?: unknown}).ssid);
};

const wifiDetails = (details: unknown) => {
  const record = details && typeof details === 'object' ? (details as Record<string, unknown>) : {};

  return {
    ssid: netInfoSsid(details),
    bssid: stringDetail(record.bssid)?.toLowerCase() ?? null,
    ipAddress: stringDetail(record.ipAddress),
    subnet: stringDetail(record.subnet),
    strength: numberDetail(record.strength),
    frequency: numberDetail(record.frequency),
    linkSpeed: numberDetail(record.linkSpeed),
    rxLinkSpeed: numberDetail(record.rxLinkSpeed),
    txLinkSpeed: numberDetail(record.txLinkSpeed),
  };
};

const emptySsidLookup: SsidLookup = {ssid: null, issue: null};

export const wifiService = {
  async getCurrentSsid(): Promise<SsidLookup> {
    if (NativeModules.WifiManager && WifiManager?.getCurrentWifiSSID) {
      try {
        const ssid = await WifiManager.getCurrentWifiSSID();
        const normalized = normalizeSsid(ssid);
        if (normalized) {
          phoneLogger.info('WiFi SSID fetched from WifiManager', {ssid: normalized});
          return {ssid: normalized, issue: null};
        }

        phoneLogger.warn('WifiManager returned empty or unknown SSID', {ssid});
      } catch (error) {
        phoneLogger.warn('WifiManager SSID fetch failed', error);
        if (String(error).toLowerCase().includes('location service is turned off')) {
          return {ssid: null, issue: 'location-services-off'};
        }
        if (String(error).toLowerCase().includes('location permission')) {
          return {ssid: null, issue: 'permission-missing'};
        }
      }
    } else {
      phoneLogger.warn('WifiManager native module is unavailable', {
        nativeModulesHasWifiManager: Boolean(NativeModules.WifiManager),
      });
      return {ssid: null, issue: 'native-module-unavailable'};
    }

    const netInfo = await NetInfo.fetch();
    const fallbackSsid = netInfoSsid(netInfo.details);
    if (fallbackSsid) {
      phoneLogger.info('WiFi SSID fetched from NetInfo fallback', {ssid: fallbackSsid});
      return {ssid: fallbackSsid, issue: null};
    }

    if (netInfo.type === 'wifi' && netInfo.isConnected) {
      phoneLogger.warn('Connected to WiFi but SSID is unavailable', {
        networkType: netInfo.type,
        isConnected: netInfo.isConnected,
        isInternetReachable: netInfo.isInternetReachable,
        details: netInfo.details,
      });
    }

    return {ssid: null, issue: 'unknown'};
  },

  getSsidFromNetInfoDetails(details: unknown): string | null {
    return netInfoSsid(details);
  },

  async getSnapshot(): Promise<WifiSnapshot> {
    const permissionStatus = await presencePermissions.getWifiPermissionStatus();
    const netInfo = await NetInfo.fetch();
    const details = wifiDetails(netInfo.details);
    const shouldLookupSsid = netInfo.type === 'wifi' && Boolean(netInfo.isConnected);
    const wifiManagerLookup =
      details.ssid || !shouldLookupSsid ? emptySsidLookup : await this.getCurrentSsid();
    const ssid = details.ssid ?? wifiManagerLookup.ssid;
    const ssidIssue = ssid
      ? null
      : permissionStatus.ssidPermissionReady === false
        ? 'permission-missing'
        : wifiManagerLookup.issue;
    const ssidSource: SsidSource | null = details.ssid
      ? 'netinfo'
      : wifiManagerLookup.ssid
        ? 'wifi-reborn'
        : null;

    if (!ssid && netInfo.type === 'wifi' && netInfo.isConnected) {
      phoneLogger.warn('WiFi snapshot has no SSID; events will stay blocked until SSID is known', {
        allowedSsids: appConfig.campusWifiSsids,
        ssidIssue,
        permissionStatus,
        rawNetInfoDetails: netInfo.details,
        details,
      });
    }

    const snapshot = {
      ssid,
      ssidIssue,
      bssid: details.bssid,
      ipAddress: details.ipAddress,
      subnet: details.subnet,
      strength: details.strength,
      frequency: details.frequency,
      linkSpeed: details.linkSpeed,
      rxLinkSpeed: details.rxLinkSpeed,
      txLinkSpeed: details.txLinkSpeed,
      networkType: netInfo.type,
      ssidSource,
      isConnected: Boolean(netInfo.isConnected),
      isInternetReachable: netInfo.isInternetReachable,
    };

    return snapshot;
  },

  isCampusWifi(snapshot: WifiSnapshot): boolean {
    const currentSsid = snapshot.ssid?.trim().toLowerCase();

    return Boolean(
      snapshot.isConnected &&
        currentSsid &&
        appConfig.campusWifiSsids.some(ssid => ssid.trim().toLowerCase() === currentSsid),
    );
  },

  subscribe(listener: (snapshot: WifiSnapshot) => void): () => void {
    return NetInfo.addEventListener(async state => {
      const details = wifiDetails(state.details);
      const shouldLookupSsid = state.type === 'wifi' && Boolean(state.isConnected);
      const wifiManagerLookup =
        details.ssid || !shouldLookupSsid ? emptySsidLookup : await this.getCurrentSsid();
      const ssid = details.ssid ?? wifiManagerLookup.ssid;
      const ssidSource: SsidSource | null = details.ssid
        ? 'netinfo'
        : wifiManagerLookup.ssid
          ? 'wifi-reborn'
          : null;
      const snapshot = {
        ssid,
        ssidIssue: ssid ? null : wifiManagerLookup.issue,
        bssid: details.bssid,
        ipAddress: details.ipAddress,
        subnet: details.subnet,
        strength: details.strength,
        frequency: details.frequency,
        linkSpeed: details.linkSpeed,
        rxLinkSpeed: details.rxLinkSpeed,
        txLinkSpeed: details.txLinkSpeed,
        networkType: state.type,
        ssidSource,
        isConnected: Boolean(state.isConnected),
        isInternetReachable: state.isInternetReachable,
      };

      listener(snapshot);
    });
  },
};
