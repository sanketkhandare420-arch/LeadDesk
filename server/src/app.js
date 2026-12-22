import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { createRateLimiter } from './middleware/rateLimit.js';
import { publicRoutes } from './routes/public.js';
import { adminRoutes } from './routes/admin.js';
import { cronRoutes } from './routes/cron.js';
import { HOUR } from './constants.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const clientDist = path.resolve(__dirname, '../../client/dist');

export function createApp({
  leadLimiter = createRateLimiter({ max: 5, windowMs: HOUR, message: 'Too many submissions from your network. Please try again in an hour.' }),
  loginLimiter = createRateLimiter({ max: 10, windowMs: 15 * 60 * 1000, message: 'Too many login attempts. Try again in 15 minutes.' }),
} = {}) {
  const app = express();

  app.set('trust proxy', 1); // Render/Vercel sit behind a proxy; needed so req.ip is the real visitor IP
  app.disable('x-powered-by');
  app.use(helmet());
  app.use(express.json({ limit: '10kb' }));
  app.use(cookieParser());

  app.get('/api/health', (req, res) => res.json({ ok: true }));
  app.use('/api', publicRoutes({ leadLimiter }));
  app.use('/api/admin', adminRoutes({ loginLimiter }));
  app.use('/api/cron', cronRoutes());

  app.use('/api', (req, res) => res.status(404).json({ ok: false, error: 'Not found.' }));

  // In production the Express server also serves the built React app.
  if (fs.existsSync(clientDist)) {
    app.use(express.static(clientDist));
    app.use((req, res, next) => {
      if (req.method !== 'GET') return next();
      res.sendFile(path.join(clientDist, 'index.html'));
    });
  }

  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err.type === 'entity.parse.failed') return res.status(400).json({ ok: false, error: 'Invalid JSON.' });
    if (err.type === 'entity.too.large') return res.status(413).json({ ok: false, error: 'Request too large.' });
    console.error(err);
    res.status(500).json({ ok: false, error: 'Something went wrong.' });
  });

  return app;
}
