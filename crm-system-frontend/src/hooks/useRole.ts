import { useSelector } from 'react-redux';
import type { RootState } from '../store/store';

export function useRole() {
  const user = useSelector((s: RootState) => s.auth.user);
  const role = user?.role ?? 'user';
  const isAdmin = role === 'admin';
  const isEmployee = !isAdmin;

  // Can the current user edit/delete a resource owned by `ownerId`?
  const canEdit = (ownerId: string) => isAdmin || user?.id === ownerId;
  const canDelete = (ownerId: string) => isAdmin || user?.id === ownerId;

  return { role, isAdmin, isEmployee, canEdit, canDelete, user };
}
