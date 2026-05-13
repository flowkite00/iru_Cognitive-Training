import { Navigate, Outlet, useNavigate } from '@tanstack/react-router';
import { Suspense, lazy, useEffect } from 'react';
import type { ReactNode } from 'react';

import { useAuthSessionStore } from '@/features/auth';
import type { AuthMode, AuthSession } from '@/features/auth';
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
  const isRestoring = useAuthSessionStore((state) => state.isRestoring);
  const restoreSession = useAuthSessionStore((state) => state.restoreSession);

  useEffect(() => {
    void restoreSession();
  }, [restoreSession]);

  if (isRestoring) {
    return <RouteFallback />;
  }

  return <Outlet />;
}

export function TeacherHomeRoute() {
  const logout = useAuthSessionStore((state) => state.logout);
  const session = useAuthSessionStore((state) => state.session);

  if (!session) {
    return <Navigate to="/login" />;
  }

  return (
    <RouteSuspense>
      <OverallStatisticsPage onBackToLogin={logout} profileName={session.user.loginId} />
    </RouteSuspense>
  );
}

type AuthRouteProps = {
  mode: AuthMode;
};

export function AuthRoute({ mode }: AuthRouteProps) {
  const authenticate = useAuthSessionStore((state) => state.authenticate);
  const session = useAuthSessionStore((state) => state.session);
  const navigate = useNavigate();

  if (session) {
    return <Navigate to="/" />;
  }

  const handleAuthenticated = (nextSession: AuthSession) => {
    authenticate(nextSession);
    void navigate({ to: '/' });
  };

  const handleModeChange = (nextMode: AuthMode) => {
    void navigate({ to: nextMode === 'signup' ? '/signup' : '/login' });
  };

  return (
    <AuthPage
      defaultMode={mode}
      onAuthenticated={handleAuthenticated}
      onModeChange={handleModeChange}
    />
  );
}

export function LoginRoute() {
  return <AuthRoute mode="login" />;
}

export function SignupRoute() {
  return <AuthRoute mode="signup" />;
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
