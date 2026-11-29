// The doctor screens and the patient's "My doctor" page, rendered through the whole app
// (real routes and guards) with the API replaced by fixtures.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../App';
import { api, ApiError } from '../api/client';
import { today, formatLong } from '../utils/dates';

vi.mock('../api/client', async (importOriginal) => ({
  ...(await importOriginal()),
  api: vi.fn(),
}));

const TODAY = today();
const DOCTOR = { id: 2, name: 'Dr. Sweety', email: 'dr.sweety@example.com', role: 'doctor' };
const PATIENT = { id: 7, name: 'Sweety', email: 'sweety@example.com', role: 'patient' };

const empty = { count: 0, min: null, max: null, avg: null };
const report = (readings = []) => ({
  date: TODAY,
  daily: { from: TODAY, to: TODAY, ...empty },
  monthToDate: { from: `${TODAY.slice(0, 8)}01`, to: TODAY, ...empty },
  previousMonth: { from: '2026-10-01', to: '2026-10-31', ...empty },
  readings,
});
const chart = (month) => ({
  month,
  days: Array.from({ length: 28 }, (_, i) => ({
    date: `${month}-${String(i + 1).padStart(2, '0')}`,
    ...empty,
  })),
});

// Answers api(path, options) from a table of handlers; anything unexpected fails the test.
function serve(user, handlers) {
  api.mockImplementation(async (path, { method = 'GET', body } = {}) => {
    if (path === '/auth/me') return { user };
    for (const [pattern, handler] of handlers) {
      const [m, p] = pattern.split(' ');
      if (m === method && (p.endsWith('*') ? path.startsWith(p.slice(0, -1)) : path === p)) {
        return handler(path, body);
      }
    }
    throw new Error(`unexpected request: ${method} ${path}`);
  });
}

function openApp(path) {
  window.history.pushState({}, '', path);
  render(<App />);
  return userEvent.setup();
}

const doctorHandlers = (patients = [{ id: 7, name: 'Sweety', email: 'sweety@example.com' }]) => [
  ['GET /doctor/patients', () => ({ patients })],
  ['GET /doctor/patients/7/reports*', () => report()],
  ['GET /doctor/patients/7/chart*', (path) => chart(path.split('month=')[1])],
  [
    'GET /doctor/patients/7/readings*',
    () => ({ readings: [{ id: 1, date: TODAY, slot: 'after_lunch', value: 210 }] }),
  ],
];

beforeEach(() => {
  api.mockReset();
});

describe('doctor', () => {
  it('starts on the Patients list, with only Patients in the sidebar', async () => {
    serve(DOCTOR, doctorHandlers());
    openApp('/');
    expect(await screen.findByRole('heading', { name: 'Patients' })).toBeInTheDocument();
    expect(window.location.pathname).toBe('/patients');
    const nav = screen.getByRole('navigation', { name: 'Main' });
    expect(within(nav).getByRole('link', { name: 'Patients' })).toBeInTheDocument();
    expect(within(nav).queryByRole('link', { name: 'Readings' })).not.toBeInTheDocument();
    expect(await screen.findByText('sweety@example.com')).toBeInTheDocument();
  });

  it("is sent to Patients from a patient's page", async () => {
    serve(DOCTOR, doctorHandlers());
    openApp('/readings');
    expect(await screen.findByRole('heading', { name: 'Patients' })).toBeInTheDocument();
    expect(window.location.pathname).toBe('/patients');
  });

  it('sees an explanation when no patient has chosen them', async () => {
    serve(DOCTOR, doctorHandlers([]));
    openApp('/patients');
    expect(await screen.findByText('No patients yet.')).toBeInTheDocument();
    expect(
      screen.getByText('Patients appear here when they choose you as their doctor.'),
    ).toBeInTheDocument();
  });

  it("opens a patient's report, view only", async () => {
    serve(DOCTOR, doctorHandlers());
    const user = openApp('/patients');
    await user.click(await screen.findByRole('link', { name: 'View →' }));

    expect(window.location.pathname).toBe('/patients/7');
    const heading = await screen.findByRole('heading', { level: 1 });
    expect(heading).toHaveTextContent(`Sweety · ${formatLong(TODAY)}`);
    expect(heading).toHaveTextContent('View only');
    expect(screen.getByRole('link', { name: '← All patients' })).toHaveAttribute(
      'href',
      '/patients',
    );
    expect(await screen.findByRole('heading', { name: 'Month so far' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Reports' })).toHaveClass('active');
    // The day has no readings, and doctors get no "Add one…" hint.
    expect(screen.getByText('No readings for this date yet.')).toBeInTheDocument();
    expect(screen.queryByText('Add one on the Readings page.')).not.toBeInTheDocument();
    expect(api).toHaveBeenCalledWith(`/doctor/patients/7/reports?date=${TODAY}`);
    // Nothing to change: no add, edit or delete anywhere.
    expect(screen.queryByRole('button', { name: /save|edit|delete/i })).not.toBeInTheDocument();
  });

  it('shows the Readings tab with every slot, empty ones as "No reading"', async () => {
    serve(DOCTOR, doctorHandlers());
    const user = openApp(`/patients/7?date=${TODAY}`);
    await user.click(await screen.findByRole('link', { name: 'Readings' }));

    expect(window.location.pathname).toBe('/patients/7/readings');
    expect(window.location.search).toBe(`?date=${TODAY}`);
    const items = await screen.findAllByRole('listitem');
    const slots = items.filter((li) => li.classList.contains('reading'));
    expect(slots.map((li) => li.textContent)).toEqual([
      'Before breakfastNo reading',
      'After breakfastNo reading',
      expect.stringMatching(/^After lunch210/),
      'After dinnerNo reading',
    ]);
    expect(screen.getByRole('link', { name: 'Readings' })).toHaveClass('active');
  });

  it("says the patient isn't found when they aren't this doctor's", async () => {
    serve(DOCTOR, doctorHandlers());
    openApp('/patients/99');
    expect(await screen.findByRole('alert')).toHaveTextContent('Patient not found.');
    expect(screen.getByRole('link', { name: '← All patients' })).toBeInTheDocument();
  });
});

describe('patient: My doctor', () => {
  const DOCTORS = [
    { id: 2, name: 'Dr. Sweety' },
    { id: 3, name: 'Dr. Rao' },
  ];

  function servePatient(current) {
    let mine = current;
    serve(PATIENT, [
      ['GET /doctors', () => ({ doctors: DOCTORS })],
      ['GET /my-doctor', () => ({ doctor: mine })],
      [
        'PUT /my-doctor',
        (_, body) => {
          mine = DOCTORS.find((d) => d.id === body.doctorId);
          return { doctor: mine };
        },
      ],
      [
        'DELETE /my-doctor',
        () => {
          mine = null;
          return null;
        },
      ],
    ]);
  }

  it('is sent to Readings from a doctor page', async () => {
    serve(PATIENT, [['GET /readings*', () => ({ readings: [] })]]);
    openApp('/patients');
    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent('Readings');
    expect(window.location.pathname).toBe('/readings');
  });

  it('chooses a doctor, with a toast', async () => {
    servePatient(null);
    const user = openApp('/my-doctor');
    expect(await screen.findByText("You haven't chosen a doctor yet.")).toBeInTheDocument();
    expect(
      screen.getByText("Your doctor can see your readings and reports. They can't change them."),
    ).toBeInTheDocument();

    const rao = screen.getByText('Dr. Rao').closest('li');
    await user.click(within(rao).getByRole('button', { name: 'Choose' }));

    expect(api).toHaveBeenCalledWith('/my-doctor', { method: 'PUT', body: { doctorId: 3 } });
    expect(await screen.findByRole('status')).toHaveTextContent('Dr. Rao is now your doctor.');
    expect(await within(rao).findByText('Your doctor')).toBeInTheDocument();
    expect(within(rao).getByRole('button', { name: 'Remove' })).toBeInTheDocument();
    expect(screen.queryByText("You haven't chosen a doctor yet.")).not.toBeInTheDocument();
  });

  it('removes the doctor straight away, with a toast', async () => {
    servePatient(DOCTORS[0]);
    const user = openApp('/my-doctor');
    const sweety = (await screen.findByText('Dr. Sweety')).closest('li');
    expect(within(sweety).getByText('Your doctor')).toBeInTheDocument();

    await user.click(within(sweety).getByRole('button', { name: 'Remove' }));

    expect(api).toHaveBeenCalledWith('/my-doctor', { method: 'DELETE' });
    expect(await screen.findByRole('status')).toHaveTextContent('You no longer have a doctor.');
    expect(await screen.findByText("You haven't chosen a doctor yet.")).toBeInTheDocument();
    expect(within(sweety).getByRole('button', { name: 'Choose' })).toBeInTheDocument();
  });

  it("shows the server's message when choosing fails", async () => {
    servePatient(null);
    const user = openApp('/my-doctor');
    const rao = (await screen.findByText('Dr. Rao')).closest('li');
    api.mockImplementationOnce(async () => {
      throw new ApiError(404, 'Doctor not found.');
    });
    await user.click(within(rao).getByRole('button', { name: 'Choose' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Doctor not found.');
  });
});
