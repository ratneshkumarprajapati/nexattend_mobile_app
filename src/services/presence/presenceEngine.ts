import AsyncStorage from '@react-native-async-storage/async-storage';
import {Platform} from 'react-native';
import DeviceInfo from 'react-native-device-info';
import {appConfig} from '@/application/config';
import {
  heartbeatSent,
  presenceConnected,
  presenceDisconnected,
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
import {describeError} from '@/utils/errors';
import {elapsed, nowIso} from '@/utils/time';

const PRESENCE_CACHE_KEY = 'nexattend.presence.cache';
const PENDING_EVENTS_KEY = 'nexattend.presence.pendingEvents';
const MAX_PENDING_EVENTS = 25;
const PENDING_RETRY_COOLDOWN_MS = 30 * 1000;

interface PresenceCache {
  status: 'connected' | 'disconnected';
  lastConnectAt?: number;
  lastDisconnectAt?: number;
  lastHeartbeatAt?: number;
}

const withoutNullNetworkFields = (
  payload: MobileDeviceEventPayload,
): MobileDeviceEventPayload => {
  const sanitized = {...payload};

  if (sanitized.ip == null) {
    delete sanitized.ip;
  }

  if (sanitized.networkType == null) {
    delete sanitized.networkType;
  }

  return sanitized;
};

const readCache = async (): Promise<PresenceCache | null> => {
  const raw = await AsyncStorage.getItem(PRESENCE_CACHE_KEY);
  return raw ? (JSON.parse(raw) as PresenceCache) : null;
};

const writeCache = async (cache: PresenceCache): Promise<void> => {
  await AsyncStorage.setItem(PRESENCE_CACHE_KEY, JSON.stringify(cache));
};

const readPendingEvents = async (): Promise<MobileDeviceEventPayload[]> => {
  const raw = await AsyncStorage.getItem(PENDING_EVENTS_KEY);
  const events = raw ? (JSON.parse(raw) as MobileDeviceEventPayload[]) : [];
  return events.map(withoutNullNetworkFields);
};

const writePendingEvents = async (events: MobileDeviceEventPayload[]): Promise<void> => {
  if (!events.length) {
    await AsyncStorage.removeItem(PENDING_EVENTS_KEY);
    return;
  }

  await AsyncStorage.setItem(
    PENDING_EVENTS_KEY,
    JSON.stringify(events.map(withoutNullNetworkFields).slice(-MAX_PENDING_EVENTS)),
  );
};

const enqueuePendingEvent = async (payload: MobileDeviceEventPayload): Promise<void> => {
  try {
    const pendingEvents = await readPendingEvents();
    const lastPendingEvent = pendingEvents[pendingEvents.length - 1];
    const nextPendingEvents =
      lastPendingEvent?.event === payload.event &&
      lastPendingEvent?.emailId === payload.emailId &&
      lastPendingEvent?.phoneNo === payload.phoneNo
        ? [...pendingEvents.slice(0, -1), payload]
        : [...pendingEvents, payload];

    await writePendingEvents(nextPendingEvents);
    phoneLogger.warn('Mobile event queued for retry', {
      event: payload.event,
      occurredAt: payload.occurredAt,
      pendingCount: Math.min(nextPendingEvents.length, MAX_PENDING_EVENTS),
    });
  } catch (error) {
    phoneLogger.error('Mobile event retry queue write failed', error);
  }
};

const updateCacheAfterEvent = async (
  event: MobileDeviceEventType,
  occurredAt: string,
): Promise<void> => {
  const cache = (await readCache()) ?? {status: 'disconnected'};
  const at = Date.now();

  if (event === 'detected') {
    store.dispatch(presenceConnected({at, nonce: occurredAt}));
    await writeCache({
      ...cache,
      status: 'connected',
      lastConnectAt: at,
    });
    return;
  }

  if (event === 'heartbeat') {
    store.dispatch(heartbeatSent({at, nonce: occurredAt}));
    await writeCache({
      ...cache,
      status: 'connected',
      lastHeartbeatAt: at,
    });
    return;
  }

  store.dispatch(presenceDisconnected({at, nonce: occurredAt}));
  await writeCache({
    ...cache,
    status: 'disconnected',
    lastDisconnectAt: at,
  });
};

const markDisconnectedLocally = async (
  cache: PresenceCache,
  occurredAt: string,
): Promise<void> => {
  const at = Date.now();
  store.dispatch(presenceDisconnected({at, nonce: occurredAt}));
  await writeCache({
    ...cache,
    status: 'disconnected',
    lastDisconnectAt: at,
  });
};

const ensureDisconnectedInStore = async (cache: PresenceCache): Promise<void> => {
  if (store.getState().presence.status === 'disconnected') {
    return;
  }

  const at = cache.lastDisconnectAt ?? Date.now();
  store.dispatch(presenceDisconnected({at, nonce: nowIso()}));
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

  const payload = withoutNullNetworkFields({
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
  });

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

const sendMobileDeviceEvent = async (payload: MobileDeviceEventPayload): Promise<void> => {
  await store
    .dispatch(nexAttendApi.endpoints.mobileDeviceEvent.initiate(withoutNullNetworkFields(payload)))
    .unwrap();
};

const canReachBackend = (snapshot: WifiSnapshot): boolean =>
  snapshot.isConnected && snapshot.isInternetReachable === true;

const hasIpAddress = (snapshot: WifiSnapshot): boolean =>
  typeof snapshot.ipAddress === 'string' && snapshot.ipAddress.trim().length > 0;

let pendingFlushInFlight: Promise<void> | null = null;
let lastPendingFlushFailureAt = 0;

const flushPendingEvents = async (): Promise<void> => {
  if (pendingFlushInFlight) {
    phoneLogger.info('Pending mobile event retry skipped: retry already in progress');
    return pendingFlushInFlight;
  }

  const sinceLastFailure = Date.now() - lastPendingFlushFailureAt;
  if (lastPendingFlushFailureAt && sinceLastFailure < PENDING_RETRY_COOLDOWN_MS) {
    phoneLogger.info('Pending mobile event retry skipped: retry cooldown active', {
      retryInMs: PENDING_RETRY_COOLDOWN_MS - sinceLastFailure,
    });
    return;
  }

  pendingFlushInFlight = flushPendingEventsUnlocked().finally(() => {
    pendingFlushInFlight = null;
  });

  return pendingFlushInFlight;
};

const flushPendingEventsUnlocked = async (): Promise<void> => {
  const pendingEvents = await readPendingEvents().catch(error => {
    phoneLogger.error('Mobile event retry queue read failed', error);
    return [];
  });

  if (!pendingEvents.length) {
    return;
  }

  let failedIndex = -1;
  for (const [index, payload] of pendingEvents.entries()) {
    try {
      phoneLogger.info('Retrying queued mobile event', {
        event: payload.event,
        occurredAt: payload.occurredAt,
        url: appConfig.mobileDeviceEventsUrl,
      });
      await sendMobileDeviceEvent(payload);
      await updateCacheAfterEvent(payload.event, payload.occurredAt);
      phoneLogger.info('Queued mobile event sent successfully', {
        event: payload.event,
        occurredAt: payload.occurredAt,
      });
    } catch (error) {
      phoneLogger.warn('Queued mobile event send deferred', error);
      lastPendingFlushFailureAt = Date.now();
      failedIndex = index;
      break;
    }
  }

  const remainingEvents = failedIndex === -1 ? [] : pendingEvents.slice(failedIndex);
  await writePendingEvents(remainingEvents).catch(error => {
    phoneLogger.error('Mobile event retry queue update failed', error);
  });

  if (!remainingEvents.length) {
    lastPendingFlushFailureAt = 0;
  }
};

let evaluationInFlight: Promise<void> | null = null;
let queuedEvaluationSnapshot: WifiSnapshot | undefined;

export const presenceEngine = {
  async evaluate(snapshot?: WifiSnapshot): Promise<void> {
    if (evaluationInFlight) {
      queuedEvaluationSnapshot = snapshot;
      phoneLogger.info('Presence evaluation queued: evaluation already in progress', {
        networkType: snapshot?.networkType,
        isConnected: snapshot?.isConnected,
        ssid: snapshot?.ssid,
      });
      return evaluationInFlight;
    }

    evaluationInFlight = (async () => {
      let nextSnapshot: WifiSnapshot | undefined = snapshot;

      do {
        queuedEvaluationSnapshot = undefined;
        await this.evaluateUnlocked(nextSnapshot);
        nextSnapshot = queuedEvaluationSnapshot;
      } while (nextSnapshot);
    })().finally(() => {
      evaluationInFlight = null;
      queuedEvaluationSnapshot = undefined;
    });

    return evaluationInFlight;
  },

  async evaluateUnlocked(snapshot?: WifiSnapshot): Promise<void> {
    const wifi = snapshot ?? (await wifiService.getSnapshot());
    store.dispatch(wifiObserved(wifi));

    const session = store.getState().auth.session;
    if (!session) {
      phoneLogger.warn('Presence evaluation skipped: no auth session');
      return;
    }

    const canSendEvents = canSendMobilePresence(wifi);
    if (canReachBackend(wifi)) {
      await flushPendingEvents();
    } else {
      phoneLogger.info('Pending mobile event retry skipped: network is offline', {
        networkType: wifi.networkType,
        isConnected: wifi.isConnected,
        isInternetReachable: wifi.isInternetReachable,
      });
    }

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

    if (!hasIpAddress(snapshot)) {
      phoneLogger.warn('Detected event postponed: WiFi IP address is unavailable', {
        ssid: snapshot.ssid,
        networkType: snapshot.networkType,
        isConnected: snapshot.isConnected,
        isInternetReachable: snapshot.isInternetReachable,
      });
      return;
    }

    if (!canReachBackend(snapshot)) {
      await enqueuePendingEvent(payload);
      phoneLogger.warn('Detected event queued: network is offline', {
        networkType: snapshot.networkType,
        isConnected: snapshot.isConnected,
        isInternetReachable: snapshot.isInternetReachable,
      });
      return;
    }

    try {
      phoneLogger.info('Sending detected event to mobile adapter', {
        url: appConfig.mobileDeviceEventsUrl,
        emailId: payload.emailId,
        phoneNo: payload.phoneNo,
        occurredAt: payload.occurredAt,
      });
      await sendMobileDeviceEvent(payload);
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
      await enqueuePendingEvent(payload);
      phoneLogger.warn('Detected event queued after send failure', describeError(error));
    }
  },

  async sendDisconnectIfNeeded(snapshot: WifiSnapshot, cache: PresenceCache): Promise<void> {
    const shouldSend =
      cache.status !== 'disconnected' &&
      elapsed(cache.lastDisconnectAt) > appConfig.disconnectDebounceMs;

    if (!shouldSend) {
      await ensureDisconnectedInStore(cache);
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

    await markDisconnectedLocally(cache, payload.occurredAt);

    if (!canReachBackend(snapshot)) {
      await enqueuePendingEvent(payload);
      phoneLogger.warn('Disconnected event stored locally: network is offline', {
        networkType: snapshot.networkType,
        isConnected: snapshot.isConnected,
        isInternetReachable: snapshot.isInternetReachable,
      });
      return;
    }

    try {
      phoneLogger.info('Sending disconnected event to mobile adapter', {
        url: appConfig.mobileDeviceEventsUrl,
        emailId: payload.emailId,
        phoneNo: payload.phoneNo,
        occurredAt: payload.occurredAt,
      });
      await sendMobileDeviceEvent(payload);
      phoneLogger.info('Disconnected event sent successfully', {
        emailId: payload.emailId,
        phoneNo: payload.phoneNo,
        occurredAt: payload.occurredAt,
      });
    } catch (error) {
      phoneLogger.error('Disconnected event send failed', error);
      await enqueuePendingEvent(payload);
      phoneLogger.warn('Disconnected event queued after local checkout', {
        networkType: snapshot.networkType,
        isConnected: snapshot.isConnected,
        isInternetReachable: snapshot.isInternetReachable,
      });
    }
  },

  async sendDisconnectNow(snapshot?: WifiSnapshot): Promise<void> {
    const wifi = snapshot ?? (await wifiService.getSnapshot());
    store.dispatch(wifiObserved(wifi));

    const payload = await buildMobileDeviceEventPayload('disconnected', wifi);
    if (!payload) {
      return;
    }

    await markDisconnectedLocally({status: 'connected'}, payload.occurredAt);

    if (!canReachBackend(wifi)) {
      await enqueuePendingEvent(payload);
      phoneLogger.warn('Forced disconnected event stored locally: network is offline', {
        networkType: wifi.networkType,
        isConnected: wifi.isConnected,
        isInternetReachable: wifi.isInternetReachable,
      });
      return;
    }

    try {
      phoneLogger.info('Sending forced disconnected event to mobile adapter', {
        url: appConfig.mobileDeviceEventsUrl,
        emailId: payload.emailId,
        phoneNo: payload.phoneNo,
        occurredAt: payload.occurredAt,
      });
      await sendMobileDeviceEvent(payload);
      phoneLogger.info('Forced disconnected event sent successfully', {
        emailId: payload.emailId,
        phoneNo: payload.phoneNo,
        occurredAt: payload.occurredAt,
      });
    } catch (error) {
      phoneLogger.error('Forced disconnected event send failed', error);
      await enqueuePendingEvent(payload);
      phoneLogger.warn('Forced disconnected event queued after local checkout', {
        networkType: wifi.networkType,
        isConnected: wifi.isConnected,
        isInternetReachable: wifi.isInternetReachable,
      });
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

    if (!canReachBackend(snapshot)) {
      await enqueuePendingEvent(payload);
      phoneLogger.warn('Heartbeat event queued: network is offline', {
        networkType: snapshot.networkType,
        isConnected: snapshot.isConnected,
        isInternetReachable: snapshot.isInternetReachable,
      });
      return;
    }

    try {
      phoneLogger.info('Sending heartbeat event to mobile adapter', {
        url: appConfig.mobileDeviceEventsUrl,
        emailId: payload.emailId,
        phoneNo: payload.phoneNo,
        occurredAt: payload.occurredAt,
      });
      await sendMobileDeviceEvent(payload);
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
      await enqueuePendingEvent(payload);
      phoneLogger.warn('Heartbeat event queued after send failure', describeError(error));
    }
  },
};
