import { Router } from 'express';
import { validateLead } from '../validation.js';
import { upsertLead } from '../services/leads.js';

export function publicRoutes({ leadLimiter }) {
  const router = Router();

  // The limiter runs first, so spam bots are counted even if they fail validation.
  router.post('/leads', leadLimiter, async (req, res, next) => {
    try {
      // Honeypot: real people never see this field. Bots fill it.
      // We pretend it worked so the bot learns nothing, but we store nothing.
      if (typeof req.body?.website === 'string' && req.body.website.trim() !== '') {
        return res.status(201).json({ ok: true });
      }

      const result = validateLead(req.body);
      if (!result.ok) return res.status(400).json({ ok: false, errors: result.errors });

      await upsertLead(result.data);
      // Same response for new and duplicate leads, so nobody can probe which emails exist.
      res.status(201).json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
