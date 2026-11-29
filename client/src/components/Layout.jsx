import { Link, NavLink, Outlet, useSearchParams } from 'react-router';
import { useAuth } from '../auth/AuthContext';

// The logged-in shell: the green top bar (logo, pages, who is logged in), then the page.
export default function Layout() {
  const { user, logout } = useAuth();
  const [searchParams] = useSearchParams();

  // Keep the chosen date when switching between Readings and Reports.
  const date = searchParams.get('date');
  const withDate = (path) => (date ? `${path}?date=${date}` : path);

  return (
    <div className="shell">
      <header className="topbar">
        <Link to="/" className="logo">
          Sweety
        </Link>
        <nav className="topnav" aria-label="Main">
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
        </nav>
        <div className="topbar-user">
          <span className="user-name">{user.name}</span>
          <button type="button" className="topbar-logout" onClick={logout}>
            Log out
          </button>
        </div>
      </header>
      <main className="content">
        <Outlet />
      </main>
    </div>
  );
}
