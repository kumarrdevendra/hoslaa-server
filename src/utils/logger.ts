import { env } from "@/config/env";

/**
 * Log level type
 */
type LogLevel = "debug" | "info" | "warn" | "error";

/**
 * Structured log metadata type
 */
export type LogMeta = Record<string, unknown>;

/**
 * Logger interface
 */
interface Logger {
  debug(message: string, meta?: LogMeta): void;
  info(message: string, meta?: LogMeta): void;
  warn(message: string, meta?: LogMeta): void;
  error(message: string, meta?: LogMeta): void;
}

/**
 * Format log output
 */
const formatLog = (
  level: LogLevel,
  message: string,
  meta?: LogMeta
): string => {
  const base = {
    timestamp: new Date().toISOString(),
    level,
    message,
    ...(meta ? { meta } : {})
  };

  // Dev mode: pretty logs
  if (env.NODE_ENV === "development") {
    return `[${base.timestamp}] ${level.toUpperCase()}: ${message} ${
      meta ? JSON.stringify(meta, null, 2) : ""
    }`;
  }

  // Prod mode: JSON logs
  return JSON.stringify(base);
};

/**
 * Logger implementation
 */
class AppLogger implements Logger {
  private readonly levelPriority: Record<LogLevel, number> = {
    debug: 10,
    info: 20,
    warn: 30,
    error: 40
  };

  private shouldLog(level: LogLevel): boolean {
    return (
      this.levelPriority[level] >=
      this.levelPriority[env.LOG_LEVEL]
    );
  }

  debug(message: string, meta?: LogMeta): void {
    if (!this.shouldLog("debug")) return;
    console.debug(formatLog("debug", message, meta));
  }

  info(message: string, meta?: LogMeta): void {
    if (!this.shouldLog("info")) return;
    console.info(formatLog("info", message, meta));
  }

  warn(message: string, meta?: LogMeta): void {
    if (!this.shouldLog("warn")) return;
    console.warn(formatLog("warn", message, meta));
  }

  error(message: string, meta?: LogMeta): void {
    if (!this.shouldLog("error")) return;
    console.error(formatLog("error", message, meta));
  }
}

/**
 * Singleton logger instance
 */
export const logger: Logger = new AppLogger();
