import { lazy, Suspense, type ReactNode } from 'react';
import { createBrowserRouter, Navigate, Outlet } from 'react-router-dom';
import { PERMISSIONS, type Permission } from '@worksphere/shared';
import { useAuthStore, usePermissions } from '@/stores/auth-store';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { AuthLayout } from '@/components/layout/AuthLayout';
import { FullPageSpinner } from '@/components/common/FullPageSpinner';

// Auth
const LoginPage = lazy(() => import('@/features/auth/pages/LoginPage'));
const RegisterPage = lazy(() => import('@/features/auth/pages/RegisterPage'));
const ForgotPasswordPage = lazy(() => import('@/features/auth/pages/ForgotPasswordPage'));
const VerifyEmailPage = lazy(() => import('@/features/auth/pages/VerifyEmailPage'));

// Dashboard
const DashboardPage = lazy(() => import('@/features/dashboard/pages/DashboardPage'));

// Employees
const EmployeeListPage = lazy(() => import('@/features/employees/pages/EmployeeListPage'));
const EmployeeDetailPage = lazy(() => import('@/features/employees/pages/EmployeeDetailPage'));
const DepartmentsPage = lazy(() => import('@/features/employees/pages/DepartmentsPage'));

// Attendance
const AttendancePage = lazy(() => import('@/features/attendance/pages/AttendancePage'));
const AttendanceReportPage = lazy(() => import('@/features/attendance/pages/AttendanceReportPage'));

// Leave
const LeavePage = lazy(() => import('@/features/leave/pages/LeavePage'));
const TeamCalendarPage = lazy(() => import('@/features/leave/pages/TeamCalendarPage'));

// Contracts
const ContractListPage = lazy(() => import('@/features/contracts/pages/ContractListPage'));
const ContractDetailPage = lazy(() => import('@/features/contracts/pages/ContractDetailPage'));

// AI
const AiAssistantPage = lazy(() => import('@/features/ai/pages/AiAssistantPage'));

// Admin / misc
const AnalyticsPage = lazy(() => import('@/features/analytics/pages/AnalyticsPage'));
const AuditLogPage = lazy(() => import('@/features/audit/pages/AuditLogPage'));
const NotificationsPage = lazy(() => import('@/features/notifications/pages/NotificationsPage'));
const SettingsPage = lazy(() => import('@/features/settings/pages/SettingsPage'));
const NotFoundPage = lazy(() => import('@/components/common/NotFoundPage'));

function suspense(node: ReactNode) {
  return <Suspense fallback={<FullPageSpinner />}>{node}</Suspense>;
}

/** Redirects unauthenticated visitors to login, preserving the target URL. */
function RequireAuth() {
  const { user, initialized } = useAuthStore();
  if (!initialized) return <FullPageSpinner />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return <Outlet />;
}

/** Route-level RBAC guard. */
function RequirePermission({ permission }: { permission: Permission }) {
  const { can } = usePermissions();
  if (!can(permission)) return <Navigate to="/" replace />;
  return <Outlet />;
}

function RedirectIfAuthed() {
  const { user, initialized } = useAuthStore();
  if (!initialized) return <FullPageSpinner />;
  if (user) return <Navigate to="/" replace />;
  return <Outlet />;
}

export const router = createBrowserRouter([
  {
    element: <RedirectIfAuthed />,
    children: [
      {
        element: <AuthLayout />,
        children: [
          { path: '/login', element: suspense(<LoginPage />) },
          { path: '/register', element: suspense(<RegisterPage />) },
          { path: '/forgot-password', element: suspense(<ForgotPasswordPage />) },
        ],
      },
    ],
  },
  // Verification is reachable while signed in but outside the dashboard shell.
  { path: '/verify-email', element: suspense(<VerifyEmailPage />) },
  {
    element: <RequireAuth />,
    children: [
      {
        element: <DashboardLayout />,
        children: [
          { path: '/', element: suspense(<DashboardPage />) },
          { path: '/employees', element: suspense(<EmployeeListPage />) },
          { path: '/employees/:id', element: suspense(<EmployeeDetailPage />) },
          {
            element: <RequirePermission permission={PERMISSIONS.DEPARTMENT_MANAGE} />,
            children: [{ path: '/departments', element: suspense(<DepartmentsPage />) }],
          },
          { path: '/attendance', element: suspense(<AttendancePage />) },
          {
            element: <RequirePermission permission={PERMISSIONS.ATTENDANCE_REPORT} />,
            children: [{ path: '/attendance/reports', element: suspense(<AttendanceReportPage />) }],
          },
          { path: '/leave', element: suspense(<LeavePage />) },
          { path: '/leave/calendar', element: suspense(<TeamCalendarPage />) },
          { path: '/contracts', element: suspense(<ContractListPage />) },
          { path: '/contracts/:id', element: suspense(<ContractDetailPage />) },
          { path: '/assistant', element: suspense(<AiAssistantPage />) },
          {
            element: <RequirePermission permission={PERMISSIONS.ANALYTICS_VIEW_TEAM} />,
            children: [{ path: '/analytics', element: suspense(<AnalyticsPage />) }],
          },
          {
            element: <RequirePermission permission={PERMISSIONS.AUDIT_READ} />,
            children: [{ path: '/audit', element: suspense(<AuditLogPage />) }],
          },
          { path: '/notifications', element: suspense(<NotificationsPage />) },
          { path: '/settings', element: suspense(<SettingsPage />) },
          { path: '*', element: suspense(<NotFoundPage />) },
        ],
      },
    ],
  },
]);
