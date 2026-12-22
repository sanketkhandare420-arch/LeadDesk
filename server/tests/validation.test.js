import { describe, it, expect } from 'vitest';
import { validateLead, normalizePhone } from '../src/validation.js';

const valid = {
  name: 'Asha Patil',
  email: 'Asha@Example.com',
  phone: '9876543210',
  company: 'Patil Traders',
  budget: '50k-2l',
  message: 'We need a CRM for our sales team.',
};

describe('validateLead', () => {
  it('accepts a good enquiry and cleans it (lowercase email, trimmed)', () => {
    const r = validateLead({ ...valid, name: '  Asha Patil  ' });
    expect(r.ok).toBe(true);
    expect(r.data.email).toBe('asha@example.com');
    expect(r.data.name).toBe('Asha Patil');
  });

  it('rejects an invalid email', () => {
    const r = validateLead({ ...valid, email: 'not-an-email' });
    expect(r.ok).toBe(false);
    expect(r.errors.email).toBeDefined();
  });

  it.each(['12345', '5876543210', '98765432101', 'abcdefghij'])('rejects bad phone %s', (phone) => {
    const r = validateLead({ ...valid, phone });
    expect(r.ok).toBe(false);
    expect(r.errors.phone).toBeDefined();
  });

  it('accepts +91 and spaces and normalises to 10 digits', () => {
    expect(normalizePhone('+91 98765-43210')).toBe('9876543210');
    expect(validateLead({ ...valid, phone: '+91 98765 43210' }).data.phone).toBe('9876543210');
  });

  it('rejects a budget that is not in the list', () => {
    expect(validateLead({ ...valid, budget: 'a-million' }).errors.budget).toBeDefined();
  });

  it('rejects missing fields', () => {
    const r = validateLead({});
    expect(r.ok).toBe(false);
    expect(Object.keys(r.errors)).toHaveLength(6);
  });

  it('rejects objects in place of strings (NoSQL injection attempt)', () => {
    const r = validateLead({ ...valid, email: { $ne: '' } });
    expect(r.ok).toBe(false);
    expect(r.errors.email).toBeDefined();
  });
});
