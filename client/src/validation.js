import { BUDGETS } from './constants.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const INDIAN_MOBILE_RE = /^[6-9]\d{9}$/;

export function normalizePhone(value) {
  let digits = value.replace(/[\s\-()]/g, '');
  if (digits.startsWith('+91')) digits = digits.slice(3);
  else if (digits.startsWith('91') && digits.length === 12) digits = digits.slice(2);
  return digits;
}

// Same rules as the server (server/src/validation.js). The server is the one that is enforced.
export function validateForm(values) {
  const errors = {};
  const name = values.name.trim();
  const company = values.company.trim();
  const message = values.message.trim();

  if (name.length < 2 || name.length > 100) errors.name = 'Enter your name (2–100 characters).';
  if (!EMAIL_RE.test(values.email.trim())) errors.email = 'Enter a valid email address.';
  if (!INDIAN_MOBILE_RE.test(normalizePhone(values.phone.trim()))) errors.phone = 'Enter a 10-digit Indian mobile number.';
  if (company.length < 2 || company.length > 100) errors.company = 'Enter your company name (2–100 characters).';
  if (!BUDGETS.some((b) => b.value === values.budget)) errors.budget = 'Choose a budget.';
  if (message.length < 10 || message.length > 1000) errors.message = 'Tell us more (10–1000 characters).';
  return errors;
}
