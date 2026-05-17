export type ISODateString = string;

export interface Student {
  id: number;
  name: string;
  email: string;
  enrollmentNo?: string;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresAt: ISODateString;
}

export interface AuthSession {
  student: Student;
  tokens: AuthTokens;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface DeviceMetadata {
  deviceId: string;
  deviceName: string;
  hostname?: string;
  osName: string;
  osVersion: string;
  appVersion: string;
  buildNumber: string;
  brand?: string;
  model?: string;
  manufacturer?: string;
  macAddress?: string;
  ipAddress?: string;
  wifiSsid?: string;
  fingerprint: string;
  proofSeedHash: string;
}

export interface RegisteredDevice {
  id: string;
  studentId: number;
  deviceId: string;
  trusted: boolean;
  registeredAt: ISODateString;
}

export interface WifiSnapshot {
  ssid: string | null;
  bssid?: string | null;
  ipAddress?: string | null;
  isConnected: boolean;
  isInternetReachable?: boolean | null;
}

export type PresenceEventType = 'connect' | 'disconnect' | 'heartbeat';

export interface PresencePayload {
  studentId: number;
  deviceId: string;
  timestamp: ISODateString;
  source: 'mobile-app';
  nonce: string;
  proof: string;
  wifi: {
    ssid: string | null;
    ipAddress?: string | null;
  };
  app: {
    version: string;
  };
}

export interface ApiErrorBody {
  message: string;
  code?: string;
}
