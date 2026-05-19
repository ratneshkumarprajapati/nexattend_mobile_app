import {useCallback, useState} from 'react';
import {
  startForegroundPresenceService,
  stopForegroundPresenceService,
} from '@/services/background/backgroundPresence';
import {presencePermissions} from '@/services/permissions/presencePermissions';
import {presenceEngine} from '@/services/presence/presenceEngine';

export const usePresenceMonitoring = () => {
  const [starting, setStarting] = useState(false);
  const [stopping, setStopping] = useState(false);

  const start = useCallback(async () => {
    setStarting(true);
    try {
      const granted = await presencePermissions.requestWifiPermissions();
      if (granted) {
        await startForegroundPresenceService();
        await presenceEngine.evaluate();
      }
    } finally {
      setStarting(false);
    }
  }, []);

  const stop = useCallback(async () => {
    setStopping(true);
    try {
      await stopForegroundPresenceService();
    } finally {
      setStopping(false);
    }
  }, []);

  return {
    starting,
    stopping,
    start,
    stop,
  };
};
