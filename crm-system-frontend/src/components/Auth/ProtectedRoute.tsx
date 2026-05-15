import { useEffect } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';

export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading, fetchMe } = useAuth();
  const token = localStorage.getItem('accessToken');

  useEffect(() => {
    if (token && !user) {
      fetchMe();
    }
  }, []);

  if (!token) return <Navigate to="/login" replace />;
  if (loading) return <div className="loading-screen">Loading...</div>;
  if (!user) return null;

  return <>{children}</>;
}
