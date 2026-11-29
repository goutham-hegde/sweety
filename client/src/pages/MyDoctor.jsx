import { useCallback, useState } from 'react';
import { api } from '../api/client';
import useApiGet from '../hooks/useApiGet';
import Loading from '../components/Loading';
import FieldError from '../components/FieldError';
import Toast from '../components/Toast';

let toastId = 0;

// The patient picks one doctor, who can then view (not change) their readings and reports.
export default function MyDoctor() {
  const doctors = useApiGet('/doctors');
  const mine = useApiGet('/my-doctor');
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState(null); // { id, message }
  const closeToast = useCallback(() => setToast(null), []);
  const showToast = (message) => setToast({ id: ++toastId, message });

  async function change(request, successMessage) {
    setBusy(true);
    closeToast();
    try {
      await request();
      showToast(successMessage);
      mine.reload();
    } catch (err) {
      showToast(err.message);
    } finally {
      setBusy(false);
    }
  }

  const choose = (doctor) =>
    change(
      () => api('/my-doctor', { method: 'PUT', body: { doctorId: doctor.id } }),
      `${doctor.name} is now your doctor.`,
    );
  const remove = () =>
    change(() => api('/my-doctor', { method: 'DELETE' }), 'You no longer have a doctor.');

  const loading = doctors.loading || mine.loading;
  const error = doctors.error || mine.error;
  const myId = mine.data?.doctor?.id ?? null;

  return (
    <>
      <header className="page-header">
        <h1>My doctor</h1>
      </header>

      <section className="panel">
        <p className="page-intro">
          Your doctor can see your readings and reports. They can&apos;t change them.
        </p>
        {loading ? (
          <Loading />
        ) : error ? (
          <FieldError id="doctors-error" message={error} />
        ) : (
          <>
            {myId === null && <p className="hint">You haven&apos;t chosen a doctor yet.</p>}
            <ul className="person-list">
              {doctors.data.doctors.map((doctor) => (
                <li key={doctor.id} className="person">
                  <span className="person-name">{doctor.name}</span>
                  {doctor.id === myId ? (
                    <>
                      <span className="chip">Your doctor</span>
                      <button
                        type="button"
                        className="btn btn-sm btn-ghost"
                        onClick={remove}
                        disabled={busy}
                      >
                        Remove
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => choose(doctor)}
                      disabled={busy}
                    >
                      Choose
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      {toast && <Toast key={toast.id} message={toast.message} onClose={closeToast} />}
    </>
  );
}
