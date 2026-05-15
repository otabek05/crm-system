import { useSelector } from 'react-redux';
import { Outlet } from 'react-router-dom';
import type { RootState } from '../../store/store';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';
import clsx from 'clsx';

export function Layout() {
  const sidebarOpen = useSelector((s: RootState) => s.ui.sidebarOpen);

  return (
    <div className={clsx('app-layout', { 'sidebar-collapsed': !sidebarOpen })}>
      <Sidebar />
      <div className="main-area">
        <TopBar />
        <main className="main-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
