import { useEffect, useRef, useState } from 'react';
import { api } from '../api/client';
import { SLOTS, SLOT_KEYS, band } from '../constants';
import { validateReading, checkDayRules } from '../validation';
import FieldError from './FieldError';
import { BAND_NAMES } from './Glucose';

// The first slot not used yet, or null on a full day (then no box is open).
const firstFree = (taken) => SLOT_KEYS.find((s) => !taken.includes(s)) ?? null;

// Server errors → where to show them. The 4-per-day 409 carries field "date",
// but it belongs to the form as a whole, not under the date picker.
export function toFormError(err) {
  const field = err.status === 409 && err.field === 'date' ? null : err.field;
  return { field, message: err.message };
}

// "Add reading" for the page's date, as the diary's four slot boxes (2 x 2). One box is open at a
// time:
//   - an empty box opens into the value field and "Save reading";
//   - a filled box opens into Edit and Delete; Edit swaps the value for a field with Save / Cancel.
// Clicking the open filled box again closes it. Remount it (key={date}) when the date changes.
// Date problems go to the page through onDateError, since the date picker lives there.
// onDelete(reading) is the page's delete (it shows the Undo toast).
export default function ReadingForm({ date, today, readings, onSaved, onDateError, onDelete }) {
  const taken = readings.map((r) => r.slot);
  const bySlot = Object.fromEntries(readings.map((r) => [r.slot, r]));
  const [slot, setSlot] = useState(() => firstFree(taken));
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const inputRef = useRef(null);
  const picked = useRef(false); // true once the user has chosen a box: then focus follows

  const current = slot ? bySlot[slot] : null; // the open box's reading, if it is filled

  useEffect(() => {
    if (picked.current) inputRef.current?.focus();
  }, [slot, editing]);

  function reset(nextSlot) {
    setSlot(nextSlot);
    setEditing(false);
    setValue('');
    setError(null);
  }

  function pick(key) {
    picked.current = true;
    if (key === slot && bySlot[key]) return reset(firstFree(taken)); // close the open filled box
    if (key !== slot) reset(key);
  }

  function startEdit() {
    picked.current = true;
    setError(null);
    setValue(String(current.value));
    setEditing(true);
  }

  function show(problem) {
    if (problem.field === 'date') onDateError(problem.message);
    else setError(problem);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    onDateError(null);
    if (!slot || (current && !editing)) return;

    const problem =
      validateReading({ date, slot, value }, today) ??
      (current ? null : checkDayRules(readings, slot));
    if (problem) return show(problem);

    setBusy(true);
    try {
      const body = { date, slot, value: Number(value.trim()) };
      if (current) await api(`/readings/${current.id}`, { method: 'PUT', body });
      else await api('/readings', { method: 'POST', body });
      reset(firstFree(current ? taken : [...taken, slot]));
      onSaved();
    } catch (err) {
      show(toFormError(err));
    } finally {
      setBusy(false);
    }
  }

  const fieldError = (name) => (error?.field === name ? error.message : null);
  const formError = error && !['slot', 'value'].includes(error.field) ? error.message : null;

  const valueField = (
    <>
      <label htmlFor="value">Value (mg/dl)</label>
      <div className="input-unit">
        <input
          id="value"
          ref={inputRef}
          className="input input-lg"
          inputMode="numeric"
          placeholder="e.g. 120"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          aria-invalid={!!fieldError('value')}
          aria-describedby="value-error"
        />
        <span aria-hidden="true">mg/dl</span>
      </div>
      <FieldError id="value-error" message={fieldError('value')} />
    </>
  );

  return (
    <form className="add-reading" onSubmit={handleSubmit} noValidate aria-labelledby="add-title">
      <h2 id="add-title">Add reading</h2>

      <div className="slot-boxes" role="group" aria-label="Slot" aria-describedby="slot-error">
        {SLOTS.map((s) => {
          const r = bySlot[s.key];
          const selected = s.key === slot;
          const showValue = r && !(selected && editing);
          const state = selected
            ? `open${r ? ` filled ${band(r.value)}` : ''}`
            : r
              ? `done ${band(r.value)}`
              : 'free';
          return (
            <div key={s.key} className={`slot-box ${state}`}>
              <button
                type="button"
                className="slot-box-btn"
                aria-pressed={selected}
                onClick={() => pick(s.key)}
              >
                <span className="slot-box-name">{s.label}</span>
                {showValue && (
                  <>
                    <span className="slot-box-value">
                      {r.value} <small>mg/dl</small>
                    </span>
                    <span className={`band-state ${band(r.value)}`}>
                      {BAND_NAMES[band(r.value)]}
                    </span>
                  </>
                )}
                {r
                  ? !selected && <small className="slot-box-added">added</small>
                  : !selected && <span className="slot-box-add">+ Add reading</span>}
              </button>

              {selected && !r && (
                <div className="slot-box-entry">
                  {valueField}
                  <button type="submit" className="btn btn-block" disabled={busy}>
                    {busy ? 'Saving…' : 'Save reading'}
                  </button>
                </div>
              )}

              {selected && r && !editing && (
                <div className="slot-box-actions">
                  <button type="button" className="btn btn-sm" onClick={startEdit}>
                    Edit
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-ghost"
                    onClick={() => onDelete(r)}
                  >
                    Delete
                  </button>
                </div>
              )}

              {selected && r && editing && (
                <div className="slot-box-entry">
                  {valueField}
                  <div className="slot-box-actions">
                    <button type="submit" className="btn btn-sm" disabled={busy}>
                      {busy ? 'Saving…' : 'Save'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-ghost"
                      onClick={() => reset(slot)}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
      <FieldError id="slot-error" message={fieldError('slot')} />
      <FieldError id="add-error" message={formError} />
    </form>
  );
}
