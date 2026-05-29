import { Navigate, Outlet, Route, Routes } from 'react-router-dom';
import AppShell from '../components/layout/AppShell';
import ProtectedRoute from '../components/layout/ProtectedRoute';
import { useAppContext } from '../context/AppContext';
import DashboardPage from '../pages/DashboardPage';
import InventoryPage from '../pages/InventoryPage';
import ProductsPage from '../pages/ProductsPage';
import LoginPage from '../pages/LoginPage';
import NotFoundPage from '../pages/NotFoundPage';
import ProfilePage from '../pages/ProfilePage';
import RegisterPage from '../pages/RegisterPage';
import TransactionManagementPage from '../pages/TransactionManagementPage';
import TransactionResetManagementPage from '../pages/TransactionResetManagementPage';
import AuditLogsPage from '../pages/AuditLogsPage';
import SessionLogsPage from '../pages/SessionLogsPage';
import UsersPage from '../pages/UsersPage';
import CustomerView from '../pages/CustomerView';

function RootRedirect() {
  const { authLoading, currentUser } = useAppContext();

  if (authLoading) {
    return null;
  }

  return <Navigate replace to={currentUser ? '/dashboard' : '/login'} />;
}

function GuestRoute() {
  const { authLoading, currentUser } = useAppContext();

  if (authLoading) {
    return null;
  }

  return currentUser ? <Navigate replace to="/dashboard" /> : <Outlet />;
}

function AppRouter() {
  return (
    <Routes>
      <Route path="/" element={<RootRedirect />} />
      <Route path="/customer" element={<CustomerView />} />
      <Route element={<GuestRoute />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
      </Route>

      <Route element={<ProtectedRoute />}>
        <Route path="/transactions" element={<TransactionManagementPage />} />
        <Route element={<AppShell />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/products" element={<ProductsPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route element={<ProtectedRoute allowedRoles={['admin']} redirectTo="/dashboard" />}>
            <Route path="/inventory" element={<InventoryPage />} />
            <Route path="/audit-logs" element={<AuditLogsPage />} />
            <Route path="/session-logs" element={<SessionLogsPage />} />
            <Route path="/users" element={<UsersPage />} />
            <Route path="/transaction-reset" element={<TransactionResetManagementPage />} />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}

export default AppRouter;
