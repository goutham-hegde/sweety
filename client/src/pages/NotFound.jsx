import { Link } from 'react-router';
import { useAuth } from '../auth/AuthContext';

export default function NotFound() {
  const { user } = useAuth();
  const doctor = user?.role === 'doctor';
  return (
    <main className="not-found">
      <h1>Page not found.</h1>
      <Link to={doctor ? '/patients' : '/readings'}>
        {doctor ? 'Go to Patients' : 'Go to Readings'}
      </Link>
    </main>
  );
}
