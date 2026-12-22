import 'dotenv/config';

// Getters so values are read when used (makes tests and env changes easy).
export const config = {
  get port() { return Number(process.env.PORT) || 5000; },
  get mongoUri() { return process.env.MONGODB_URI; },
  get adminPassword() { return process.env.ADMIN_PASSWORD; },
  get sessionSecret() { return process.env.SESSION_SECRET; },
  get cronSecret() { return process.env.CRON_SECRET; },
  get webhookUrl() { return process.env.WEBHOOK_URL; },
  get isProd() { return process.env.NODE_ENV === 'production'; },
};

export function assertRequiredConfig() {
  const missing = ['MONGODB_URI', 'ADMIN_PASSWORD', 'SESSION_SECRET', 'CRON_SECRET']
    .filter((key) => !process.env[key]);
  if (missing.length) {
    throw new Error(`Missing environment variables: ${missing.join(', ')}`);
  }
  if (process.env.SESSION_SECRET.length < 32) {
    throw new Error('SESSION_SECRET must be at least 32 characters');
  }
}
