import { BrowserRouter, Route, Routes } from 'react-router';
import { AuthProvider } from './auth/AuthContext';
import { HomeRedirect, ProtectedRoute, PublicOnlyRoute, RoleRoute } from './auth/routes';
import Layout from './components/Layout';
import Login from './pages/Login';
import Register from './pages/Register';
import Readings from './pages/Readings';
import Reports from './pages/Reports';
import MyDoctor from './pages/MyDoctor';
import Patients from './pages/Patients';
import Patient from './pages/Patient';
import NotFound from './pages/NotFound';

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route element={<PublicOnlyRoute />}>
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
          </Route>

          <Route element={<ProtectedRoute />}>
            <Route element={<Layout />}>
              <Route element={<RoleRoute role="patient" />}>
                <Route path="/readings" element={<Readings />} />
                <Route path="/reports" element={<Reports />} />
                <Route path="/my-doctor" element={<MyDoctor />} />
              </Route>
              <Route element={<RoleRoute role="doctor" />}>
                <Route path="/patients" element={<Patients />} />
                <Route path="/patients/:id" element={<Patient tab="reports" />} />
                <Route path="/patients/:id/readings" element={<Patient tab="readings" />} />
              </Route>
            </Route>
          </Route>

          <Route path="/" element={<HomeRedirect />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
