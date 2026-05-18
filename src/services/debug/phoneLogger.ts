type LogLevel = 'info' | 'warn' | 'error';

export interface PhoneLogEntry {
  id: number;
  at: string;
  level: LogLevel;
  message: string;
  details?: string;
}

type Listener = (logs: PhoneLogEntry[]) => void;

const listeners = new Set<Listener>();
let entries: PhoneLogEntry[] = [];
let nextId = 1;

const emit = (): void => {
  const snapshot = [...entries];
  listeners.forEach(listener => listener(snapshot));
};

const formatDetails = (details: unknown): string | undefined => {
  if (details === undefined) {
    return undefined;
  }

  if (typeof details === 'string') {
    return details;
  }

  try {
    return JSON.stringify(details);
  } catch {
    return String(details);
  }
};

const add = (level: LogLevel, message: string, details?: unknown): void => {
  const consoleDetails = details === undefined ? [] : [details];
  const consoleMessage = `[Phone] ${message}`;
  if (level === 'error') {
    console.error(consoleMessage, ...consoleDetails);
  } else if (level === 'warn') {
    console.warn(consoleMessage, ...consoleDetails);
  } else {
    console.info(consoleMessage, ...consoleDetails);
  }

  entries = [
    {
      id: nextId,
      at: new Date().toLocaleTimeString(),
      level,
      message,
      details: formatDetails(details),
    },
    ...entries,
  ].slice(0, 40);
  nextId += 1;
  emit();
};

export const phoneLogger = {
  info(message: string, details?: unknown): void {
    add('info', message, details);
  },

  warn(message: string, details?: unknown): void {
    add('warn', message, details);
  },

  error(message: string, details?: unknown): void {
    add('error', message, details);
  },

  clear(): void {
    entries = [];
    emit();
  },

  getSnapshot(): PhoneLogEntry[] {
    return [...entries];
  },

  subscribe(listener: Listener): () => void {
    listeners.add(listener);
    listener([...entries]);
    return () => {
      listeners.delete(listener);
    };
  },
};
