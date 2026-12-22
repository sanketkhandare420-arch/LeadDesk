import { Lead } from '../models/Lead.js';
import { DAY } from '../constants.js';

/**
 * Duplicate rule: if a lead with the same email OR phone submitted in the last 24 hours,
 * update that lead instead of creating a new one.
 */
export async function upsertLead(data, now = new Date()) {
  const since = new Date(now.getTime() - DAY);

  const existing = await Lead.findOne({
    lastSubmittedAt: { $gte: since },
    $or: [{ email: data.email }, { phone: data.phone }],
  }).sort({ lastSubmittedAt: -1 });

  if (existing) {
    existing.set({ ...data, lastSubmittedAt: now });
    existing.submissionCount += 1;
    await existing.save();
    return { lead: existing, created: false };
  }

  const lead = await Lead.create({
    ...data,
    lastSubmittedAt: now,
    statusHistory: [{ status: 'new', changedAt: now }],
  });
  return { lead, created: true };
}
