import { useState } from 'react';
import { Link } from 'react-router';
import { useAuth } from '../auth/AuthContext';
import AuthLayout from '../components/AuthLayout';
import FieldError from '../components/FieldError';
import PasswordInput from '../components/PasswordInput';
import { validateRegister } from '../validation';

const FIELDS = ['name', 'email', 'password'];

export default function Register() {
  const { register } = useAuth();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState(null); // { field, message }
  const [busy, setBusy] = useState(false);

  const set = (name) => (e) => setForm((f) => ({ ...f, [name]: e.target.value }));

  async function handleSubmit(e) {
    e.preventDefault();
    const problem = validateRegister(form);
    if (problem) return setError(problem);

    setError(null);
    setBusy(true);
    try {
      await register(form.name, form.email, form.password); // then the router moves on
    } catch (err) {
      setError({ field: err.field, message: err.message });
      setBusy(false);
    }
  }

  const fieldError = (name) => (error?.field === name ? error.message : null);
  const formError = error && !FIELDS.includes(error.field) ? error.message : null;

  return (
    <AuthLayout>
      <h1>Create an account</h1>
      <form onSubmit={handleSubmit} noValidate>
        <label htmlFor="name">Name</label>
        <input
          id="name"
          className="input"
          autoComplete="name"
          value={form.name}
          onChange={set('name')}
          aria-invalid={!!fieldError('name')}
          aria-describedby="name-error"
        />
        <FieldError id="name-error" message={fieldError('name')} />

        <label htmlFor="email">Email</label>
        <input
          id="email"
          type="email"
          className="input"
          autoComplete="email"
          value={form.email}
          onChange={set('email')}
          aria-invalid={!!fieldError('email')}
          aria-describedby="email-error"
        />
        <FieldError id="email-error" message={fieldError('email')} />

        <label htmlFor="password">Password</label>
        <PasswordInput
          id="password"
          autoComplete="new-password"
          value={form.password}
          onChange={set('password')}
          aria-invalid={!!fieldError('password')}
          aria-describedby="password-hint password-error"
        />
        <p className="hint" id="password-hint">
          At least 8 characters.
        </p>
        <FieldError id="password-error" message={fieldError('password')} />

        <FieldError id="form-error" message={formError} />
        <button type="submit" className="btn btn-block" disabled={busy}>
          {busy ? 'Registering…' : 'Register'}
        </button>
      </form>
      <p className="auth-switch">
        Already have an account? <Link to="/login">Log in</Link>
      </p>
    </AuthLayout>
  );
}
