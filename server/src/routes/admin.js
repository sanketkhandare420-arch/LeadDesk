import { Router } from 'express';
import mongoose from 'mongoose';
import { Lead } from '../models/Lead.js';
import { BUDGETS, STATUSES } from '../constants.js';
import { config } from '../config.js';
import { requireAdmin, safeEqual, startSession, endSession } from '../middleware/auth.js';
import { csvRow } from '../utils/csv.js';
import { sendQualifiedWebhook } from '../services/webhook.js';

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Builds the Mongo filter from query params. Anything that is not a plain string is ignored. */
function buildFilter(query) {
  const filter = {};
  const search = typeof query.search === 'string' ? query.search.trim().slice(0, 100) : '';
  if (search) {
    const rx = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ name: rx }, { email: rx }, { phone: rx }];
  }
  if (typeof query.budget === 'string' && BUDGETS.includes(query.budget)) filter.budget = query.budget;
  if (typeof query.status === 'string' && STATUSES.includes(query.status)) filter.status = query.status;
  return filter;
}

export function adminRoutes({ loginLimiter }) {
  const router = Router();

  // ---------- session ----------
  router.post('/login', loginLimiter, (req, res) => {
    const password = req.body?.password;
    const expected = config.adminPassword;
    if (typeof password !== 'string' || !expected || !safeEqual(password, expected)) {
      return res.status(401).json({ ok: false, error: 'Incorrect password.' });
    }
    startSession(res);
    res.json({ ok: true });
  });

  router.post('/logout', (req, res) => {
    endSession(res);
    res.json({ ok: true });
  });

  router.get('/me', requireAdmin, (req, res) => res.json({ ok: true }));

  // ---------- leads ----------
  router.get('/leads', requireAdmin, async (req, res, next) => {
    try {
      const filter = buildFilter(req.query);
      const page = Math.max(1, parseInt(req.query.page, 10) || 1);
      const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));

      const [leads, total] = await Promise.all([
        Lead.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
        Lead.countDocuments(filter),
      ]);
      res.json({ ok: true, leads, total, page, pages: Math.max(1, Math.ceil(total / limit)) });
    } catch (err) {
      next(err);
    }
  });

  // CSV of the CURRENT filtered list (same query params as the list). Streamed row by row.
  router.get('/leads/export.csv', requireAdmin, async (req, res, next) => {
    try {
      const filter = buildFilter(req.query);
      const stamp = new Date().toISOString().slice(0, 10);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="leads-${stamp}.csv"`);

      res.write(csvRow(['Name', 'Email', 'Phone', 'Company', 'Budget', 'Status', 'Message', 'Submissions', 'Created at', 'Last submitted at', 'Status history']));
      for await (const l of Lead.find(filter).sort({ createdAt: -1 }).lean().cursor()) {
        const history = l.statusHistory.map((h) => `${h.status} @ ${new Date(h.changedAt).toISOString()}`).join('; ');
        res.write(csvRow([l.name, l.email, l.phone, l.company, l.budget, l.status, l.message, l.submissionCount, l.createdAt.toISOString(), l.lastSubmittedAt.toISOString(), history]));
      }
      res.end();
    } catch (err) {
      if (res.headersSent) return res.end();
      next(err);
    }
  });

  router.patch('/leads/:id/status', requireAdmin, async (req, res, next) => {
    try {
      const { id } = req.params;
      const status = req.body?.status;
      if (!mongoose.isValidObjectId(id)) return res.status(400).json({ ok: false, error: 'Invalid lead id.' });
      if (typeof status !== 'string' || !STATUSES.includes(status)) {
        return res.status(400).json({ ok: false, error: `Status must be one of: ${STATUSES.join(', ')}.` });
      }

      const lead = await Lead.findById(id);
      if (!lead) return res.status(404).json({ ok: false, error: 'Lead not found.' });

      if (lead.status !== status) {
        lead.status = status;
        lead.statusHistory.push({ status, changedAt: new Date() }); // timestamp of every change
        await lead.save();

        // Fire and forget: the admin does not wait for the webhook. Failures are stored on the lead.
        if (status === 'qualified') {
          sendQualifiedWebhook(lead).catch((e) => console.error('[webhook] unexpected error', e));
        }
      }
      res.json({ ok: true, lead });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
