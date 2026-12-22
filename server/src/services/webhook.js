import { Lead } from '../models/Lead.js';
import { config } from '../config.js';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * POSTs JSON to WEBHOOK_URL when a lead becomes "qualified".
 * Retries with growing delays (1s, 5s, 15s, 60s) -> 5 attempts in total.
 * The result is saved on the lead (webhook.state) so a failure is visible, not silent.
 */
export async function sendQualifiedWebhook(lead, { url = config.webhookUrl, delays = [1000, 5000, 15000, 60000], fetchImpl = fetch } = {}) {
  if (!url) return { skipped: true };

  const payload = {
    event: 'lead.qualified',
    sentAt: new Date().toISOString(),
    lead: {
      id: String(lead._id),
      name: lead.name,
      email: lead.email,
      phone: lead.phone,
      company: lead.company,
      budget: lead.budget,
      message: lead.message,
      status: lead.status,
    },
  };

  await Lead.updateOne({ _id: lead._id }, { 'webhook.state': 'pending', 'webhook.attempts': 0, 'webhook.lastError': '' });

  const maxAttempts = delays.length + 1;
  let lastError = '';

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const response = await fetchImpl(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'User-Agent': 'LeadDesk-Webhook/1.0' },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(10000),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);

      await Lead.updateOne(
        { _id: lead._id },
        { 'webhook.state': 'delivered', 'webhook.attempts': attempt, 'webhook.lastError': '', 'webhook.lastAttemptAt': new Date() }
      );
      return { delivered: true, attempts: attempt };
    } catch (err) {
      lastError = err.message || 'unknown error';
      console.error(`[webhook] attempt ${attempt}/${maxAttempts} failed for lead ${lead._id}: ${lastError}`);
      await Lead.updateOne(
        { _id: lead._id },
        { 'webhook.attempts': attempt, 'webhook.lastError': lastError, 'webhook.lastAttemptAt': new Date() }
      );
      if (attempt < maxAttempts) await sleep(delays[attempt - 1]);
    }
  }

  await Lead.updateOne({ _id: lead._id }, { 'webhook.state': 'failed' });
  console.error(`[webhook] GAVE UP for lead ${lead._id}: ${lastError}`);
  return { delivered: false, attempts: maxAttempts };
}
