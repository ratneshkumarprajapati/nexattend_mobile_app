import AsyncStorage from '@react-native-async-storage/async-storage';
import DeviceInfo from 'react-native-device-info';
import {appConfig} from '@/application/config';
import {
  heartbeatSent,
  presenceConnected,
  presenceDisconnected,
  presenceFailed,
  wifiObserved,
} from '@/features/presence/presenceSlice';
import {deviceIdentityService} from '@/services/device/deviceIdentity';
import {nexAttendApi} from '@/services/api/nexAttendApi';
import {wifiService} from '@/services/wifi/wifiService';
import {deviceProofService} from '@/services/security/deviceProof';
import {store} from '@/store/store';
import {PresencePayload, WifiSnapshot} from '@/types/api';
import {createNonce} from '@/utils/nonce';
import {elapsed, nowIso} from '@/utils/time';

const PRESENCE_CACHE_KEY = 'nexattend.presence.cache';

interface PresenceCache {
  status: 'connected' | 'disconnected';
  lastConnectAt?: number;
  lastDisconnectAt?: number;
  lastHeartbeatAt?: number;
}

const readCache = async (): Promise<PresenceCache | null> => {
  const raw = await AsyncStorage.getItem(PRESENCE_CACHE_KEY);
  return raw ? (JSON.parse(raw) as PresenceCache) : null;
};

const writeCache = async (cache: PresenceCache): Promise<void> => {
  await AsyncStorage.setItem(PRESENCE_CACHE_KEY, JSON.stringify(cache));
};

const buildPayload = async (snapshot: WifiSnapshot): Promise<PresencePayload | null> => {
  const session = store.getState().auth.session;
  if (!session) {
    return null;
  }

  const deviceId = await deviceIdentityService.getStableDeviceId();
  const timestamp = nowIso();
  const nonce = createNonce();
  const proofSeedHash = await deviceIdentityService.getProofSeedHash();

  const proof = await deviceProofService.createPresenceProof({
    proofSeedHash,
    nonce,
    timestamp,
    deviceId,
  });

  return {
    studentId: session.student.id,
    deviceId,
    timestamp,
    source: 'mobile-app',
    nonce,
    proof,
    wifi: {
      ssid: snapshot.ssid,
      ipAddress: snapshot.ipAddress,
    },
    app: {
      version: DeviceInfo.getVersion(),
    },
  };
};

export const presenceEngine = {
  async evaluate(snapshot?: WifiSnapshot): Promise<void> {
    const wifi = snapshot ?? (await wifiService.getSnapshot());
    store.dispatch(wifiObserved(wifi));

    const session = store.getState().auth.session;
    if (!session) {
      return;
    }

    const campusConnected = wifiService.isCampusWifi(wifi);
    const cache = (await readCache()) ?? {status: 'disconnected'};

    if (campusConnected) {
      await this.sendConnectIfNeeded(wifi, cache);
      await this.sendHeartbeatIfDue(wifi, cache);
      return;
    }

    await this.sendDisconnectIfNeeded(wifi, cache);
  },

  async sendConnectIfNeeded(snapshot: WifiSnapshot, cache: PresenceCache): Promise<void> {
    const shouldSend =
      cache.status !== 'connected' ||
      elapsed(cache.lastConnectAt) > appConfig.connectDebounceMs;

    if (!shouldSend) {
      return;
    }

    const payload = await buildPayload(snapshot);
    if (!payload) {
      return;
    }

    try {
      await store.dispatch(nexAttendApi.endpoints.presenceConnect.initiate(payload)).unwrap();
      const at = Date.now();
      store.dispatch(presenceConnected({at, nonce: payload.nonce}));
      await writeCache({
        ...cache,
        status: 'connected',
        lastConnectAt: at,
      });
    } catch (error) {
      store.dispatch(presenceFailed(String(error)));
    }
  },

  async sendDisconnectIfNeeded(snapshot: WifiSnapshot, cache: PresenceCache): Promise<void> {
    const shouldSend =
      cache.status !== 'disconnected' &&
      elapsed(cache.lastDisconnectAt) > appConfig.disconnectDebounceMs;

    if (!shouldSend) {
      return;
    }

    const payload = await buildPayload(snapshot);
    if (!payload) {
      return;
    }

    try {
      await store
        .dispatch(nexAttendApi.endpoints.presenceDisconnect.initiate(payload))
        .unwrap();
      const at = Date.now();
      store.dispatch(presenceDisconnected({at, nonce: payload.nonce}));
      await writeCache({
        ...cache,
        status: 'disconnected',
        lastDisconnectAt: at,
      });
    } catch (error) {
      store.dispatch(presenceFailed(String(error)));
    }
  },

  async sendHeartbeatIfDue(snapshot: WifiSnapshot, cache: PresenceCache): Promise<void> {
    if (elapsed(cache.lastHeartbeatAt) < appConfig.heartbeatIntervalMs) {
      return;
    }

    const payload = await buildPayload(snapshot);
    if (!payload) {
      return;
    }

    try {
      await store.dispatch(nexAttendApi.endpoints.heartbeat.initiate(payload)).unwrap();
      const at = Date.now();
      store.dispatch(heartbeatSent({at, nonce: payload.nonce}));
      await writeCache({
        ...cache,
        status: 'connected',
        lastHeartbeatAt: at,
      });
    } catch (error) {
      store.dispatch(presenceFailed(String(error)));
    }
  },
};
