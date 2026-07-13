import dotenv from 'dotenv';

dotenv.config();

const required = (key: string, fallback?: string): string => {
  const value = process.env[key] ?? fallback;
  if (value === undefined) {
    // Fail fast on missing critical config
    // eslint-disable-next-line no-console
    console.error(`Missing required environment variable: ${key}`);
    process.exit(1);
  }
  return value;
};

export const env = {
  NODE_ENV: process.env.NODE_ENV ?? 'development',
  PORT: parseInt(process.env.PORT ?? '5000', 10),
  API_PREFIX: process.env.API_PREFIX ?? '/api/v1',

  MONGO_URI: required('MONGO_URI', 'mongodb://127.0.0.1:27017/eom_db'),

  JWT_ACCESS_SECRET: required('JWT_ACCESS_SECRET', 'dev_access_secret'),
  JWT_REFRESH_SECRET: required('JWT_REFRESH_SECRET', 'dev_refresh_secret'),
  JWT_ACCESS_EXPIRES_IN: process.env.JWT_ACCESS_EXPIRES_IN ?? '15m',
  JWT_REFRESH_EXPIRES_IN: process.env.JWT_REFRESH_EXPIRES_IN ?? '7d',

  COOKIE_EXPIRES_DAYS: parseInt(process.env.COOKIE_EXPIRES_DAYS ?? '7', 10),

  CLIENT_URL: process.env.CLIENT_URL ?? 'http://localhost:3000',

  PAYMENT_GATEWAY_KEY: process.env.PAYMENT_GATEWAY_KEY ?? 'mock_key',
  PAYMENT_GATEWAY_SECRET: process.env.PAYMENT_GATEWAY_SECRET ?? 'mock_secret',

  RATE_LIMIT_WINDOW_MS: parseInt(process.env.RATE_LIMIT_WINDOW_MS ?? '900000', 10),
  RATE_LIMIT_MAX: parseInt(process.env.RATE_LIMIT_MAX ?? '200', 10),

  isProd: (process.env.NODE_ENV ?? 'development') === 'production',
};
