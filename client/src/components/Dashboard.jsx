import { Fragment, useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { BUDGETS, STATUSES, budgetLabel } from '../constants.js';

const STATUS_STYLE = {
  new: 'bg-sky-100 text-sky-900',
  contacted: 'bg-amber-100 text-amber-900',
  qualified: 'bg-emerald-100 text-emerald-900',
  lost: 'bg-slate-200 text-slate-700',
};

const fmt = (d) => new Date(d).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });

export default function Dashboard({ onLogout }) {
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [budget, setBudget] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ leads: [], total: 0, pages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [openId, setOpenId] = useState(null);

  // wait 300ms after typing before searching
  useEffect(() => {
    const t = setTimeout(() => { setDebounced(search); setPage(1); }, 300);
    return () => clearTimeout(t);
  }, [search]);

  // filters shared by the list and the CSV export
  const filters = { search: debounced, budget, status };
  const clean = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v));

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const r = await api.listLeads(clean({ search: debounced, budget, status, page }));
      if (r.status === 401) return onLogout();
      if (!r.ok) throw new Error();
      setData(r.data);
    } catch {
      setError('Could not load leads.');
    } finally {
      setLoading(false);
    }
  }, [debounced, budget, status, page]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { load(); }, [load]);

  async function changeStatus(lead, next) {
    const r = await api.setStatus(lead._id, next);
    if (r.status === 401) return onLogout();
    if (!r.ok) return setError(r.data?.error || 'Could not update status.');
    setData((d) => ({ ...d, leads: d.leads.map((l) => (l._id === lead._id ? r.data.lead : l)) }));
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-8">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Leads</h1>
          <p className="text-sm text-slate-600">{data.total} {data.total === 1 ? 'lead' : 'leads'} match, newest first</p>
        </div>
        <div className="flex gap-2">
          <a className="btn" href={api.exportUrl(clean(filters))}>Export CSV</a>
          <button className="btn-ghost" onClick={onLogout}>Sign out</button>
        </div>
      </header>

      <section className="mt-5 grid gap-3 sm:grid-cols-[1fr_200px_160px]">
        <input className="input" placeholder="Search name, email or phone" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search leads" />
        <select className="input" value={budget} onChange={(e) => { setBudget(e.target.value); setPage(1); }} aria-label="Filter by budget">
          <option value="">All budgets</option>
          {BUDGETS.map((b) => <option key={b.value} value={b.value}>{b.label}</option>)}
        </select>
        <select className="input" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} aria-label="Filter by status">
          <option value="">All statuses</option>
          {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </section>

      {error && <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">{error}</p>}

      <div className="mt-4 overflow-x-auto rounded-lg border border-line bg-white">
        <table className="w-full min-w-[820px] text-left text-sm">
          <thead className="border-b border-line bg-paper text-slate-600">
            <tr>
              <th className="px-4 py-3 font-medium">Lead</th>
              <th className="px-4 py-3 font-medium">Company</th>
              <th className="px-4 py-3 font-medium">Budget</th>
              <th className="px-4 py-3 font-medium">Received</th>
              <th className="px-4 py-3 font-medium">Status</th>
            </tr>
          </thead>
          <tbody>
            {data.leads.map((lead) => (
              <Fragment key={lead._id}>
                <tr className="border-b border-line align-top last:border-0">
                  <td className="px-4 py-3">
                    <div className="font-medium">{lead.name}</div>
                    <div className="text-slate-600">{lead.email}</div>
                    <div className="text-slate-600">{lead.phone}</div>
                  </td>
                  <td className="px-4 py-3">{lead.company}</td>
                  <td className="px-4 py-3">{budgetLabel(lead.budget)}</td>
                  <td className="px-4 py-3">
                    {fmt(lead.createdAt)}
                    {lead.submissionCount > 1 && <div className="text-xs text-slate-500">Submitted {lead.submissionCount} times</div>}
                  </td>
                  <td className="px-4 py-3">
                    <select
                      className={`rounded-md px-2 py-1 text-sm font-medium ${STATUS_STYLE[lead.status]}`}
                      value={lead.status}
                      onChange={(e) => changeStatus(lead, e.target.value)}
                      aria-label={`Status for ${lead.name}`}
                    >
                      {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                    {lead.webhook?.state === 'failed' && <div className="mt-1 text-xs font-medium text-red-700">Webhook failed</div>}
                    <button className="mt-1 block text-xs text-brand underline" onClick={() => setOpenId(openId === lead._id ? null : lead._id)}>
                      {openId === lead._id ? 'Hide details' : 'Details & history'}
                    </button>
                  </td>
                </tr>
                {openId === lead._id && (
                  <tr className="border-b border-line bg-paper/60">
                    <td colSpan={5} className="px-4 py-3">
                      <p className="mb-2 whitespace-pre-wrap">{lead.message}</p>
                      <p className="mb-1 text-xs font-semibold text-slate-600">Status history</p>
                      <ul className="space-y-0.5 text-xs text-slate-700">
                        {lead.statusHistory.map((h, i) => <li key={i}>{h.status} — {fmt(h.changedAt)}</li>)}
                      </ul>
                    </td>
                  </tr>
                )}
              </Fragment>
            ))}
            {!loading && data.leads.length === 0 && (
              <tr><td colSpan={5} className="px-4 py-10 text-center text-slate-600">No leads match these filters.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      <footer className="mt-4 flex items-center justify-between text-sm">
        <span className="text-slate-600">{loading ? 'Loading…' : `Page ${page} of ${data.pages}`}</span>
        <div className="flex gap-2">
          <button className="btn-ghost" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</button>
          <button className="btn-ghost" disabled={page >= data.pages} onClick={() => setPage((p) => p + 1)}>Next</button>
        </div>
      </footer>
    </main>
  );
}
