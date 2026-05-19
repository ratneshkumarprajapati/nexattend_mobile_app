import AsyncStorage from '@react-native-async-storage/async-storage';
import {Platform} from 'react-native';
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
import {phoneLogger} from '@/services/debug/phoneLogger';
import {wifiService} from '@/services/wifi/wifiService';
import {store} from '@/store/store';
import {
  MobileDeviceEventPayload,
  MobileDeviceEventType,
  WifiSnapshot,
} from '@/types/api';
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

const getBatteryLevel = async (): Promise<number | undefined> => {
  const level = await DeviceInfo.getBatteryLevel().catch(() => undefined);
  return typeof level === 'number' ? Math.round(level * 100) : undefined;
};

const canSendMobilePresence = (snapshot: WifiSnapshot): boolean => {
  const canSendEvents = wifiService.isCampusWifi(snapshot);

  if (!canSendEvents && snapshot.isConnected && snapshot.networkType === 'wifi' && !snapshot.ssid) {
    phoneLogger.warn('SSID unavailable; mobile presence requires an allowed WiFi name', {
      ipAddress: snapshot.ipAddress,
      networkType: snapshot.networkType,
      campusWifiSsids: appConfig.campusWifiSsids,
    });
  }

  return canSendEvents;
};

const buildMobileDeviceEventPayload = async (
  event: MobileDeviceEventType,
  snapshot: WifiSnapshot,
): Promise<MobileDeviceEventPayload | null> => {
  const session = store.getState().auth.session;
  const phoneNo = session?.student.phoneNo?.trim();
  if (!session || !phoneNo) {
    phoneLogger.warn('Mobile event skipped: missing session or phone number', {
      event,
      hasSession: Boolean(session),
      hasPhoneNo: Boolean(phoneNo),
    });
    return null;
  }

  const [deviceId, deviceName, batteryLevel] = await Promise.all([
    deviceIdentityService.getStableDeviceId(),
    deviceIdentityService.getDeviceName(),
    getBatteryLevel(),
  ]);

  const payload = {
    event,
    emailId: session.student.email,
    phoneNo,
    deviceId,
    deviceName,
    ip: snapshot.ipAddress,
    platform: Platform.OS,
    appVersion: DeviceInfo.getVersion(),
    batteryLevel,
    networkType: snapshot.networkType ?? (snapshot.ssid ? 'wifi' : undefined),
    occurredAt: nowIso(),
  };

  phoneLogger.info('Mobile event payload ready', {
    event: payload.event,
    emailId: payload.emailId,
    phoneNo: payload.phoneNo,
    deviceId: payload.deviceId,
    deviceName: payload.deviceName,
    ip: payload.ip,
    networkType: payload.networkType,
    url: appConfig.mobileDeviceEventsUrl,
  });

  return payload;
};

export const presenceEngine = {
  async evaluate(snapshot?: WifiSnapshot): Promise<void> {
    const wifi = snapshot ?? (await wifiService.getSnapshot());
    store.dispatch(wifiObserved(wifi));

    const session = store.getState().auth.session;
    if (!session) {
      phoneLogger.warn('Presence evaluation skipped: no auth session');
      return;
    }

    const canSendEvents = canSendMobilePresence(wifi);
    const cache = (await readCache()) ?? {status: 'disconnected'};
    phoneLogger.info('Presence evaluation', {
      ssid: wifi.ssid,
      ssidSource: wifi.ssidSource,
      ipAddress: wifi.ipAddress,
      strength: wifi.strength,
      frequency: wifi.frequency,
      networkType: wifi.networkType,
      isConnected: wifi.isConnected,
      campusConnected: wifiService.isCampusWifi(wifi),
      canSendEvents,
      cachedStatus: cache.status,
    });

    if (canSendEvents) {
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
      phoneLogger.info('Detected event skipped: debounce/cache still active', {
        cachedStatus: cache.status,
        lastConnectAt: cache.lastConnectAt,
      });
      return;
    }

    const payload = await buildMobileDeviceEventPayload('detected', snapshot);
    if (!payload) {
      return;
    }

    try {
      phoneLogger.info('Sending detected event to mobile adapter', {
        url: appConfig.mobileDeviceEventsUrl,
        emailId: payload.emailId,
        phoneNo: payload.phoneNo,
        occurredAt: payload.occurredAt,
      });
      await store.dispatch(nexAttendApi.endpoints.mobileDeviceEvent.initiate(payload)).unwrap();
      phoneLogger.info('Detected event sent successfully', {
        emailId: payload.emailId,
        phoneNo: payload.phoneNo,
        occurredAt: payload.occurredAt,
      });
      const at = Date.now();
      store.dispatch(presenceConnected({at, nonce: payload.occurredAt}));
      await writeCache({
        ...cache,
        status: 'connected',
        lastConnectAt: at,
      });
    } catch (error) {
      phoneLogger.error('Detected event send failed', error);
      store.dispatch(presenceFailed(String(error)));
    }
  },

  async sendDisconnectIfNeeded(snapshot: WifiSnapshot, cache: PresenceCache): Promise<void> {
    const shouldSend =
      cache.status !== 'disconnected' &&
      elapsed(cache.lastDisconnectAt) > appConfig.disconnectDebounceMs;

    if (!shouldSend) {
      phoneLogger.info('Disconnected event skipped: cache already disconnected', {
        cachedStatus: cache.status,
        lastDisconnectAt: cache.lastDisconnectAt,
      });
      return;
    }

    const payload = await buildMobileDeviceEventPayload('disconnected', snapshot);
    if (!payload) {
      return;
    }

    try {
      phoneLogger.info('Sending disconnected event to mobile adapter', {
        url: appConfig.mobileDeviceEventsUrl,
        emailId: payload.emailId,
        phoneNo: payload.phoneNo,
        occurredAt: payload.occurredAt,
      });
      await store.dispatch(nexAttendApi.endpoints.mobileDeviceEvent.initiate(payload)).unwrap();
      phoneLogger.info('Disconnected event sent successfully', {
        emailId: payload.emailId,
        phoneNo: payload.phoneNo,
        occurredAt: payload.occurredAt,
      });
      const at = Date.now();
      store.dispatch(presenceDisconnected({at, nonce: payload.occurredAt}));
      await writeCache({
        ...cache,
        status: 'disconnected',
        lastDisconnectAt: at,
      });
    } catch (error) {
      phoneLogger.error('Disconnected event send failed', error);
      store.dispatch(presenceFailed(String(error)));
    }
  },

  async sendDisconnectNow(snapshot?: WifiSnapshot): Promise<void> {
    const wifi = snapshot ?? (await wifiService.getSnapshot());
    store.dispatch(wifiObserved(wifi));

    const payload = await buildMobileDeviceEventPayload('disconnected', wifi);
    if (!payload) {
      return;
    }

    try {
      phoneLogger.info('Sending forced disconnected event to mobile adapter', {
        url: appConfig.mobileDeviceEventsUrl,
        emailId: payload.emailId,
        phoneNo: payload.phoneNo,
        occurredAt: payload.occurredAt,
      });
      await store.dispatch(nexAttendApi.endpoints.mobileDeviceEvent.initiate(payload)).unwrap();
      phoneLogger.info('Forced disconnected event sent successfully', {
        emailId: payload.emailId,
        phoneNo: payload.phoneNo,
        occurredAt: payload.occurredAt,
      });
      const at = Date.now();
      store.dispatch(presenceDisconnected({at, nonce: payload.occurredAt}));
      await writeCache({
        status: 'disconnected',
        lastDisconnectAt: at,
      });
    } catch (error) {
      phoneLogger.error('Forced disconnected event send failed', error);
      store.dispatch(presenceFailed(String(error)));
    }
  },

  async sendHeartbeatIfDue(snapshot: WifiSnapshot, cache: PresenceCache): Promise<void> {
    if (elapsed(cache.lastHeartbeatAt) < appConfig.heartbeatIntervalMs) {
      phoneLogger.info('Heartbeat event skipped: interval not due', {
        lastHeartbeatAt: cache.lastHeartbeatAt,
        heartbeatIntervalMs: appConfig.heartbeatIntervalMs,
      });
      return;
    }

    const payload = await buildMobileDeviceEventPayload('heartbeat', snapshot);
    if (!payload) {
      return;
    }

    try {
      phoneLogger.info('Sending heartbeat event to mobile adapter', {
        url: appConfig.mobileDeviceEventsUrl,
        emailId: payload.emailId,
        phoneNo: payload.phoneNo,
        occurredAt: payload.occurredAt,
      });
      await store.dispatch(nexAttendApi.endpoints.mobileDeviceEvent.initiate(payload)).unwrap();
      phoneLogger.info('Heartbeat event sent successfully', {
        emailId: payload.emailId,
        phoneNo: payload.phoneNo,
        occurredAt: payload.occurredAt,
      });
      const at = Date.now();
      store.dispatch(heartbeatSent({at, nonce: payload.occurredAt}));
      await writeCache({
        ...cache,
        status: 'connected',
        lastHeartbeatAt: at,
      });
    } catch (error) {
      phoneLogger.error('Heartbeat event send failed', error);
      store.dispatch(presenceFailed(String(error)));
    }
  },
};
