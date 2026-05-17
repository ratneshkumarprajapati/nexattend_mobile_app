import DeviceInfo from 'react-native-device-info';
import {secureStorage} from '@/services/auth/secureStorage';
import {deviceProofService} from '@/services/security/deviceProof';
import {wifiService} from '@/services/wifi/wifiService';
import {DeviceMetadata} from '@/types/api';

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

  async collectMetadata(): Promise<DeviceMetadata> {
    const [deviceId, deviceName, macAddress, ipAddress, ssid, manufacturer] =
      await Promise.all([
        this.getStableDeviceId(),
        DeviceInfo.getDeviceName().catch(() => 'Unknown Device'),
        DeviceInfo.getMacAddress().catch(() => undefined),
        DeviceInfo.getIpAddress().catch(() => undefined),
        wifiService.getCurrentSsid().catch(() => null),
        DeviceInfo.getManufacturer().catch(() => undefined),
      ]);

    const proofSeedHash = await deviceProofService.createProofSeed(deviceId);
    const fingerprintBase = [
      deviceId,
      DeviceInfo.getBrand(),
      DeviceInfo.getModel(),
      DeviceInfo.getSystemName(),
      DeviceInfo.getSystemVersion(),
      DeviceInfo.getBundleId(),
    ].join('|');

    return {
      deviceId,
      deviceName,
      hostname: await DeviceInfo.getHost().catch(() => undefined),
      osName: DeviceInfo.getSystemName(),
      osVersion: DeviceInfo.getSystemVersion(),
      appVersion: DeviceInfo.getVersion(),
      buildNumber: DeviceInfo.getBuildNumber(),
      brand: DeviceInfo.getBrand(),
      model: DeviceInfo.getModel(),
      manufacturer,
      macAddress,
      ipAddress,
      wifiSsid: ssid ?? undefined,
      fingerprint: await deviceProofService.hash(fingerprintBase),
      proofSeedHash,
    };
  },
};
