import { BUDGETS } from './constants.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const INDIAN_MOBILE_RE = /^[6-9]\d{9}$/;

/** "+91 98765-43210" -> "9876543210". Returns the cleaned string (may still be invalid). */
export function normalizePhone(value) {
  let digits = String(value).replace(/[\s\-()]/g, '');
  if (digits.startsWith('+91')) digits = digits.slice(3);
  else if (digits.startsWith('91') && digits.length === 12) digits = digits.slice(2);
  return digits;
}

/**
 * Validates and cleans an enquiry. Never trusts the browser.
 * Returns { ok: true, data } or { ok: false, errors: { field: message } }.
 */
export function validateLead(input) {
  const errors = {};
  const body = input && typeof input === 'object' && !Array.isArray(input) ? input : {};

  // Every field must be a plain string. This also blocks NoSQL operator objects like {"$ne": ""}.
  const str = (key) => (typeof body[key] === 'string' ? body[key].trim() : '');

  const name = str('name');
  const email = str('email').toLowerCase();
  const phone = normalizePhone(str('phone'));
  const company = str('company');
  const budget = str('budget');
  const message = str('message');

  if (name.length < 2 || name.length > 100) errors.name = 'Enter your name (2–100 characters).';
  if (email.length > 254 || !EMAIL_RE.test(email)) errors.email = 'Enter a valid email address.';
  if (!INDIAN_MOBILE_RE.test(phone)) errors.phone = 'Enter a 10-digit Indian mobile number.';
  if (company.length < 2 || company.length > 100) errors.company = 'Enter your company name (2–100 characters).';
  if (!BUDGETS.includes(budget)) errors.budget = 'Choose a budget.';
  if (message.length < 10 || message.length > 1000) errors.message = 'Tell us more (10–1000 characters).';

  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, data: { name, email, phone, company, budget, message } };
}
