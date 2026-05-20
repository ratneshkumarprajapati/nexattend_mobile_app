export const describeError = (error: unknown): string => {
  if (error instanceof Error) {
    return error.message;
  }

  if (typeof error === 'string') {
    return error;
  }

  if (error && typeof error === 'object') {
    const record = error as Record<string, unknown>;

    if (typeof record.error === 'string') {
      return record.error;
    }

    if (typeof record.message === 'string') {
      return record.message;
    }

    if (typeof record.status === 'string' || typeof record.status === 'number') {
      const status = String(record.status);
      const data = record.data;
      if (data && typeof data === 'object') {
        const dataRecord = data as Record<string, unknown>;
        if (typeof dataRecord.message === 'string') {
          return `${status}: ${dataRecord.message}`;
        }
      }

      return status === 'FETCH_ERROR'
        ? 'Network request failed. The event will retry when internet is available.'
        : `Request failed with status ${status}.`;
    }

    try {
      return JSON.stringify(error);
    } catch {
      return 'Unexpected error.';
    }
  }

  return 'Unexpected error.';
};
