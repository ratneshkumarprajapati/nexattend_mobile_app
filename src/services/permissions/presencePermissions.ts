import {PermissionsAndroid, Platform, type Permission} from 'react-native';
import {phoneLogger} from '@/services/debug/phoneLogger';

const fineLocationPermission = PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION as Permission;
const coarseLocationPermission = PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION as Permission;
const nearbyWifiDevicesPermission = 'android.permission.NEARBY_WIFI_DEVICES' as Permission;

export const presencePermissions = {
  async requestWifiPermissions(): Promise<boolean> {
    if (Platform.OS !== 'android') {
      return true;
    }

    const permissions: Permission[] = [fineLocationPermission, coarseLocationPermission];

    if (Platform.Version >= 33) {
      permissions.push(nearbyWifiDevicesPermission);
      permissions.push(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS as Permission);
    }

    const result = await PermissionsAndroid.requestMultiple(permissions);
    phoneLogger.info('WiFi permission request result', result);

    const fineLocationGranted =
      result[fineLocationPermission] === PermissionsAndroid.RESULTS.GRANTED;

    if (!fineLocationGranted) {
      phoneLogger.warn('WiFi SSID permission blocked: fine location is required', {
        fineLocation: result[fineLocationPermission],
        coarseLocation: result[coarseLocationPermission],
        nearbyWifiDevices:
          Platform.Version >= 33 ? result[nearbyWifiDevicesPermission] : 'not-required',
      });
    }

    return fineLocationGranted;
  },

  async getWifiPermissionStatus(): Promise<Record<string, boolean | string>> {
    if (Platform.OS !== 'android') {
      return {platform: Platform.OS, ssidPermissionReady: true};
    }

    const fineLocation = await PermissionsAndroid.check(fineLocationPermission);
    const coarseLocation = await PermissionsAndroid.check(coarseLocationPermission);
    const nearbyWifiDevices =
      Platform.Version >= 33
        ? await PermissionsAndroid.check(nearbyWifiDevicesPermission)
        : 'not-required';

    return {
      platform: Platform.OS,
      androidVersion: String(Platform.Version),
      fineLocation,
      coarseLocation,
      nearbyWifiDevices,
      ssidPermissionReady: fineLocation,
    };
  },
};
