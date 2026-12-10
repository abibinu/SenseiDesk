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
import TournamentsPage from './pages/TournamentsPage';
import KumiteScoreboardPage from './pages/KumiteScoreboardPage';
import KataScoreboardPage from './pages/KataScoreboardPage';
import NoticesPage from './pages/NoticesPage';
import StudentPortalPage from './pages/StudentPortalPage';
import { useAuth } from './hooks/useAuth';

const ADMIN_ROLES = ['ChiefInstructor', 'Admin'];
const STAFF_ROLES = ['ChiefInstructor', 'Admin', 'BranchInstructor'];
const TOURNAMENT_ROLES = ['ChiefInstructor', 'Admin', 'BranchInstructor', 'Judge'];
const STUDENT_ROLES = ['Student'];

function HomeRedirect() {
  const { user } = useAuth();
  if (user?.role === 'Student') {
    return <Navigate to="/portal" replace />;
  }
  return <DashboardPage />;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/scoreboard/kumite" element={<KumiteScoreboardPage standalone />} />
          <Route path="/scoreboard/kata" element={<KataScoreboardPage standalone />} />
          <Route
            path="/tournaments/live/:matchId"
            element={<KumiteScoreboardPage projectorOnly />}
          />

          <Route
            path="/"
            element={
              <ProtectedRoute>
                <Layout />
              </ProtectedRoute>
            }
          >
            <Route index element={<HomeRedirect />} />
            <Route
              path="portal"
              element={
                <ProtectedRoute allowedRoles={STUDENT_ROLES}>
                  <StudentPortalPage />
                </ProtectedRoute>
              }
            />
            <Route path="notices" element={<NoticesPage />} />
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
            <Route
              path="tournaments"
              element={
                <ProtectedRoute allowedRoles={TOURNAMENT_ROLES}>
                  <TournamentsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="tournaments/kumite/:matchId"
              element={
                <ProtectedRoute allowedRoles={TOURNAMENT_ROLES}>
                  <KumiteScoreboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="tournaments/kata/:divisionId"
              element={
                <ProtectedRoute allowedRoles={TOURNAMENT_ROLES}>
                  <KataScoreboardPage />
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
