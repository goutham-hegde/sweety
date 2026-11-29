import { useState } from 'react';
import { api } from '../api/client';
import { SLOT_LABELS } from '../constants';
import { validateReading, checkDayRules } from '../validation';
import FieldError from './FieldError';
import SlotPicker from './SlotPicker';
import { RangeGauge, Value } from './Glucose';
import { toFormError } from './ReadingForm';

// One reading as a row of the "This day" table. With `editing`, the row opens into slot buttons
// + value box, spanning the whole row.
export default function ReadingRow({
  reading,
  others, // the day's other readings, to check slot clashes
  today,
  editing,
  onEdit,
  onCancel,
  onSaved,
  onDelete,
}) {
  if (editing) {
    return (
      <tr className="day-row editing">
        <th scope="row">{SLOT_LABELS[reading.slot]}</th>
        <td colSpan={3}>
          <EditReading
            reading={reading}
            others={others}
            today={today}
            onCancel={onCancel}
            onSaved={onSaved}
          />
        </td>
      </tr>
    );
  }
  return (
    <tr className="day-row">
      <th scope="row">{SLOT_LABELS[reading.slot]}</th>
      <td>
        <Value value={reading.value} />
      </td>
      <td>
        <RangeGauge value={reading.value} />
      </td>
      <td className="row-actions">
        <button type="button" className="link-btn" onClick={onEdit}>
          Edit
        </button>
        <button type="button" className="link-btn" onClick={onDelete}>
          Delete
        </button>
      </td>
    </tr>
  );
}

function EditReading({ reading, others, today, onCancel, onSaved }) {
  const [slot, setSlot] = useState(reading.slot);
  const [value, setValue] = useState(String(reading.value));
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const ids = { slot: `edit-slot-${reading.id}`, value: `edit-value-${reading.id}` };

  async function handleSubmit(e) {
    e.preventDefault();
    const input = { date: reading.date, slot, value };
    const problem = validateReading(input, today) ?? checkDayRules(others, slot);
    if (problem) return setError(problem);

    setError(null);
    setBusy(true);
    try {
      await api(`/readings/${reading.id}`, {
        method: 'PUT',
        body: { ...input, value: Number(value.trim()) },
      });
      onSaved();
    } catch (err) {
      setError(toFormError(err));
      setBusy(false);
    }
  }

  const fieldError = (name) => (error?.field === name ? error.message : null);
  const formError = error && !['slot', 'value'].includes(error.field) ? error.message : null;

  return (
    <form className="inline-edit" onSubmit={handleSubmit} noValidate>
      <SlotPicker
        value={slot}
        onChange={setSlot}
        taken={others.map((r) => r.slot)}
        errorId={`${ids.slot}-error`}
      />
      <FieldError id={`${ids.slot}-error`} message={fieldError('slot')} />

      <div className="inline-edit-value">
        <label htmlFor={ids.value}>Value (mg/dl)</label>
        <input
          id={ids.value}
          className="input"
          inputMode="numeric"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          aria-invalid={!!fieldError('value')}
          aria-describedby={`${ids.value}-error`}
          autoFocus
        />
        <button type="submit" className="btn btn-sm" disabled={busy}>
          Save
        </button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={onCancel}>
          Cancel
        </button>
      </div>
      <FieldError id={`${ids.value}-error`} message={fieldError('value')} />
      <FieldError id={`edit-${reading.id}-error`} message={formError} />
    </form>
  );
}
