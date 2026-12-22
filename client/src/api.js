// Small fetch wrapper. Cookies are sent automatically (same origin).
async function request(path, options = {}) {
  const res = await fetch(path, {
    credentials: 'same-origin',
    headers: options.body ? { 'Content-Type': 'application/json' } : undefined,
    ...options,
  });
  let data = null;
  try { data = await res.json(); } catch { /* empty body */ }
  return { status: res.status, ok: res.ok, data };
}

const json = (method, body) => ({ method, body: JSON.stringify(body) });

export const api = {
  submitLead: (values) => request('/api/leads', json('POST', values)),
  login: (password) => request('/api/admin/login', json('POST', { password })),
  logout: () => request('/api/admin/logout', { method: 'POST' }),
  me: () => request('/api/admin/me'),
  listLeads: (params) => request(`/api/admin/leads?${new URLSearchParams(params)}`),
  setStatus: (id, status) => request(`/api/admin/leads/${id}/status`, json('PATCH', { status })),
  exportUrl: (params) => `/api/admin/leads/export.csv?${new URLSearchParams(params)}`,
};
