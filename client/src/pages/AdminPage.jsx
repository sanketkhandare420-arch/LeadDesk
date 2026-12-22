import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import LoginForm from '../components/LoginForm.jsx';
import Dashboard from '../components/Dashboard.jsx';

export default function AdminPage() {
  const [auth, setAuth] = useState('checking'); // checking | in | out

  useEffect(() => {
    api.me().then((r) => setAuth(r.ok ? 'in' : 'out')).catch(() => setAuth('out'));
  }, []);

  const backLink = (
    <div className="mx-auto max-w-6xl px-4 pt-4">
      <Link className="btn-ghost" to="/">← Back to enquiry</Link>
    </div>
  );

  if (auth === 'checking') {
    return (
      <>
        {backLink}
        <p className="p-8 text-slate-600">Loading…</p>
      </>
    );
  }
  if (auth === 'out') {
    return (
      <>
        {backLink}
        <LoginForm onSuccess={() => setAuth('in')} />
      </>
    );
  }
  return (
    <>
      {backLink}
      <Dashboard onLogout={async () => { await api.logout(); setAuth('out'); }} />
    </>
  );
}
