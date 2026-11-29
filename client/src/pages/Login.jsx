import { useState } from 'react';
import { Link } from 'react-router';
import { useAuth } from '../auth/AuthContext';
import AuthLayout from '../components/AuthLayout';
import FieldError from '../components/FieldError';
import PasswordInput from '../components/PasswordInput';
import { validateLogin } from '../validation';

export default function Login() {
  const { login, expired } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null); // { field, message }
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    const problem = validateLogin({ email, password });
    if (problem) return setError(problem);

    setError(null);
    setBusy(true);
    try {
      await login(email, password); // on success the router moves on to /readings
    } catch (err) {
      setError({ field: err.field, message: err.message });
      setBusy(false);
    }
  }

  const fieldError = (name) => (error?.field === name ? error.message : null);
  const formError = error && !['email', 'password'].includes(error.field) ? error.message : null;

  return (
    <AuthLayout>
      <h1>Log in</h1>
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

        <FieldError id="form-error" message={formError} />
        <button type="submit" className="btn btn-block" disabled={busy}>
          {busy ? 'Logging in…' : 'Log in'}
        </button>
      </form>
      <p className="auth-switch">
        No account? <Link to="/register">Register</Link>
      </p>
    </AuthLayout>
  );
}
