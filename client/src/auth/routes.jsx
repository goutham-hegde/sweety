import { Navigate, Outlet } from 'react-router';
import { useAuth } from './AuthContext';
import Loading from '../components/Loading';

// Pages that need a login. Logged-out visitors go to /login.
export function ProtectedRoute() {
  const { user } = useAuth();
  if (user === undefined) return <Loading />;
  if (!user) return <Navigate to="/login" replace />;
  return <Outlet />;
}

// Login and Register. Already logged-in users go straight to Readings.
export function PublicOnlyRoute() {
  const { user } = useAuth();
  if (user === undefined) return <Loading />;
  if (user) return <Navigate to="/readings" replace />;
  return <Outlet />;
}
