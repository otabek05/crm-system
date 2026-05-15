import { useDispatch, useSelector } from 'react-redux';
import type { RootState, AppDispatch } from '../store/store';
import { login, register, logout, fetchMe } from '../store/slices/authSlice';

export function useAuth() {
  const dispatch = useDispatch<AppDispatch>();
  const { user, loading, error } = useSelector((s: RootState) => s.auth);

  return {
    user,
    loading,
    error,
    isAuthenticated: !!user,
    login: (creds: { email: string; password: string }) => dispatch(login(creds)),
    register: (creds: { name: string; email: string; password: string }) => dispatch(register(creds)),
    logout: () => dispatch(logout()),
    fetchMe: () => dispatch(fetchMe()),
  };
}
