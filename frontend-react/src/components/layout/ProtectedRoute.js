import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAppContext } from '../../context/AppContext';

function ProtectedRoute({ allowedRoles, redirectTo = '/login' }) {
  const { authLoading, currentUser } = useAppContext();
  const location = useLocation();

  if (authLoading) {
    return null;
  }

  if (!currentUser) {
    return <Navigate replace state={{ from: location.pathname }} to={redirectTo} />;
  }

  if (allowedRoles && !allowedRoles.includes(currentUser.role)) {
    return <Navigate replace to={redirectTo} />;
  }

  return <Outlet />;
}

export default ProtectedRoute;
