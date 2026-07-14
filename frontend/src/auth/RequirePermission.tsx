import { Navigate } from 'react-router-dom';
import { useAuth } from './AuthProvider';

export function RequirePermission({ permissions, children }: { permissions: string[]; children: React.ReactNode }) {
  const { user, status } = useAuth();
  
  if (status === 'CHECKING') return null;
  // If user has ADMIN permission, or has any of the required permissions
  if (!user || (!user.permissions.includes('ADMIN') && !permissions.some(p => user.permissions.includes(p)))) {
    // If not authorized, redirect to dashboard
    return <Navigate to="/" replace />;
  }
  
  return <>{children}</>;
}
