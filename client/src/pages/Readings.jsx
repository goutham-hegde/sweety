import { useCallback, useState } from 'react';
import { useSearchParams } from 'react-router';
import { api } from '../api/client';
import useApiGet from '../hooks/useApiGet';
import { dateFromParams, formatLong, today as getToday } from '../utils/dates';
import DatePicker from '../components/DatePicker';
import ReadingForm from '../components/ReadingForm';
import ReadingRow from '../components/ReadingRow';
import EmptyState from '../components/EmptyState';
import Loading from '../components/Loading';
import Toast from '../components/Toast';
import FieldError from '../components/FieldError';
import { Legend } from '../components/Glucose';
import { DayTableHead, EmptySlotRow } from '../components/DayTable';
import { SLOTS } from '../constants';

let toastId = 0;

export default function Readings() {
  const [searchParams, setSearchParams] = useSearchParams();
  const date = dateFromParams(searchParams);
  const today = getToday();

  const { data, error: loadError, loading, reload } = useApiGet(`/readings?date=${date}`);
  const readings = data?.readings ?? [];

  const [dateError, setDateError] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [toast, setToast] = useState(null); // { id, message, action? }
  const closeToast = useCallback(() => setToast(null), []);
  const showToast = (message, action) => setToast({ id: ++toastId, message, action });

  function changeDate(d) {
    setDateError(null);
    setEditingId(null);
    setSearchParams({ date: d });
  }

  async function undoDelete(reading) {
    closeToast();
    try {
      await api('/readings', {
        method: 'POST',
        body: { date: reading.date, slot: reading.slot, value: reading.value },
      });
    } catch (err) {
      showToast(err.message);
    }
    reload();
  }

  async function handleDelete(reading) {
    try {
      await api(`/readings/${reading.id}`, { method: 'DELETE' });
      showToast('Reading deleted.', { label: 'Undo', onClick: () => undoDelete(reading) });
    } catch (err) {
      showToast(err.message);
    }
    reload();
  }

  return (
    <>
      <header className="page-header">
        <h1>Readings · {formatLong(date)}</h1>
        <DatePicker label="Date" value={date} max={today} onChange={changeDate} error={dateError} />
      </header>

      {loading ? (
        <Loading />
      ) : loadError ? (
        <div className="panel">
          <FieldError id="load-error" message={loadError} />
        </div>
      ) : (
        <div className="panel readings-panel">
          <ReadingForm
            key={date}
            date={date}
            today={today}
            readings={readings}
            onSaved={reload}
            onDateError={setDateError}
            onDelete={handleDelete}
          />
          <section className="this-day" aria-labelledby="day-title">
            <h2 id="day-title">This day</h2>
            {readings.length === 0 ? (
              <EmptyState hint="Add one using the form." />
            ) : (
              <>
                <table className="day-table">
                  <DayTableHead actions />
                  <tbody>
                    {SLOTS.map((slot) => {
                      const r = readings.find((x) => x.slot === slot.key);
                      if (!r) return <EmptySlotRow key={slot.key} label={slot.label} actions />;
                      return (
                        <ReadingRow
                          key={r.id}
                          reading={r}
                          others={readings.filter((o) => o.id !== r.id)}
                          today={today}
                          editing={editingId === r.id}
                          onEdit={() => setEditingId(r.id)}
                          onCancel={() => setEditingId(null)}
                          onSaved={() => {
                            setEditingId(null);
                            reload();
                          }}
                          onDelete={() => handleDelete(r)}
                        />
                      );
                    })}
                  </tbody>
                </table>
                <Legend />
              </>
            )}
          </section>
        </div>
      )}

      {toast && (
        <Toast key={toast.id} message={toast.message} action={toast.action} onClose={closeToast} />
      )}
    </>
  );
}
