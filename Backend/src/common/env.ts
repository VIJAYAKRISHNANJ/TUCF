/**
 * Checks the settings the app can't run safely without, once at startup
 * (ConfigModule `validate`). A bad value stops the app with a clear message
 * instead of failing later, or worse, running insecurely.
 */
export const MIN_JWT_SECRET_LENGTH = 32;

export function validateEnv(raw: Record<string, unknown>) {
  // An empty value (KEY="" in .env, a placeholder) means "not set", so a real
  // value from the environment is used instead of it.
  const config = Object.fromEntries(
    Object.entries(raw).filter(([, value]) => value !== ''),
  );
  const problems: string[] = [];

  const secret = typeof config.JWT_SECRET === 'string' ? config.JWT_SECRET : '';
  if (secret.length < MIN_JWT_SECRET_LENGTH) {
    // A short secret can be guessed offline from any token, and then anyone
    // can sign tokens for any user.
    problems.push(
      `JWT_SECRET must be at least ${MIN_JWT_SECRET_LENGTH} characters (generate one with: node -e "console.log(require('crypto').randomBytes(48).toString('hex'))")`,
    );
  }
  if (typeof config.DATABASE_URL !== 'string' || !config.DATABASE_URL) {
    problems.push('DATABASE_URL is not set');
  }

  if (problems.length) {
    // The message names the setting, never its value.
    throw new Error(`Invalid configuration:\n- ${problems.join('\n- ')}`);
  }
  return config;
}

/** Origins allowed to call the API from a browser (comma-separated CORS_ORIGINS). */
export function corsOrigins(raw: string | undefined): string[] {
  const list = (raw ?? '')
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);
  return list.length ? list : ['http://localhost:5173'];
}
