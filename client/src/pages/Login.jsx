import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useAuth } from '../auth/AuthContext';
import AuthLayout from '../components/AuthLayout';
import FieldError from '../components/FieldError';
import PasswordInput from '../components/PasswordInput';
import { validateLogin } from '../validation';

// The seeded demo logins (server/scripts/seed.js), offered on the login page in the local development
// version only. Production builds (Docker) leave this out entirely; the README lists them instead.
const DEMO = {
  patient: { email: 'sweety@example.com', password: 'sweety*123' },
  doctor: { email: 'dr.sweety@example.com', password: 'sweety*123' },
};

function DemoAccount({ role, onUse }) {
  const demo = DEMO[role];
  return (
    <section className="demo-box" aria-labelledby="demo-title">
      <h2 id="demo-title">Demo account</h2>
      <p className="demo-login">
        {demo.email} · {demo.password}
      </p>
      <p className="demo-note">Created by npm run seed.</p>
      <button type="button" className="btn btn-ghost btn-sm" onClick={() => onUse(demo)}>
        Use demo account
      </button>
    </section>
  );
}

const ROLES = [
  { key: 'patient', label: 'Patient', title: 'Patient log in' },
  { key: 'doctor', label: 'Doctor', title: 'Doctor log in' },
];

// One login page with a Patient / Doctor switch (kept in the URL as ?role=doctor).
// Logging in on the wrong side is refused by the server (403, field "role"); the message then
// offers a link that flips the switch, keeping what was typed.
export default function Login() {
  const { login, expired } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const role = searchParams.get('role') === 'doctor' ? 'doctor' : 'patient';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null); // { field, message } or { field: 'role', accountRole }
  const [busy, setBusy] = useState(false);

  function switchTo(next) {
    setError(null);
    setSearchParams(next === 'doctor' ? { role: 'doctor' } : {}, { replace: true });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const problem = validateLogin({ email, password });
    if (problem) return setError(problem);

    setError(null);
    setBusy(true);
    try {
      await login(email, password, role); // on success the router moves on to the home page
    } catch (err) {
      if (err.field === 'role') {
        setError({ field: 'role', accountRole: role === 'patient' ? 'doctor' : 'patient' });
      } else {
        setError({ field: err.field, message: err.message });
      }
      setBusy(false);
    }
  }

  const fieldError = (name) => (error?.field === name ? error.message : null);
  const formError =
    error && !['email', 'password', 'role'].includes(error.field) ? error.message : null;
  const current = ROLES.find((r) => r.key === role);

  function fillDemo(demo) {
    setError(null);
    setEmail(demo.email);
    setPassword(demo.password);
  }

  return (
    <AuthLayout>
      <h1>{current.title}</h1>
      <div className="role-switch" role="group" aria-label="Log in as">
        {ROLES.map((r) => (
          <button
            key={r.key}
            type="button"
            className={r.key === role ? 'on' : ''}
            aria-pressed={r.key === role}
            onClick={() => switchTo(r.key)}
          >
            {r.label}
          </button>
        ))}
      </div>
      {expired && (
        <p className="notice" role="status">
          Your session has expired. Please log in again.
        </p>
      )}
      <form onSubmit={handleSubmit} noValidate>
        <label htmlFor="email">Email</label>
        <input
          id="email"
          type="email"
          className="input"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          aria-invalid={!!fieldError('email')}
          aria-describedby="email-error"
        />
        <FieldError id="email-error" message={fieldError('email')} />

        <label htmlFor="password">Password</label>
        <PasswordInput
          id="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          aria-invalid={!!fieldError('password')}
          aria-describedby="password-error"
        />
        <FieldError id="password-error" message={fieldError('password')} />

        {error?.field === 'role' && (
          <p className="field-error" id="role-error" role="alert">
            This is a {error.accountRole} account.{' '}
            <button type="button" className="link-btn" onClick={() => switchTo(error.accountRole)}>
              Use the {error.accountRole} log in.
            </button>
          </p>
        )}
        <FieldError id="form-error" message={formError} />
        <button type="submit" className="btn btn-block" disabled={busy}>
          {busy ? 'Logging in…' : 'Log in'}
        </button>
      </form>
      {import.meta.env.DEV && <DemoAccount role={role} onUse={fillDemo} />}
      {role === 'patient' && (
        <p className="auth-switch">
          No account? <Link to="/register">Register</Link>
        </p>
      )}
    </AuthLayout>
  );
}
