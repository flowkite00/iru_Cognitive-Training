import { Navigate, Outlet, useNavigate, useParams } from '@tanstack/react-router';
import { Suspense, lazy, useEffect } from 'react';
import type { ReactNode } from 'react';

import { useAuthSessionStore } from '@/features/auth';
import type { AuthMode, AuthSession } from '@/features/auth';
import { AuthPage } from '@/pages/auth';
import type { AreaId } from '@/entities/statistics';
import type { StatisticsTabId } from '@/widgets/statistics-dashboard';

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

const areaIds = [
  'attention',
  'memory',
  'language',
  'problem-solving',
] as const satisfies readonly AreaId[];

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
  const session = useAuthSessionStore((state) => state.session);

  if (!session) {
    return <Navigate to="/login" />;
  }

  return <Navigate to="/children" />;
}

type StatisticsRouteProps = {
  isChildListRoute?: boolean;
  tabId?: StatisticsTabId;
};

export function StatisticsRoute({
  isChildListRoute = false,
  tabId = 'overall',
}: StatisticsRouteProps) {
  const logout = useAuthSessionStore((state) => state.logout);
  const session = useAuthSessionStore((state) => state.session);
  const navigate = useNavigate();
  const params = useParams({ strict: false }) as {
    areaId?: string;
    childId?: string;
  };

  if (!session) {
    return <Navigate to="/login" />;
  }

  const childId = params.childId ?? null;
  const areaId = parseAreaId(params.areaId);

  const handleOpenChildList = () => {
    void navigate({ to: '/children' });
  };

  const handleOpenDashboard = (nextChildId: string) => {
    void navigate({
      params: { childId: nextChildId },
      to: '/dashboard/$childId',
    });
  };

  const handleStatisticsTabChange = (
    nextTabId: StatisticsTabId,
    nextChildId: string | null,
  ) => {
    if (!nextChildId) {
      return;
    }

    navigateToDashboardTab(navigate, nextChildId, nextTabId);
  };

  const handleAreaChange = (nextAreaId: AreaId, nextChildId: string | null) => {
    if (!nextChildId) {
      return;
    }

    void navigate({
      params: { areaId: nextAreaId, childId: nextChildId },
      to: '/dashboard/$childId/cumulative/$areaId',
    });
  };

  return (
    <RouteSuspense>
      <OverallStatisticsPage
        initialAreaId={areaId}
        initialChildId={childId}
        initialStatisticsTab={tabId}
        isChildListRoute={isChildListRoute}
        onAreaChange={handleAreaChange}
        onBackToLogin={logout}
        onOpenChildList={handleOpenChildList}
        onOpenDashboard={handleOpenDashboard}
        onStatisticsTabChange={handleStatisticsTabChange}
        profileName={session.user.loginId}
      />
    </RouteSuspense>
  );
}

export function ChildrenRoute() {
  return <StatisticsRoute isChildListRoute />;
}

export function DashboardRoute() {
  return <StatisticsRoute tabId="overall" />;
}

export function DashboardRecordsRoute() {
  return <StatisticsRoute tabId="records" />;
}

export function DashboardScheduleRoute() {
  return <StatisticsRoute tabId="next-difficulty" />;
}

export function DashboardLatestRoundRoute() {
  return <StatisticsRoute tabId="latest-round" />;
}

export function DashboardCumulativeRoute() {
  return <StatisticsRoute tabId="cumulative" />;
}

type AuthRouteProps = {
  mode: AuthMode;
};

export function AuthRoute({ mode }: AuthRouteProps) {
  const authenticate = useAuthSessionStore((state) => state.authenticate);
  const session = useAuthSessionStore((state) => state.session);
  const navigate = useNavigate();

  if (session) {
    return <Navigate to="/children" />;
  }

  const handleAuthenticated = (nextSession: AuthSession) => {
    authenticate(nextSession);
    void navigate({ to: '/children' });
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

type NavigateFunction = ReturnType<typeof useNavigate>;

function navigateToDashboardTab(
  navigate: NavigateFunction,
  childId: string,
  tabId: StatisticsTabId,
) {
  switch (tabId) {
    case 'records':
      void navigate({ params: { childId }, to: '/dashboard/$childId/records' });
      return;
    case 'next-difficulty':
      void navigate({ params: { childId }, to: '/dashboard/$childId/schedule' });
      return;
    case 'latest-round':
      void navigate({ params: { childId }, to: '/dashboard/$childId/latest-round' });
      return;
    case 'cumulative':
      void navigate({ params: { childId }, to: '/dashboard/$childId/cumulative' });
      return;
    case 'overall':
    default:
      void navigate({ params: { childId }, to: '/dashboard/$childId' });
  }
}

function parseAreaId(value: string | undefined): AreaId | null {
  return areaIds.find((areaId) => areaId === value) ?? null;
}
