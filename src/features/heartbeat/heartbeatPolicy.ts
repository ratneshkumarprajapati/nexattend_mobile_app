import {appConfig} from '@/application/config';

export const heartbeatPolicy = {
  intervalMs: appConfig.heartbeatIntervalMs,
  requiresCampusWifi: true,
};
