export type LogLevelName = 'debug' | 'info' | 'warn' | 'error';

export interface Logger {
  debug(message: string, context?: unknown): void;
  info(message: string, context?: unknown): void;
  warn(message: string, context?: unknown): void;
  error(message: string, context?: unknown): void;
}

export interface LoggerOptions {
  level?: LogLevelName;
  writer?: Pick<Console, 'error'>;
}

const LEVEL_WEIGHT: Record<LogLevelName, number> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40
};

export function createLogger(options: LoggerOptions = {}): Logger {
  const level = options.level ?? readLogLevelFromEnv();
  const writer = options.writer ?? console;

  function shouldLog(messageLevel: LogLevelName): boolean {
    return LEVEL_WEIGHT[messageLevel] >= LEVEL_WEIGHT[level];
  }

  function write(messageLevel: LogLevelName, message: string, context?: unknown): void {
    if (!shouldLog(messageLevel)) {
      return;
    }

    const payload = context === undefined ? '' : ` ${JSON.stringify(sanitizeContext(context))}`;
    writer.error(`${messageLevel.toUpperCase()} ${message}${payload}`);
  }

  return {
    debug: (message, context) => write('debug', message, context),
    info: (message, context) => write('info', message, context),
    warn: (message, context) => write('warn', message, context),
    error: (message, context) => write('error', message, context)
  };
}

export function createSilentLogger(): Logger {
  return {
    debug: () => undefined,
    info: () => undefined,
    warn: () => undefined,
    error: () => undefined
  };
}

export function readLogLevelFromEnv(): LogLevelName {
  const raw = process.env.LOG_LEVEL?.toLowerCase();
  if (raw === 'debug' || raw === 'info' || raw === 'warn' || raw === 'error') {
    return raw;
  }

  return process.env.DEBUG ? 'debug' : 'info';
}

function sanitizeContext(context: unknown): unknown {
  if (context instanceof Error) {
    return {
      name: context.name,
      message: context.message,
      stack: process.env.DEBUG ? context.stack : undefined
    };
  }

  return context;
}
