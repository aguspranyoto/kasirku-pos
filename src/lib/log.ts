type Level = 'debug' | 'info' | 'error';

const prefix = (level: Level) => `[kasirku:${level}]`;

export const log = {
  debug: (...args: unknown[]) => {
    if (__DEV__) console.debug(prefix('debug'), ...args);
  },
  info: (...args: unknown[]) => {
    console.info(prefix('info'), ...args);
  },
  error: (message: string, err?: unknown) => {
    console.error(prefix('error'), message, err);
  },
};
