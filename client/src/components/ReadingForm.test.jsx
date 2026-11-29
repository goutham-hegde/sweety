import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ReadingForm from './ReadingForm';
import { api, ApiError } from '../api/client';

// The form talks to the API only through api(); replace it so each test decides the answer.
vi.mock('../api/client', async (importOriginal) => ({
  ...(await importOriginal()),
  api: vi.fn(),
}));

const TODAY = '2026-11-29';
const reading = (slot, value = 120) => ({ id: slot.length, date: TODAY, slot, value });

function renderForm({ date = TODAY, readings = [] } = {}) {
  const onSaved = vi.fn();
  const onDateError = vi.fn();
  const onDelete = vi.fn();
  render(
    <ReadingForm
      date={date}
      today={TODAY}
      readings={readings}
      onSaved={onSaved}
      onDateError={onDateError}
      onDelete={onDelete}
    />,
  );
  return { onSaved, onDateError, onDelete, user: userEvent.setup() };
}

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const slotButton = (name) => screen.getByRole('button', { name: new RegExp(`^${escapeRe(name)}`) });
const valueInput = () => screen.getByLabelText('Value (mg/dl)');
const save = () => screen.getByRole('button', { name: /save reading/i });

beforeEach(() => {
  api.mockReset();
});

describe('ReadingForm', () => {
  it('shows the four slots with the first free one selected', () => {
    renderForm({ readings: [reading('morning_fasting')] });
    expect(slotButton('Morning (fasting)')).toHaveAttribute('aria-pressed', 'false');
    expect(slotButton('Morning (fasting)')).toHaveTextContent('added');
    expect(slotButton('After breakfast')).toHaveAttribute('aria-pressed', 'true');
    expect(slotButton('After lunch')).toBeInTheDocument();
    expect(slotButton('After dinner')).toBeInTheDocument();
  });

  it('asks for a value when it is empty, without calling the API', async () => {
    const { user } = renderForm();
    await user.click(save());
    expect(screen.getByRole('alert')).toHaveTextContent('Please enter a glucose value.');
    expect(valueInput()).toHaveAttribute('aria-invalid', 'true');
    expect(api).not.toHaveBeenCalled();
  });

  it.each(['39', '601', '12.5', 'abc'])('rejects the value "%s"', async (value) => {
    const { user } = renderForm();
    await user.type(valueInput(), value);
    await user.click(save());
    expect(screen.getByRole('alert')).toHaveTextContent('Value must be between 40 and 600 mg/dl.');
    expect(api).not.toHaveBeenCalled();
  });

  it('saves a valid reading, then clears the value and moves to the next free slot', async () => {
    api.mockResolvedValue({ reading: reading('morning_fasting', 135) });
    const { user, onSaved } = renderForm();
    await user.click(slotButton('Morning (fasting)'));
    await user.type(valueInput(), ' 135 ');
    await user.click(save());

    expect(api).toHaveBeenCalledWith('/readings', {
      method: 'POST',
      body: { date: TODAY, slot: 'morning_fasting', value: 135 },
    });
    expect(onSaved).toHaveBeenCalledTimes(1);
    expect(valueInput()).toHaveValue('');
    expect(slotButton('After breakfast')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('shows "Saving…" and blocks a second submit while saving', async () => {
    let finish;
    api.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    const { user } = renderForm();
    await user.type(valueInput(), '120');
    await user.click(save());
    expect(screen.getByRole('button', { name: 'Saving…' })).toBeDisabled();
    finish({ reading: reading('morning_fasting') });
    expect(await screen.findByRole('button', { name: 'Save reading' })).toBeEnabled();
    expect(api).toHaveBeenCalledTimes(1);
  });

  it('opens a filled box into Edit and Delete, not the value field', async () => {
    const { user } = renderForm({ readings: [reading('after_lunch', 150)] });
    await user.click(slotButton('After lunch'));
    expect(slotButton('After lunch')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Edit' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Delete' })).toBeInTheDocument();
    expect(screen.queryByLabelText('Value (mg/dl)')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /save reading/i })).not.toBeInTheDocument();

    await user.click(slotButton('After lunch')); // clicking it again closes it
    expect(screen.queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument();
    expect(slotButton('Morning (fasting)')).toHaveAttribute('aria-pressed', 'true');
  });

  it('edits a filled box in place', async () => {
    api.mockResolvedValue({ reading: reading('after_lunch', 162) });
    const { user, onSaved } = renderForm({ readings: [reading('after_lunch', 150)] });
    await user.click(slotButton('After lunch'));
    await user.click(screen.getByRole('button', { name: 'Edit' }));
    expect(valueInput()).toHaveValue('150');
    await user.clear(valueInput());
    await user.type(valueInput(), '162');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(api).toHaveBeenCalledWith(`/readings/${'after_lunch'.length}`, {
      method: 'PUT',
      body: { date: TODAY, slot: 'after_lunch', value: 162 },
    });
    expect(onSaved).toHaveBeenCalledTimes(1);
  });

  it('checks the edited value before calling the API, and Cancel goes back', async () => {
    const { user } = renderForm({ readings: [reading('after_lunch', 150)] });
    await user.click(slotButton('After lunch'));
    await user.click(screen.getByRole('button', { name: 'Edit' }));
    await user.clear(valueInput());
    await user.type(valueInput(), '700');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Value must be between 40 and 600 mg/dl.');
    expect(api).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByLabelText('Value (mg/dl)')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Edit' })).toBeInTheDocument();
  });

  it('hands Delete to the page', async () => {
    const r = reading('after_lunch', 150);
    const { user, onDelete } = renderForm({ readings: [r] });
    await user.click(slotButton('After lunch'));
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    expect(onDelete).toHaveBeenCalledWith(r);
  });

  it('opens no box on a full day', () => {
    const full = ['morning_fasting', 'after_breakfast', 'after_lunch', 'after_dinner'].map((s) =>
      reading(s),
    );
    renderForm({ readings: full });
    expect(screen.queryByLabelText('Value (mg/dl)')).not.toBeInTheDocument();
    for (const name of ['Morning (fasting)', 'After breakfast', 'After lunch', 'After dinner']) {
      expect(slotButton(name)).toHaveAttribute('aria-pressed', 'false');
    }
  });

  it('reports a future date to the page, not inside the form', async () => {
    const { user, onDateError } = renderForm({ date: '2026-11-30' });
    await user.type(valueInput(), '120');
    await user.click(save());
    expect(onDateError).toHaveBeenLastCalledWith('Date cannot be in the future.');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(api).not.toHaveBeenCalled();
  });

  it("shows the server's slot clash under the slots", async () => {
    api.mockRejectedValue(
      new ApiError(409, 'You already have an After dinner reading for this date.', 'slot'),
    );
    const { user, onSaved } = renderForm();
    await user.click(slotButton('After dinner'));
    await user.type(valueInput(), '150');
    await user.click(save());
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('You already have an After dinner reading for this date.');
    expect(alert).toHaveAttribute('id', 'slot-error');
    expect(valueInput()).toHaveValue('150'); // kept, so it can be saved in another slot
    expect(onSaved).not.toHaveBeenCalled();
  });

  it("shows the server's 4-per-day clash for the whole form, not under the date", async () => {
    api.mockRejectedValue(new ApiError(409, 'You can add only 4 readings per day.', 'date'));
    const { user, onDateError } = renderForm();
    await user.type(valueInput(), '150');
    await user.click(save());
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('You can add only 4 readings per day.');
    expect(alert).toHaveAttribute('id', 'add-error');
    expect(onDateError).not.toHaveBeenCalledWith('You can add only 4 readings per day.');
  });
});
