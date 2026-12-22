import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { Lead } from '../src/models/Lead.js';
import { sendQualifiedWebhook } from '../src/services/webhook.js';

let mongod;
beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
});
afterAll(async () => {
  await mongoose.disconnect();
  await mongod.stop();
});

const makeLead = () =>
  Lead.create({
    name: 'Asha', email: 'a@b.co', phone: '9876543210', company: 'Co', budget: '2l-10l',
    message: 'Hello there friend', status: 'qualified', lastSubmittedAt: new Date(),
  });

describe('qualified webhook', () => {
  it('retries until it succeeds', async () => {
    const lead = await makeLead();
    const fetchImpl = vi.fn()
      .mockRejectedValueOnce(new Error('network down'))
      .mockResolvedValueOnce({ ok: false, status: 500 })
      .mockResolvedValueOnce({ ok: true, status: 200 });
    const r = await sendQualifiedWebhook(lead, { url: 'http://x.test', delays: [1, 1, 1], fetchImpl });
    expect(r).toEqual({ delivered: true, attempts: 3 });
    expect((await Lead.findById(lead._id)).webhook.state).toBe('delivered');
  });

  it('marks the lead failed after all attempts', async () => {
    const lead = await makeLead();
    const fetchImpl = vi.fn().mockRejectedValue(new Error('boom'));
    const r = await sendQualifiedWebhook(lead, { url: 'http://x.test', delays: [1, 1], fetchImpl });
    expect(r.delivered).toBe(false);
    expect(fetchImpl).toHaveBeenCalledTimes(3);
    const saved = await Lead.findById(lead._id);
    expect(saved.webhook.state).toBe('failed');
    expect(saved.webhook.lastError).toBe('boom');
  });
});
