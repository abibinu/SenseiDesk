import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import Layout from './components/Layout';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import BranchesPage from './pages/BranchesPage';
import StudentsPage from './pages/StudentsPage';
import AttendancePage from './pages/AttendancePage';
import StaffPage from './pages/StaffPage';
import BeltGradingPage from './pages/BeltGradingPage';
import FeesPage from './pages/FeesPage';

const ADMIN_ROLES = ['ChiefInstructor', 'Admin'];
const STAFF_ROLES = ['ChiefInstructor', 'Admin', 'BranchInstructor'];

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />

          <Route
            path="/"
            element={
              <ProtectedRoute>
                <Layout />
              </ProtectedRoute>
            }
          >
            <Route index element={<DashboardPage />} />
            <Route
              path="branches"
              element={
                <ProtectedRoute allowedRoles={ADMIN_ROLES}>
                  <BranchesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="staff"
              element={
                <ProtectedRoute allowedRoles={ADMIN_ROLES}>
                  <StaffPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="students"
              element={
                <ProtectedRoute allowedRoles={STAFF_ROLES}>
                  <StudentsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="attendance"
              element={
                <ProtectedRoute allowedRoles={STAFF_ROLES}>
                  <AttendancePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="grading"
              element={
                <ProtectedRoute allowedRoles={STAFF_ROLES}>
                  <BeltGradingPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="fees"
              element={
                <ProtectedRoute allowedRoles={STAFF_ROLES}>
                  <FeesPage />
                </ProtectedRoute>
              }
            />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
