const DEFAULT_PORT = 4300;
const DEVELOPMENT_JWT_SECRET = 'local_development_secret_change_me';

function parsePort(value) {
  const port = Number(value || DEFAULT_PORT);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT must be an integer between 1 and 65535.');
  }
  return port;
}

function loadConfig(env = process.env) {
  const isProduction = env.NODE_ENV === 'production';
  const jwtSecret = env.JWT_SECRET || (isProduction ? '' : DEVELOPMENT_JWT_SECRET);

  if (isProduction && jwtSecret.length < 32) {
    throw new Error('JWT_SECRET must contain at least 32 characters in production.');
  }

  if (!isProduction && !env.JWT_SECRET) {
    console.warn('[config] Using the development JWT secret. Set JWT_SECRET before deployment.');
  }

  return Object.freeze({
    environment: env.NODE_ENV || 'development',
    isProduction,
    port: parsePort(env.PORT),
    jwtSecret,
    allowedOrigins: (env.ALLOWED_ORIGINS || '')
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
    jsonLimit: env.JSON_BODY_LIMIT || '100kb'
  });
}

module.exports = { loadConfig, parsePort };
