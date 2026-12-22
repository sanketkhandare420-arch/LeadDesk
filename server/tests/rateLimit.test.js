import { describe, it, expect } from 'vitest';
import { createRateLimiter } from '../src/middleware/rateLimit.js';
import { yesterdayRangeIST } from '../src/utils/dates.js';
import { csvCell } from '../src/utils/csv.js';

const HOUR = 60 * 60 * 1000;

describe('rate limiter (5 per hour)', () => {
  it('allows 5 requests and blocks the 6th', () => {
    let t = 0;
    const limiter = createRateLimiter({ max: 5, windowMs: HOUR, now: () => t });
    for (let i = 0; i < 5; i++) expect(limiter.consume('1.1.1.1').allowed).toBe(true);
    const sixth = limiter.consume('1.1.1.1');
    expect(sixth.allowed).toBe(false);
    expect(sixth.retryAfterMs).toBeGreaterThan(0);
  });

  it('counts each IP separately', () => {
    const limiter = createRateLimiter({ max: 5, windowMs: HOUR, now: () => 0 });
    for (let i = 0; i < 5; i++) limiter.consume('1.1.1.1');
    expect(limiter.consume('2.2.2.2').allowed).toBe(true);
  });

  it('lets the IP in again after the hour passes', () => {
    let t = 0;
    const limiter = createRateLimiter({ max: 5, windowMs: HOUR, now: () => t });
    for (let i = 0; i < 5; i++) limiter.consume('1.1.1.1');
    expect(limiter.consume('1.1.1.1').allowed).toBe(false);
    t = HOUR + 1;
    expect(limiter.consume('1.1.1.1').allowed).toBe(true);
  });
});

describe('helpers', () => {
  it('yesterday range is a 24h window in India time', () => {
    // 2026-12-20 02:00 IST == 2026-12-19 20:30 UTC
    const { start, end, label } = yesterdayRangeIST(new Date('2026-12-19T20:30:00Z'));
    expect(label).toBe('2026-12-19');
    expect(end.getTime() - start.getTime()).toBe(24 * HOUR);
    expect(start.toISOString()).toBe('2026-12-18T18:30:00.000Z'); // 19 Dec 00:00 IST
  });

  it('CSV cells are quoted and formula-safe', () => {
    expect(csvCell('a,b')).toBe('"a,b"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell('=SUM(A1)')).toBe("'=SUM(A1)");
  });
});
