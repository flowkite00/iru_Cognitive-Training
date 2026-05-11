import { Outlet } from '@tanstack/react-router';
import { Suspense, lazy } from 'react';
import type { ReactNode } from 'react';

import { useAuthSessionStore } from '@/features/auth';
import { AuthPage } from '@/pages/auth';

const DataDeletionPage = lazy(() =>
  import('@/pages/privacy').then((module) => ({ default: module.DataDeletionPage })),
);
const OverallStatisticsPage = lazy(() =>
  import('@/pages/statistics').then((module) => ({
    default: module.OverallStatisticsPage,
  })),
);
const PrivacyPolicyPage = lazy(() =>
  import('@/pages/privacy').then((module) => ({ default: module.PrivacyPolicyPage })),
);

function RouteFallback() {
  return (
    <div aria-busy="true" role="status">
      로딩 중...
    </div>
  );
}

function RouteSuspense({ children }: { children: ReactNode }) {
  return <Suspense fallback={<RouteFallback />}>{children}</Suspense>;
}

export function RootRoute() {
  return <Outlet />;
}

export function TeacherHomeRoute() {
  const authenticate = useAuthSessionStore((state) => state.authenticate);
  const logout = useAuthSessionStore((state) => state.logout);
  const session = useAuthSessionStore((state) => state.session);

  if (!session) {
    return <AuthPage onAuthenticated={authenticate} />;
  }

  return (
    <RouteSuspense>
      <OverallStatisticsPage onBackToLogin={logout} profileName={session.user.loginId} />
    </RouteSuspense>
  );
}

export function PrivacyRoute() {
  return (
    <RouteSuspense>
      <PrivacyPolicyPage />
    </RouteSuspense>
  );
}

export function DataDeletionRoute() {
  return (
    <RouteSuspense>
      <DataDeletionPage />
    </RouteSuspense>
  );
}
