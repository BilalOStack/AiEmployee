import winston from 'winston';
import { env, isProd } from '../config/env.js';

const { combine, timestamp, errors, json, colorize, printf } = winston.format;

const devFormat = combine(
  colorize(),
  timestamp({ format: 'HH:mm:ss' }),
  errors({ stack: true }),
  printf(({ level, message, timestamp: ts, stack, ...meta }) => {
    const rest = Object.keys(meta).length ? ` ${JSON.stringify(meta)}` : '';
    return `${ts} ${level} ${stack ?? message}${rest}`;
  }),
);

const prodFormat = combine(timestamp(), errors({ stack: true }), json());

export const logger = winston.createLogger({
  level: env.LOG_LEVEL,
  format: isProd ? prodFormat : devFormat,
  defaultMeta: { service: 'worksphere-api' },
  transports: [new winston.transports.Console()],
});

/** Child logger carrying per-request context. */
export function requestLogger(requestId: string, userId?: string) {
  return logger.child({ requestId, ...(userId ? { userId } : {}) });
}
