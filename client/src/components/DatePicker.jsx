import FieldError from './FieldError';
import { addDays, isValidDate } from '../utils/dates';
import Chevron from './Chevron';

// The page's date, kept in the URL (?date=) so a refresh keeps it.
// Days after `max` are blocked in the calendar and by the next-day arrow; a future date typed by
// hand is still caught on save.
export default function DatePicker({ label, value, max, onChange, error }) {
  const atMax = !!max && value >= max;
  return (
    <div className="date-picker">
      <label htmlFor="page-date">{label}</label>
      <div className="date-stepper">
        <button
          type="button"
          className="btn btn-ghost date-step"
          onClick={() => onChange(addDays(value, -1))}
          aria-label="Previous day"
          title="Previous day"
        >
          <Chevron dir="left" />
        </button>
        <input
          id="page-date"
          type="date"
          className="input"
          value={value}
          max={max}
          onChange={(e) => isValidDate(e.target.value) && onChange(e.target.value)}
          aria-invalid={!!error}
          aria-describedby="page-date-error"
        />
        <button
          type="button"
          className="btn btn-ghost date-step"
          onClick={() => onChange(addDays(value, 1))}
          disabled={atMax}
          aria-label="Next day"
          title="Next day"
        >
          <Chevron dir="right" />
        </button>
      </div>
      <FieldError id="page-date-error" message={error} />
    </div>
  );
}
