import { Link } from 'react-router';
import useApiGet from '../hooks/useApiGet';
import Loading from '../components/Loading';
import FieldError from '../components/FieldError';

// The doctor's home: the patients who chose this doctor.
export default function Patients() {
  const { data, error, loading } = useApiGet('/doctor/patients');

  return (
    <>
      <header className="page-header">
        <h1>Patients</h1>
      </header>

      <section className="panel">
        {loading ? (
          <Loading />
        ) : error ? (
          <FieldError id="patients-error" message={error} />
        ) : data.patients.length === 0 ? (
          <div className="empty">
            <p>No patients yet.</p>
            <p className="hint">Patients appear here when they choose you as their doctor.</p>
          </div>
        ) : (
          <ul className="person-list">
            {data.patients.map((p) => (
              <li key={p.id} className="person">
                <span className="person-name">
                  {p.name}
                  <span className="person-email">{p.email}</span>
                </span>
                <Link className="btn btn-sm btn-ghost" to={`/patients/${p.id}`}>
                  View →
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
