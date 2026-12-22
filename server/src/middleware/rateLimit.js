/**
 * Sliding-window rate limiter, kept in memory.
 * Fine for one server instance; for several instances move the counters to Redis/Mongo.
 */
export function createRateLimiter({ max, windowMs, now = Date.now, message = 'Too many requests. Please try again later.' }) {
  const hits = new Map(); // key -> array of timestamps

  function consume(key) {
    const t = now();
    const recent = (hits.get(key) || []).filter((ts) => t - ts < windowMs);
    if (recent.length >= max) {
      hits.set(key, recent);
      return { allowed: false, retryAfterMs: windowMs - (t - recent[0]) };
    }
    recent.push(t);
    hits.set(key, recent);
    return { allowed: true, retryAfterMs: 0 };
  }

  function middleware(req, res, next) {
    const result = consume(req.ip);
    if (!result.allowed) {
      res.set('Retry-After', String(Math.ceil(result.retryAfterMs / 1000)));
      return res.status(429).json({ ok: false, error: message });
    }
    next();
  }

  // Drop stale keys so memory does not grow forever.
  const cleaner = setInterval(() => {
    const t = now();
    for (const [key, list] of hits) {
      if (list.every((ts) => t - ts >= windowMs)) hits.delete(key);
    }
  }, 10 * 60 * 1000);
  cleaner.unref();

  middleware.consume = consume;
  return middleware;
}
