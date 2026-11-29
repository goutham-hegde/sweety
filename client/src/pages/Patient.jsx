import { Link, NavLink, useParams, useSearchParams } from 'react-router';
import useApiGet from '../hooks/useApiGet';
import { dateFromParams, formatLong, today as getToday } from '../utils/dates';
import { SLOTS } from '../constants';
import DatePicker from '../components/DatePicker';
import ReportBody from '../components/ReportBody';
import EmptyState from '../components/EmptyState';
import Loading from '../components/Loading';
import FieldError from '../components/FieldError';
import { Legend, ValuePill } from '../components/Glucose';

const PATIENT_NOT_FOUND = 'Patient not found.'; // the server's 404 message

// One day of the patient's readings, read-only, with the empty slots listed too.
function DayReadings({ apiBase, date }) {
  const { data, error, loading } = useApiGet(`${apiBase}/readings?date=${date}`);
  if (loading) return <Loading />;

  return (
    <section className="card">
      <h2>Readings on {formatLong(date)}</h2>
      {error ? (
        <FieldError id="day-error" message={error} />
      ) : data.readings.length === 0 ? (
        <EmptyState />
      ) : (
        <>
          <ul className="reading-list">
            {SLOTS.map((slot) => {
              const r = data.readings.find((x) => x.slot === slot.key);
              return (
                <li key={slot.key} className="reading">
                  <div className="reading-line">
                    <span className="reading-slot">{slot.label}</span>
                    {r ? (
                      <ValuePill value={r.value} />
                    ) : (
                      <span className="no-reading">No reading</span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
          <Legend />
        </>
      )}
    </section>
  );
}

// A doctor's view of one patient (/patients/:id and /patients/:id/readings). Nothing can be changed.
export default function Patient({ tab }) {
  const { id } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const date = dateFromParams(searchParams);
  const today = getToday();
  const { data, error, loading } = useApiGet('/doctor/patients');

  const back = (
    <Link className="back-link" to="/patients">
      ← All patients
    </Link>
  );
  if (loading) return <Loading />;

  const patient = data?.patients.find((p) => String(p.id) === id);
  if (error || !patient) {
    return (
      <>
        {back}
        <div className="card">
          <FieldError id="patient-error" message={error || PATIENT_NOT_FOUND} />
        </div>
      </>
    );
  }

  const apiBase = `/doctor/patients/${patient.id}`;
  const base = `/patients/${patient.id}`;
  const withDate = (path) => `${path}?date=${date}`;

  return (
    <>
      {back}
      <header className="page-header">
        <h1>
          {patient.name} · {formatLong(date)} <span className="badge">View only</span>
        </h1>
        <DatePicker
          label="Date"
          value={date}
          max={today}
          onChange={(d) => setSearchParams({ date: d })}
        />
      </header>

      <nav className="tabs" aria-label="Patient">
        <NavLink to={withDate(base)} end className="tab">
          Reports
        </NavLink>
        <NavLink to={withDate(`${base}/readings`)} className="tab">
          Readings
        </NavLink>
      </nav>

      {tab === 'readings' ? (
        <DayReadings key={date} apiBase={apiBase} date={date} />
      ) : (
        <ReportBody
          date={date}
          today={today}
          apiBase={apiBase}
          readingsLink={(d) => `${base}/readings?date=${d}`}
        />
      )}
    </>
  );
}
