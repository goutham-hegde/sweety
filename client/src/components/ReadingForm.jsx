import { useState } from 'react';
import { api } from '../api/client';
import { SLOT_KEYS } from '../constants';
import { validateReading, checkDayRules } from '../validation';
import SlotPicker from './SlotPicker';
import FieldError from './FieldError';

// The first slot not used yet. On a full day, still pick one, so saving shows the 4-per-day message.
const firstFree = (taken) => SLOT_KEYS.find((s) => !taken.includes(s)) ?? SLOT_KEYS[0];

// Server errors → where to show them. The 4-per-day 409 carries field "date",
// but it belongs to the form as a whole, not under the date picker.
export function toFormError(err) {
  const field = err.status === 409 && err.field === 'date' ? null : err.field;
  return { field, message: err.message };
}

// "Add reading" for the page's date. Remount it (key={date}) when the date changes.
// Date problems are reported to the page through onDateError, since the date picker lives there.
export default function ReadingForm({ date, today, readings, onSaved, onDateError }) {
  const taken = readings.map((r) => r.slot);
  const [slot, setSlot] = useState(() => firstFree(taken));
  const [value, setValue] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  function show(problem) {
    if (problem.field === 'date') onDateError(problem.message);
    else setError(problem);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    onDateError(null);

    const problem = validateReading({ date, slot, value }, today) ?? checkDayRules(readings, slot);
    if (problem) return show(problem);

    setBusy(true);
    try {
      await api('/readings', { method: 'POST', body: { date, slot, value: Number(value.trim()) } });
      setValue('');
      setSlot(firstFree([...taken, slot]));
      onSaved();
    } catch (err) {
      show(toFormError(err));
    } finally {
      setBusy(false);
    }
  }

  const fieldError = (name) => (error?.field === name ? error.message : null);
  const formError = error && !['slot', 'value'].includes(error.field) ? error.message : null;

  return (
    <form className="card" onSubmit={handleSubmit} noValidate>
      <h2>Add reading</h2>

      <span className="label" id="slot-label">
        Slot
      </span>
      <SlotPicker value={slot} onChange={setSlot} taken={taken} errorId="slot-error" />
      <FieldError id="slot-error" message={fieldError('slot')} />

      <label htmlFor="value">Value (mg/dl)</label>
      <input
        id="value"
        className="input"
        inputMode="numeric"
        placeholder="e.g. 120"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        aria-invalid={!!fieldError('value')}
        aria-describedby="value-error"
      />
      <FieldError id="value-error" message={fieldError('value')} />

      <FieldError id="add-error" message={formError} />
      <button type="submit" className="btn" disabled={busy}>
        {busy ? 'Saving…' : 'Save reading'}
      </button>
    </form>
  );
}
