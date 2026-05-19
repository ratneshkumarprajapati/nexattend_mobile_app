export type ISODateString = string;

export interface Student {
  id: string;
  name: string;
  email: string;
  enrollmentNo?: string;
  role?: string;
  phoneNo?: string;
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

export interface RegisterRequest {
  email: string;
  password: string;
  role: 'STUDENT';
  firstName: string;
  lastName: string;
  phoneNo: string;
}

export interface DeviceRegisterRequest {
  deviceName: string;
  phoneNo: string;
  macAddress?: string;
}

export interface RegisteredDevice {
  id?: string;
  userId?: string;
  studentId?: string;
  deviceName?: string;
  macAddress?: string;
  hashedMac?: string;
  trusted?: boolean;
  registeredAt?: ISODateString;
}

export interface WifiSnapshot {
  ssid: string | null;
  ssidIssue?: 'location-services-off' | 'native-module-unavailable' | 'permission-missing' | 'unknown' | null;
  bssid?: string | null;
  ipAddress?: string | null;
  subnet?: string | null;
  strength?: number | null;
  frequency?: number | null;
  linkSpeed?: number | null;
  rxLinkSpeed?: number | null;
  txLinkSpeed?: number | null;
  networkType?: string | null;
  ssidSource?: 'netinfo' | 'wifi-reborn' | null;
  isConnected: boolean;
  isInternetReachable?: boolean | null;
}

export type PresenceEventType = 'connect' | 'disconnect' | 'heartbeat';

export type MobileDeviceEventType = 'detected' | 'disconnected' | 'heartbeat';

export interface MobileDeviceEventPayload {
  event: MobileDeviceEventType;
  emailId: string;
  phoneNo: string;
  deviceId: string;
  deviceName: string;
  ip?: string | null;
  platform: string;
  appVersion: string;
  batteryLevel?: number;
  networkType?: string | null;
  latitude?: number;
  longitude?: number;
  accuracyMeters?: number;
  occurredAt: ISODateString;
}

export interface PresencePayload {
  studentId: string;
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
