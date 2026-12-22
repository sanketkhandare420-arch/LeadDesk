import { useState } from 'react';
import { Link } from 'react-router-dom';
import Field from '../components/Field.jsx';
import { BUDGETS } from '../constants.js';
import { validateForm } from '../validation.js';
import { api } from '../api.js';

const EMPTY = { name: '', email: '', phone: '', company: '', budget: '', message: '', website: '' };

export default function EnquiryPage() {
  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [formError, setFormError] = useState('');

  const set = (e) => setValues((v) => ({ ...v, [e.target.name]: e.target.value }));

  async function onSubmit(e) {
    e.preventDefault();
    setFormError('');
    const found = validateForm(values);
    setErrors(found);
    if (Object.keys(found).length) return;

    setSubmitting(true);
    try {
      const { status, data } = await api.submitLead(values);
      if (status === 201) setDone(true);
      else if (status === 400 && data?.errors) setErrors(data.errors);   // server-side validation
      else if (status === 429) setFormError(data?.error || 'Too many submissions. Please try again later.');
      else setFormError('Something went wrong. Please try again.');
    } catch {
      setFormError('Could not reach the server. Check your connection and try again.');
    } finally {
      setSubmitting(false);
    }
  }

  if (done) {
    return (
      <div className="min-h-screen">
        <header className="border-b border-line bg-white/90">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4">
            <Link to="/" className="text-lg font-bold tracking-tight text-ink">LeadDesk</Link>
            <Link className="btn-ghost" to="/admin">Admin</Link>
          </div>
        </header>
        <main className="mx-auto max-w-2xl px-5 py-16 sm:py-24">
          <section className="rounded-2xl border border-line bg-white p-8 text-center shadow-sm sm:p-12">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-brand/10 text-2xl text-brand" aria-hidden="true">✓</div>
            <p className="mt-6 text-sm font-semibold uppercase tracking-wider text-brand">Enquiry received</p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight">Thanks, we have your enquiry.</h1>
            <p className="mx-auto mt-4 max-w-md text-slate-600">Someone from our team will review your project details and contact you within one working day.</p>
            <button className="btn-ghost mt-8" onClick={() => { setValues(EMPTY); setDone(false); }}>
              Send another enquiry
            </button>
          </section>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      <header className="border-b border-line bg-white/90">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4">
          <Link to="/" className="text-lg font-bold tracking-tight text-ink">LeadDesk</Link>
          <Link className="btn-ghost" to="/admin">Admin</Link>
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl gap-10 px-5 py-10 lg:grid-cols-[0.8fr_1.2fr] lg:items-start lg:gap-16 lg:py-16">
        <section className="lg:sticky lg:top-10">
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-brand">Start a conversation</p>
          <h1 className="mt-4 text-4xl font-bold leading-tight tracking-tight sm:text-5xl">Tell us what you need built.</h1>
          <p className="mt-5 max-w-lg text-lg leading-8 text-slate-600">Share a little about your goals, timeline, and budget. We’ll help you understand the next steps.</p>
          <div className="mt-8 border-t border-line pt-6">
            <p className="font-semibold">What happens next?</p>
            <p className="mt-2 text-sm leading-6 text-slate-600">Our team reviews your details and typically responds within one working day.</p>
          </div>
        </section>

        <form onSubmit={onSubmit} noValidate className="space-y-5 rounded-2xl border border-line bg-white p-5 shadow-sm sm:p-8">
          <div>
            <h2 className="text-xl font-bold">Project enquiry</h2>
            <p className="mt-1 text-sm text-slate-500">Fields marked with * are required.</p>
          </div>

          <Field label="Full name *" htmlFor="name" error={errors.name}>
            <input id="name" name="name" className="input" value={values.name} onChange={set} autoComplete="name" placeholder="Your full name" />
          </Field>

          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Email *" htmlFor="email" error={errors.email}>
              <input id="email" name="email" type="email" className="input" value={values.email} onChange={set} autoComplete="email" placeholder="you@company.com" />
            </Field>
            <Field label="Phone (10 digits) *" htmlFor="phone" error={errors.phone}>
              <input id="phone" name="phone" type="tel" inputMode="numeric" className="input" value={values.phone} onChange={set} autoComplete="tel" placeholder="9876543210" />
            </Field>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Company" htmlFor="company" error={errors.company}>
              <input id="company" name="company" className="input" value={values.company} onChange={set} autoComplete="organization" placeholder="Company name" />
            </Field>
            <Field label="Budget *" htmlFor="budget" error={errors.budget}>
              <select id="budget" name="budget" className="input" value={values.budget} onChange={set}>
                <option value="">Select a range</option>
                {BUDGETS.map((b) => <option key={b.value} value={b.value}>{b.label}</option>)}
              </select>
            </Field>
          </div>

          <Field label="Message *" htmlFor="message" error={errors.message}>
            <textarea id="message" name="message" rows={5} className="input resize-y" value={values.message} onChange={set} placeholder="Briefly describe the project, goals, and ideal timeline…" />
          </Field>

          {/* Honeypot: hidden from people, bots fill it in. Do not remove. */}
          <div aria-hidden="true" style={{ position: 'absolute', left: '-9999px', height: 0, overflow: 'hidden' }}>
            <label htmlFor="website">Website</label>
            <input id="website" name="website" tabIndex={-1} autoComplete="off" value={values.website} onChange={set} />
          </div>

          {formError && <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">{formError}</p>}

          <button type="submit" className="btn w-full py-3" disabled={submitting}>
            {submitting ? 'Sending…' : 'Send enquiry'}
          </button>
          <p className="text-center text-xs text-slate-500">By submitting, you agree to be contacted about this enquiry.</p>
        </form>
      </main>
    </div>
  );
}
