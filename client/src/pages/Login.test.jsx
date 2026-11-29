// The login page's Patient / Doctor switch, rendered through the whole app with the API mocked.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../App';
import { api, ApiError } from '../api/client';

vi.mock('../api/client', async (importOriginal) => ({
  ...(await importOriginal()),
  api: vi.fn(),
}));

const DOCTOR = { id: 2, name: 'Dr. Sweety', email: 'dr.sweety@example.com', role: 'doctor' };

// Logged out; `onLogin(body)` answers POST /auth/login; doctor pages answer with empty data.
function serve(onLogin) {
  api.mockImplementation(async (path, { method = 'GET', body } = {}) => {
    if (path === '/auth/me') throw new ApiError(401, 'Please log in.');
    if (path === '/auth/login' && method === 'POST') return onLogin(body);
    if (path === '/auth/logout') return null;
    if (path === '/doctor/patients') return { patients: [] };
    throw new Error(`unexpected request: ${method} ${path}`);
  });
}

function openApp(path) {
  window.history.pushState({}, '', path);
  render(<App />);
  return userEvent.setup();
}

async function fillIn(user, email = 'dr.sweety@example.com', password = 'sweety*123') {
  await user.type(await screen.findByLabelText('Email'), email);
  await user.type(screen.getByLabelText('Password'), password);
}

const roleButton = (name) => screen.getByRole('button', { name });

beforeEach(() => {
  api.mockReset();
});

describe('login: Patient / Doctor switch', () => {
  it('starts on the patient side, with Register', async () => {
    serve(() => ({ user: DOCTOR }));
    openApp('/login');
    expect(await screen.findByRole('heading', { name: 'Patient log in' })).toBeInTheDocument();
    expect(roleButton('Patient')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('link', { name: 'Register' })).toBeInTheDocument();
  });

  it('switches to the doctor side: new heading, no Register, kept in the URL', async () => {
    serve(() => ({ user: DOCTOR }));
    const user = openApp('/login');
    await user.click(await screen.findByRole('button', { name: 'Doctor' }));
    expect(screen.getByRole('heading', { name: 'Doctor log in' })).toBeInTheDocument();
    expect(roleButton('Doctor')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByRole('link', { name: 'Register' })).not.toBeInTheDocument();
    expect(window.location.search).toBe('?role=doctor');
  });

  it('sends the chosen side and lands a doctor on Patients', async () => {
    serve(() => ({ user: DOCTOR }));
    const user = openApp('/login?role=doctor');
    await fillIn(user);
    await user.click(screen.getByRole('button', { name: 'Log in' }));
    expect(api).toHaveBeenCalledWith('/auth/login', {
      method: 'POST',
      body: { email: 'dr.sweety@example.com', password: 'sweety*123', role: 'doctor' },
    });
    expect(await screen.findByRole('heading', { name: 'Patients' })).toBeInTheDocument();
  });

  it('explains a login on the wrong side, and the link flips the switch', async () => {
    serve((body) => {
      if (body.role === 'patient') {
        throw new ApiError(403, 'This is a doctor account. Use the doctor log in.', 'role');
      }
      return { user: DOCTOR };
    });
    const user = openApp('/login');
    await fillIn(user);
    await user.click(screen.getByRole('button', { name: 'Log in' }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('This is a doctor account. Use the doctor log in.');

    await user.click(screen.getByRole('button', { name: 'Use the doctor log in.' }));
    expect(screen.getByRole('heading', { name: 'Doctor log in' })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    // What was typed is kept, so one more click logs in.
    expect(screen.getByLabelText('Email')).toHaveValue('dr.sweety@example.com');
    await user.click(screen.getByRole('button', { name: 'Log in' }));
    expect(await screen.findByRole('heading', { name: 'Patients' })).toBeInTheDocument();
  });

  it('shows a wrong password as before', async () => {
    serve(() => {
      throw new ApiError(401, 'Incorrect email or password.');
    });
    const user = openApp('/login?role=doctor');
    await fillIn(user, 'dr.sweety@example.com', 'wrong-pass');
    await user.click(screen.getByRole('button', { name: 'Log in' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Incorrect email or password.');
  });

  it('returns a doctor to the doctor side after logging out', async () => {
    serve(() => ({ user: DOCTOR }));
    const user = openApp('/login?role=doctor');
    await fillIn(user);
    await user.click(screen.getByRole('button', { name: 'Log in' }));
    await user.click(await screen.findByRole('button', { name: 'Log out' }));
    expect(await screen.findByRole('heading', { name: 'Doctor log in' })).toBeInTheDocument();
    expect(window.location.search).toBe('?role=doctor');
  });

  it('fills in the demo account for the chosen side (development version)', async () => {
    serve(() => ({ user: DOCTOR }));
    const user = openApp('/login');
    await user.click(await screen.findByRole('button', { name: 'Use demo account' }));
    expect(screen.getByLabelText('Email')).toHaveValue('sweety@example.com');
    expect(screen.getByLabelText('Password')).toHaveValue('sweety*123');

    await user.click(roleButton('Doctor'));
    expect(screen.getByText('dr.sweety@example.com · sweety*123')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Use demo account' }));
    expect(screen.getByLabelText('Email')).toHaveValue('dr.sweety@example.com');
    await user.click(screen.getByRole('button', { name: 'Log in' }));
    expect(api).toHaveBeenCalledWith('/auth/login', {
      method: 'POST',
      body: { email: 'dr.sweety@example.com', password: 'sweety*123', role: 'doctor' },
    });
  });
});
