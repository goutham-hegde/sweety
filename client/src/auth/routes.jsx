import { Navigate, Outlet } from 'react-router';
import { useAuth } from './AuthContext';
import Loading from '../components/Loading';

// Where each role starts: patients on Readings, doctors on their Patients list.
export function homePath(user) {
  return user?.role === 'doctor' ? '/patients' : '/readings';
}

// Pages that need a login. Logged-out visitors go to the login page, on the side (Patient /
// Doctor) of whoever just logged out there.
export function ProtectedRoute() {
  const { user, loginPath } = useAuth();
  if (user === undefined) return <Loading />;
  if (!user) return <Navigate to={loginPath} replace />;
  return <Outlet />;
}

// Pages for one role only (inside ProtectedRoute). The other role is sent to its own home page.
export function RoleRoute({ role }) {
  const { user } = useAuth();
  if (user.role !== role) return <Navigate to={homePath(user)} replace />;
  return <Outlet />;
}

// "/" → the logged-in user's home page, or the login page.
export function HomeRedirect() {
  const { user, loginPath } = useAuth();
  if (user === undefined) return <Loading />;
  return <Navigate to={user ? homePath(user) : loginPath} replace />;
}

// Login and Register. Already logged-in users go straight to their home page.
export function PublicOnlyRoute() {
  const { user } = useAuth();
  if (user === undefined) return <Loading />;
  if (user) return <Navigate to={homePath(user)} replace />;
  return <Outlet />;
}
