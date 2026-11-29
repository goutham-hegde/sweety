import { Link, NavLink, Outlet, useNavigate, useSearchParams } from 'react-router';
import { useAuth } from '../auth/AuthContext';

// The logged-in shell: sidebar on the left, the page on the right.
export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  // Keep the chosen date when switching between Readings and Reports.
  const date = searchParams.get('date');
  const withDate = (path) => (date ? `${path}?date=${date}` : path);

  async function handleLogout() {
    await logout();
    navigate('/login', { replace: true });
  }

  return (
    <div className="shell">
      <nav className="sidebar" aria-label="Main">
        <Link to="/" className="logo">
          Sweety
        </Link>
        {user.role === 'doctor' ? (
          <NavLink to="/patients" className="nav-link">
            Patients
          </NavLink>
        ) : (
          <>
            <NavLink to={withDate('/readings')} className="nav-link">
              Readings
            </NavLink>
            <NavLink to={withDate('/reports')} className="nav-link">
              Reports
            </NavLink>
            <NavLink to="/my-doctor" className="nav-link">
              My doctor
            </NavLink>
          </>
        )}
        <div className="sidebar-user">
          <span className="user-name">{user.name}</span>
          <button type="button" className="link-btn" onClick={handleLogout}>
            Log out
          </button>
        </div>
      </nav>
      <main className="content">
        <Outlet />
      </main>
    </div>
  );
}
