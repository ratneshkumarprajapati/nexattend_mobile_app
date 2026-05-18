import {NativeModules, Platform} from 'react-native';
import DeviceInfo from 'react-native-device-info';
import {secureStorage} from '@/services/auth/secureStorage';
import {deviceProofService} from '@/services/security/deviceProof';
import {DeviceRegisterRequest} from '@/types/api';

interface NativeDeviceRegistrationInfo {
  deviceName?: string;
  macAddress?: string;
}

interface NativeDeviceIdentityModule {
  getDeviceRegistrationInfo: () => Promise<NativeDeviceRegistrationInfo>;
}

const nativeDeviceIdentity = NativeModules.NativeDeviceIdentity as
  | NativeDeviceIdentityModule
  | undefined;

export const normalizeMacAddress = (value: string): string => {
  const compact = value.replace(/[^a-fA-F0-9]/g, '').toUpperCase();
  return compact
    .slice(0, 12)
    .replace(/(.{2})(?=.)/g, '$1:')
    .slice(0, 17);
};

export const isValidMacAddress = (value: string): boolean => {
  const normalizedValue = normalizeMacAddress(value);
  return (
    /^([0-9A-F]{2}:){5}[0-9A-F]{2}$/.test(normalizedValue) &&
    normalizedValue !== '00:00:00:00:00:00' &&
    normalizedValue !== '02:00:00:00:00:00' &&
    normalizedValue !== 'FF:FF:FF:FF:FF:FF'
  );
};

export const deviceIdentityService = {
  async getStableDeviceId(): Promise<string> {
    const uniqueId = await DeviceInfo.getUniqueId();
    const secret = await secureStorage.getOrCreateDeviceSecret();
    const digest = await deviceProofService.hash(`${uniqueId}:${secret}`);
    return `nxa-${digest.slice(0, 32)}`;
  },

  async getProofSeedHash(): Promise<string> {
    const deviceId = await this.getStableDeviceId();
    return deviceProofService.createProofSeed(deviceId);
  },

  async getDeviceName(): Promise<string> {
    const nativeInfo =
      Platform.OS === 'android' && nativeDeviceIdentity
        ? await nativeDeviceIdentity.getDeviceRegistrationInfo().catch(() => undefined)
        : undefined;

    const [host, deviceName] = await Promise.all([
      DeviceInfo.getHost().catch(() => undefined),
      DeviceInfo.getDeviceName().catch(() => undefined),
    ]);

    return nativeInfo?.deviceName || host || deviceName || 'Unknown Device';
  },

  async collectDeviceRegistration(): Promise<DeviceRegisterRequest> {
    const nativeInfo =
      Platform.OS === 'android' && nativeDeviceIdentity
        ? await nativeDeviceIdentity.getDeviceRegistrationInfo().catch(() => undefined)
        : undefined;

    const [host, deviceName, macAddress] = await Promise.all([
      DeviceInfo.getHost().catch(() => undefined),
      DeviceInfo.getDeviceName().catch(() => undefined),
      DeviceInfo.getMacAddress().catch(() => ''),
    ]);

    return {
      deviceName: nativeInfo?.deviceName || host || deviceName || 'Unknown Device',
      phoneNo: '',
      macAddress: normalizeMacAddress(nativeInfo?.macAddress || macAddress),
    };
  },
};
