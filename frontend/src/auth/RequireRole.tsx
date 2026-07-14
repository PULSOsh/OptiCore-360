import { Navigate } from 'react-router-dom';
import { useAuth } from './AuthProvider';

export function RequireRole({ roles, children }: { roles: string[]; children: React.ReactNode }) {
  const { user, status } = useAuth();
  
  if (status === 'CHECKING') return null;
  if (!user || !roles.includes(user.role)) {
    // If not authorized, redirect to dashboard
    return <Navigate to="/" replace />;
  }
  
  return <>{children}</>;
}
