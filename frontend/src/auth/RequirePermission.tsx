import { Navigate } from 'react-router-dom';
import { useAuth } from './AuthProvider';

export function RequirePermission({ permissions, children }: { permissions: string[]; children: React.ReactNode }) {
  const { user, status } = useAuth();
  
  if (status === 'CHECKING') return null;
  if (!user) {
    return <Navigate to="/" replace />;
  }

  // If user has ADMIN role or permission, or has any of the required permissions
  const isAdmin = user.role === 'ADMIN' || user.permissions.includes('ADMIN');
  if (!isAdmin && !permissions.some(p => user.permissions.includes(p))) {
    // If not authorized, redirect to dashboard
    return <Navigate to="/" replace />;
  }
  
  return <>{children}</>;
}
