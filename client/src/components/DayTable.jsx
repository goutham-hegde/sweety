import { BAND_HIGH_ABOVE, BAND_LOW_BELOW, SLOTS } from '../constants';
import { RangeGauge, Value } from './Glucose';

// The table head shared by every day table: Slot | mg/dl | Range 70–180 | (actions).
export function DayTableHead({ actions = false }) {
  return (
    <thead>
      <tr>
        <th scope="col">Slot</th>
        <th scope="col">mg/dl</th>
        <th scope="col">
          Range {BAND_LOW_BELOW}–{BAND_HIGH_ABOVE}
        </th>
        {actions && (
          <th scope="col">
            <span className="visually-hidden">Actions</span>
          </th>
        )}
      </tr>
    </thead>
  );
}

// A row for a slot with no reading.
export function EmptySlotRow({ label, actions = false }) {
  return (
    <tr className="day-row none">
      <th scope="row">{label}</th>
      <td colSpan={actions ? 3 : 2}>No reading</td>
    </tr>
  );
}

// One day's readings, read-only, in slot order, with the empty slots shown as "No reading".
export default function DayTable({ readings }) {
  const bySlot = Object.fromEntries(readings.map((r) => [r.slot, r]));
  return (
    <table className="day-table">
      <DayTableHead />
      <tbody>
        {SLOTS.map((slot) => {
          const r = bySlot[slot.key];
          if (!r) return <EmptySlotRow key={slot.key} label={slot.label} />;
          return (
            <tr key={slot.key} className="day-row">
              <th scope="row">{slot.label}</th>
              <td>
                <Value value={r.value} />
              </td>
              <td>
                <RangeGauge value={r.value} />
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
