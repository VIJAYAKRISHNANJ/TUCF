import { ConsoleLogger, type LogLevel } from '@nestjs/common';

const LEVELS: LogLevel[] = [
  'fatal',
  'error',
  'warn',
  'log',
  'debug',
  'verbose',
];

/**
 * The app's logger. LOG_LEVEL sets the most detailed level shown (default
 * "log"; "debug" adds cache hits and similar). LOG_FORMAT=json prints one JSON
 * object per line, which log services (Loki, CloudWatch, Datadog) can search.
 */
export function createLogger(env: NodeJS.ProcessEnv = process.env) {
  const wanted = (env.LOG_LEVEL ?? 'log') as LogLevel;
  const index = LEVELS.indexOf(wanted);
  const logLevels = LEVELS.slice(0, index === -1 ? 4 : index + 1);
  return new ConsoleLogger({
    json: env.LOG_FORMAT === 'json',
    logLevels,
    colors: env.LOG_FORMAT !== 'json',
  });
}
