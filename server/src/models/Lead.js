import mongoose from 'mongoose';
import { BUDGETS, STATUSES } from '../constants.js';

const statusChangeSchema = new mongoose.Schema(
  {
    status: { type: String, enum: STATUSES, required: true },
    changedAt: { type: Date, required: true },
  },
  { _id: false }
);

const leadSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true, index: true },
    phone: { type: String, required: true, index: true },
    company: { type: String, required: true, trim: true },
    budget: { type: String, enum: BUDGETS, required: true },
    message: { type: String, required: true, trim: true },

    status: { type: String, enum: STATUSES, default: 'new', index: true },
    statusHistory: { type: [statusChangeSchema], default: [] },

    submissionCount: { type: Number, default: 1 },
    lastSubmittedAt: { type: Date, required: true, index: true },

    // Delivery state of the "qualified" webhook (see services/webhook.js)
    webhook: {
      state: { type: String, enum: ['none', 'pending', 'delivered', 'failed'], default: 'none' },
      attempts: { type: Number, default: 0 },
      lastError: { type: String, default: '' },
      lastAttemptAt: { type: Date },
    },
  },
  { timestamps: true } // createdAt, updatedAt
);

export const Lead = mongoose.models.Lead || mongoose.model('Lead', leadSchema);
