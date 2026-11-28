import FieldError from './FieldError';
import { isValidDate } from '../utils/dates';

// The page's date, kept in the URL (?date=) so a refresh keeps it.
// Days after `max` are blocked in the calendar; a future date typed by hand is still caught on save.
export default function DatePicker({ label, value, max, onChange, error }) {
  return (
    <div className="date-picker">
      <label htmlFor="page-date">{label}</label>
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
      <FieldError id="page-date-error" message={error} />
    </div>
  );
}
