import { Navigate, Outlet, useLocation } from 'react-router-dom';

import { AUTH_STATUS, useAuth } from './AuthProvider';

export function RequireAuth() {
  const { status, user } = useAuth();
  const location = useLocation();

  if (status === AUTH_STATUS.CHECKING) {
    return <main className="grid min-h-dvh place-items-center bg-page px-6 text-sm text-textSecondary" aria-live="polite">Carregando sua sessão…</main>;
  }
  if (user === null) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (user.mustChangePassword) return <Navigate to="/login?alterar-senha=1" replace />;
  return <Outlet />;
}
