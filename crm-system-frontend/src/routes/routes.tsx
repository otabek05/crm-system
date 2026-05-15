import { createBrowserRouter, Navigate } from 'react-router-dom';
import { Layout } from '../components/Layout/Layout';
import { ProtectedRoute } from '../components/Auth/ProtectedRoute';
import { LoginPage } from '../pages/LoginPage';
import { RegisterPage } from '../pages/RegisterPage';
import { OrganizationPage } from '../pages/OrganizationPage';
import { ProjectWorkspacePage } from '../pages/ProjectWorkspacePage';
import { ProjectOverviewPage } from '../pages/ProjectOverviewPage';
import { ProjectTasksPage } from '../pages/ProjectTasksPage';
import { ProjectCalendarPage } from '../pages/ProjectCalendarPage';
import { CalendarPage } from '../pages/CalendarPage';
import { DocsLayout } from '../pages/DocsLayout';
import { ProjectMembersPage } from '../pages/ProjectMembersPage';
import { AdminPage } from '../pages/AdminPage';
import { ProjectMaintenancePage } from '../pages/ProjectMaintenancePage';
import { ProjectTaskDetailPage } from '../pages/ProjectTaskDetailPage';
import { SettingsPage } from '../pages/SettingsPage';
import { MyReportsPage } from '../pages/MyReportsPage';
import { ProjectReportsPage } from '../pages/ProjectReportsPage';

export const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  { path: '/register', element: <RegisterPage /> },

  {
    path: '/',
    element: (
      <ProtectedRoute>
        <Layout />
      </ProtectedRoute>
    ),
    children: [
      { index: true, element: <Navigate to="/dashboard" replace /> },
      { path: 'dashboard', element: <OrganizationPage /> },
      { path: 'calendar', element: <CalendarPage /> },
      { path: 'reports', element: <MyReportsPage /> },
      { path: 'settings', element: <SettingsPage /> },
      { path: 'admin', element: <AdminPage /> },
      {
        path: 'workspace',
        element: <ProjectWorkspacePage />,
        children: [
          {
            path: ':projectId',
            children: [
              { index: true, element: <ProjectOverviewPage /> },
              { path: 'tasks', element: <ProjectTasksPage /> },
              { path: 'tasks/:taskId', element: <ProjectTaskDetailPage /> },
              { path: 'docs', element: <DocsLayout /> },
              { path: 'maintenance', element: <ProjectMaintenancePage /> },
              { path: 'reports', element: <ProjectReportsPage /> },
              { path: 'calendar', element: <ProjectCalendarPage /> },
              { path: 'members', element: <ProjectMembersPage /> },
            ],
          },
        ],
      },
    ],
  },
]);
