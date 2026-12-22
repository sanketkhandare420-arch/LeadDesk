import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { config } from '../config.js';

const SESSION_HOURS = 8;
export const SESSION_COOKIE = 'leaddesk_session';

/** Constant-time string comparison (hash first so lengths always match). */
export function safeEqual(a, b) {
  const ha = crypto.createHash('sha256').update(String(a)).digest();
  const hb = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}

export function cookieOptions() {
  return {
    httpOnly: true,                 // JavaScript in the page cannot read it
    secure: config.isProd,          // HTTPS only in production
    sameSite: 'strict',             // not sent on cross-site requests (CSRF protection)
    maxAge: SESSION_HOURS * 60 * 60 * 1000,
    path: '/',
  };
}

export function startSession(res) {
  const token = jwt.sign({ role: 'admin' }, config.sessionSecret, { expiresIn: `${SESSION_HOURS}h` });
  res.cookie(SESSION_COOKIE, token, cookieOptions());
}

export function endSession(res) {
  const { maxAge, ...rest } = cookieOptions();
  res.clearCookie(SESSION_COOKIE, rest);
}

export function requireAdmin(req, res, next) {
  try {
    const token = req.cookies?.[SESSION_COOKIE];
    if (!token) throw new Error('no token');
    const payload = jwt.verify(token, config.sessionSecret);
    if (payload.role !== 'admin') throw new Error('bad role');
    next();
  } catch {
    res.status(401).json({ ok: false, error: 'Not signed in.' });
  }
}

export function requireCronSecret(req, res, next) {
  const expected = config.cronSecret;
  const given = req.get('x-cron-secret');
  if (!expected || !given || !safeEqual(given, expected)) {
    return res.status(401).json({ ok: false, error: 'Invalid cron secret.' });
  }
  next();
}
