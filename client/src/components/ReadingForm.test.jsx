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
  render(
    <ReadingForm
      date={date}
      today={TODAY}
      readings={readings}
      onSaved={onSaved}
      onDateError={onDateError}
    />,
  );
  return { onSaved, onDateError, user: userEvent.setup() };
}

const slotButton = (name) => screen.getByRole('button', { name: new RegExp(`^${name}`) });
const valueInput = () => screen.getByLabelText('Value (mg/dl)');
const save = () => screen.getByRole('button', { name: /save reading/i });

beforeEach(() => {
  api.mockReset();
});

describe('ReadingForm', () => {
  it('shows the four slots with the first free one selected', () => {
    renderForm({ readings: [reading('morning_fasting')] });
    expect(slotButton('Before breakfast')).toHaveAttribute('aria-pressed', 'false');
    expect(slotButton('Before breakfast')).toHaveTextContent('added');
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
    await user.click(slotButton('Before breakfast'));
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

  it('stops a second reading in a taken slot before calling the API', async () => {
    const { user } = renderForm({ readings: [reading('after_lunch')] });
    await user.click(slotButton('After lunch'));
    await user.type(valueInput(), '150');
    await user.click(save());
    expect(screen.getByRole('alert')).toHaveTextContent(
      'You already have an After lunch reading for this date.',
    );
    expect(api).not.toHaveBeenCalled();
  });

  it('stops a fifth reading on a full day', async () => {
    const full = ['morning_fasting', 'after_breakfast', 'after_lunch', 'after_dinner'].map((s) =>
      reading(s),
    );
    const { user } = renderForm({ readings: full });
    await user.type(valueInput(), '150');
    await user.click(save());
    expect(screen.getByRole('alert')).toHaveTextContent('You can add only 4 readings per day.');
    expect(api).not.toHaveBeenCalled();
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
