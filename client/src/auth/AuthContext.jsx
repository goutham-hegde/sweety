import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { api, setUnauthorizedHandler } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  // undefined = still checking the cookie with /me, null = logged out
  const [user, setUser] = useState(undefined);
  // true when a request got a 401 while logged in: the login page then explains why
  const [expired, setExpired] = useState(false);
  // The role of the user who just logged out (or whose session expired), so the login page
  // opens on the same side (Patient / Doctor).
  const [lastRole, setLastRole] = useState(null);

  useEffect(() => {
    api('/auth/me')
      .then((data) => setUser(data.user))
      .catch(() => setUser(null));
  }, []);

  const userRef = useRef(user);
  useEffect(() => {
    userRef.current = user;
  }, [user]);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      if (userRef.current) {
        setExpired(true);
        setLastRole(userRef.current.role);
      }
      setUser(null);
    });
    return () => setUnauthorizedHandler(() => {});
  }, []);

  // role: the side of the login page ('patient' or 'doctor'); the server refuses the other one.
  const login = useCallback(async (email, password, role) => {
    const data = await api('/auth/login', { method: 'POST', body: { email, password, role } });
    setExpired(false);
    setUser(data.user);
  }, []);

  const register = useCallback(async (name, email, password) => {
    const data = await api('/auth/register', { method: 'POST', body: { name, email, password } });
    setExpired(false);
    setUser(data.user);
  }, []);

  const logout = useCallback(async () => {
    try {
      await api('/auth/logout', { method: 'POST' });
    } catch {
      // Even if the server can't be reached, forget the user on this side.
    } finally {
      setExpired(false);
      setLastRole(userRef.current?.role ?? null);
      setUser(null);
    }
  }, []);

  const loginPath = lastRole === 'doctor' ? '/login?role=doctor' : '/login';

  const value = useMemo(
    () => ({ user, expired, loginPath, login, register, logout }),
    [user, expired, loginPath, login, register, logout],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
