import { useState } from 'react';
import { api } from '../api/client';
import { SLOT_LABELS } from '../constants';
import { validateReading, checkDayRules } from '../validation';
import { ValuePill } from './Glucose';
import SlotPicker from './SlotPicker';
import FieldError from './FieldError';
import { toFormError } from './ReadingForm';

// One reading in the list. With `editing`, the row opens into slot buttons + value box.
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
  return (
    <li className={`reading${editing ? ' editing' : ''}`}>
      <div className="reading-line">
        <span className="reading-slot">{SLOT_LABELS[reading.slot]}</span>
        <ValuePill value={reading.value} />
        {!editing && (
          <span className="reading-actions">
            <button type="button" className="link-btn" onClick={onEdit}>
              Edit
            </button>
            <button type="button" className="link-btn" onClick={onDelete}>
              Delete
            </button>
          </span>
        )}
      </div>
      {editing && (
        <EditReading
          reading={reading}
          others={others}
          today={today}
          onCancel={onCancel}
          onSaved={onSaved}
        />
      )}
    </li>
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
      <FieldError id={`${ids.value}-error`} message={fieldError('value')} />
      <FieldError id={`edit-${reading.id}-error`} message={formError} />

      <div className="btn-row">
        <button type="submit" className="btn btn-sm" disabled={busy}>
          Save
        </button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}
