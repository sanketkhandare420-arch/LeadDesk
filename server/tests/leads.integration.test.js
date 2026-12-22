import { describe, it, expect, beforeAll, afterAll, afterEach } from 'vitest';
import mongoose from 'mongoose';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';
import { Lead } from '../src/models/Lead.js';

const valid = {
  name: 'Asha Patil',
  email: 'asha@example.com',
  phone: '9876543210',
  company: 'Patil Traders',
  budget: '50k-2l',
  message: 'We need a CRM for our sales team.',
};

let mongod;
beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
});
afterEach(async () => { await Lead.deleteMany({}); });
afterAll(async () => {
  await mongoose.disconnect();
  await mongod.stop();
});

describe('POST /api/leads', () => {
  it('server rejects bad data even without the form', async () => {
    const res = await request(createApp()).post('/api/leads').send({ ...valid, phone: '123' });
    expect(res.status).toBe(400);
    expect(res.body.errors.phone).toBeDefined();
    expect(await Lead.countDocuments()).toBe(0);
  });

  it('stores a valid lead', async () => {
    const res = await request(createApp()).post('/api/leads').send(valid);
    expect(res.status).toBe(201);
    expect(await Lead.countDocuments()).toBe(1);
  });

  it('honeypot: filled hidden field is accepted silently but NOT stored', async () => {
    const res = await request(createApp()).post('/api/leads').send({ ...valid, website: 'http://spam.example' });
    expect(res.status).toBe(201);
    expect(await Lead.countDocuments()).toBe(0);
  });

  it('same email within 24h updates the existing lead', async () => {
    const app = createApp();
    await request(app).post('/api/leads').send(valid);
    await request(app).post('/api/leads').send({ ...valid, phone: '9123456780', company: 'New Co' });
    const leads = await Lead.find();
    expect(leads).toHaveLength(1);
    expect(leads[0].company).toBe('New Co');
    expect(leads[0].submissionCount).toBe(2);
  });

  it('same phone within 24h updates the existing lead', async () => {
    const app = createApp();
    await request(app).post('/api/leads').send(valid);
    await request(app).post('/api/leads').send({ ...valid, email: 'other@example.com' });
    const leads = await Lead.find();
    expect(leads).toHaveLength(1);
    expect(leads[0].email).toBe('other@example.com');
  });

  it('same email AFTER 24h creates a new lead', async () => {
    const app = createApp();
    await request(app).post('/api/leads').send(valid);
    await Lead.updateMany({}, { lastSubmittedAt: new Date(Date.now() - 25 * 60 * 60 * 1000) });
    await request(app).post('/api/leads').send(valid);
    expect(await Lead.countDocuments()).toBe(2);
  });

  it('6th submission from one IP in an hour gets 429', async () => {
    const app = createApp();
    for (let i = 0; i < 5; i++) {
      const ok = await request(app).post('/api/leads').send({ ...valid, email: `u${i}@example.com`, phone: `98765432${10 + i}` });
      expect(ok.status).toBe(201);
    }
    const blocked = await request(app).post('/api/leads').send(valid);
    expect(blocked.status).toBe(429);
    expect(blocked.headers['retry-after']).toBeDefined();
  });
});

describe('admin protection', () => {
  it('lead list requires login', async () => {
    const res = await request(createApp()).get('/api/admin/leads');
    expect(res.status).toBe(401);
  });

  it('cron endpoint rejects a missing/wrong secret', async () => {
    process.env.CRON_SECRET = 'secret-for-tests';
    const app = createApp();
    expect((await request(app).get('/api/cron/daily')).status).toBe(401);
    expect((await request(app).get('/api/cron/daily').set('x-cron-secret', 'nope')).status).toBe(401);
    const ok = await request(app).get('/api/cron/daily').set('x-cron-secret', 'secret-for-tests');
    expect(ok.status).toBe(200);
    expect(ok.body.byStatus).toEqual({ new: 0, contacted: 0, qualified: 0, lost: 0 });
  });
});
