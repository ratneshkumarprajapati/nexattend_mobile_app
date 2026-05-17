export const nowIso = (): string => new Date().toISOString();

export const elapsed = (lastTimestamp?: number): number =>
  lastTimestamp ? Date.now() - lastTimestamp : Number.POSITIVE_INFINITY;
