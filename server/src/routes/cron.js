import { Router } from 'express';
import { Lead } from '../models/Lead.js';
import { BUDGETS, STATUSES } from '../constants.js';
import { requireCronSecret } from '../middleware/auth.js';
import { yesterdayRangeIST } from '../utils/dates.js';

const zeroed = (keys) => Object.fromEntries(keys.map((k) => [k, 0]));

export function cronRoutes() {
  const router = Router();

  // Call with header:  x-cron-secret: <CRON_SECRET>
  router.get('/daily', requireCronSecret, async (req, res, next) => {
    try {
      const { start, end, label } = yesterdayRangeIST();
      const range = { createdAt: { $gte: start, $lt: end } };

      const [byStatusRows, byBudgetRows, webhooksFailed] = await Promise.all([
        Lead.aggregate([{ $match: range }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
        Lead.aggregate([{ $match: range }, { $group: { _id: '$budget', count: { $sum: 1 } } }]),
        Lead.countDocuments({ 'webhook.state': 'failed' }),
      ]);

      const byStatus = zeroed(STATUSES);
      const byBudget = zeroed(BUDGETS);
      byStatusRows.forEach((r) => { byStatus[r._id] = r.count; });
      byBudgetRows.forEach((r) => { byBudget[r._id] = r.count; });

      res.json({
        ok: true,
        date: label,               // yesterday, India time
        timezone: 'Asia/Kolkata',
        totalNewLeads: Object.values(byStatus).reduce((a, b) => a + b, 0),
        byStatus,
        byBudget,
        webhooksFailed,            // all-time count of qualified-webhooks that gave up
      });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
