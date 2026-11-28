import { SLOTS } from '../constants';

// Four toggle buttons. Taken slots look greyed and say "added", but stay clickable,
// so saving into one shows the server's "You already have …" message.
export default function SlotPicker({ value, onChange, taken = [], errorId }) {
  return (
    <div className="slot-picker" role="group" aria-label="Slot" aria-describedby={errorId}>
      {SLOTS.map((slot) => {
        const isTaken = taken.includes(slot.key);
        const selected = value === slot.key;
        return (
          <button
            key={slot.key}
            type="button"
            className={`slot-btn${selected ? ' selected' : ''}${isTaken ? ' taken' : ''}`}
            aria-pressed={selected}
            onClick={() => onChange(slot.key)}
          >
            {slot.label}
            <small>{isTaken ? 'added' : ' '}</small>
          </button>
        );
      })}
    </div>
  );
}
