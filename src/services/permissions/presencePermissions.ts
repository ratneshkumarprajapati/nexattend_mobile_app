import {PermissionsAndroid, Platform, type Permission} from 'react-native';

export const presencePermissions = {
  async requestWifiPermissions(): Promise<boolean> {
    if (Platform.OS !== 'android') {
      return true;
    }

    const fineLocation = PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION as Permission;
    const coarseLocation = PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION as Permission;
    const permissions: Permission[] = [fineLocation, coarseLocation];

    if (Platform.Version >= 33) {
      permissions.push(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS as Permission);
    }

    const result = await PermissionsAndroid.requestMultiple(permissions);

    return (
      result[fineLocation] === PermissionsAndroid.RESULTS.GRANTED ||
      result[coarseLocation] === PermissionsAndroid.RESULTS.GRANTED
    );
  },
};
