import NetInfo from '@react-native-community/netinfo';
import WifiManager from 'react-native-wifi-reborn';
import {appConfig} from '@/application/config';
import {WifiSnapshot} from '@/types/api';

const stringDetail = (value: unknown): string | null =>
  typeof value === 'string' && value.length > 0 ? value : null;

export const wifiService = {
  async getCurrentSsid(): Promise<string | null> {
    try {
      const ssid = await WifiManager.getCurrentWifiSSID();
      return ssid || null;
    } catch {
      return null;
    }
  },

  async getSnapshot(): Promise<WifiSnapshot> {
    const [netInfo, ssid] = await Promise.all([NetInfo.fetch(), this.getCurrentSsid()]);

    return {
      ssid,
      ipAddress:
        netInfo.details && 'ipAddress' in netInfo.details
          ? stringDetail(netInfo.details.ipAddress)
          : null,
      bssid:
        netInfo.details && 'bssid' in netInfo.details
          ? stringDetail(netInfo.details.bssid)
          : null,
      networkType: netInfo.type,
      isConnected: Boolean(netInfo.isConnected),
      isInternetReachable: netInfo.isInternetReachable,
    };
  },

  isCampusWifi(snapshot: WifiSnapshot): boolean {
    return snapshot.isConnected && snapshot.ssid === appConfig.campusWifiSsid;
  },

  subscribe(listener: (snapshot: WifiSnapshot) => void): () => void {
    return NetInfo.addEventListener(async state => {
      const ssid = await this.getCurrentSsid();
      listener({
        ssid,
        ipAddress:
          state.details && 'ipAddress' in state.details
            ? stringDetail(state.details.ipAddress)
            : null,
        bssid:
          state.details && 'bssid' in state.details
            ? stringDetail(state.details.bssid)
            : null,
        networkType: state.type,
        isConnected: Boolean(state.isConnected),
        isInternetReachable: state.isInternetReachable,
      });
    });
  },
};
