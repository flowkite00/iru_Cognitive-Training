import {
  createRootRoute,
  createRoute,
  createRouter,
} from '@tanstack/react-router';

import {
  ChildrenRoute,
  DataDeletionRoute,
  DashboardCumulativeRoute,
  DashboardLatestRoundRoute,
  DashboardRecordsRoute,
  DashboardRoute,
  DashboardScheduleRoute,
  LoginRoute,
  PrivacyRoute,
  RootRoute,
  SignupRoute,
  TeacherHomeRoute,
} from './routes';

const rootRoute = createRootRoute({
  component: RootRoute,
});

const indexRoute = createRoute({
  component: TeacherHomeRoute,
  getParentRoute: () => rootRoute,
  path: '/',
});

const childrenRoute = createRoute({
  component: ChildrenRoute,
  getParentRoute: () => rootRoute,
  path: '/children',
});

const childDetailRoute = createRoute({
  component: ChildrenRoute,
  getParentRoute: () => rootRoute,
  path: '/children/$childId',
});

const dashboardRoute = createRoute({
  component: DashboardRoute,
  getParentRoute: () => rootRoute,
  path: '/dashboard/$childId',
});

const dashboardRecordsRoute = createRoute({
  component: DashboardRecordsRoute,
  getParentRoute: () => rootRoute,
  path: '/dashboard/$childId/records',
});

const dashboardScheduleRoute = createRoute({
  component: DashboardScheduleRoute,
  getParentRoute: () => rootRoute,
  path: '/dashboard/$childId/schedule',
});

const dashboardLatestRoundRoute = createRoute({
  component: DashboardLatestRoundRoute,
  getParentRoute: () => rootRoute,
  path: '/dashboard/$childId/latest-round',
});

const dashboardCumulativeRoute = createRoute({
  component: DashboardCumulativeRoute,
  getParentRoute: () => rootRoute,
  path: '/dashboard/$childId/cumulative',
});

const dashboardCumulativeAreaRoute = createRoute({
  component: DashboardCumulativeRoute,
  getParentRoute: () => rootRoute,
  path: '/dashboard/$childId/cumulative/$areaId',
});

const loginRoute = createRoute({
  component: LoginRoute,
  getParentRoute: () => rootRoute,
  path: '/login',
});

const signupRoute = createRoute({
  component: SignupRoute,
  getParentRoute: () => rootRoute,
  path: '/signup',
});

const privacyRoute = createRoute({
  component: PrivacyRoute,
  getParentRoute: () => rootRoute,
  path: '/privacy',
});

const dataDeletionRoute = createRoute({
  component: DataDeletionRoute,
  getParentRoute: () => rootRoute,
  path: '/privacy/data-delete',
});

const legacyDataDeletionRoute = createRoute({
  component: DataDeletionRoute,
  getParentRoute: () => rootRoute,
  path: '/privacy/data-deletion',
});

const routeTree = rootRoute.addChildren([
  indexRoute,
  childrenRoute,
  childDetailRoute,
  dashboardRoute,
  dashboardRecordsRoute,
  dashboardScheduleRoute,
  dashboardLatestRoundRoute,
  dashboardCumulativeRoute,
  dashboardCumulativeAreaRoute,
  loginRoute,
  signupRoute,
  privacyRoute,
  dataDeletionRoute,
  legacyDataDeletionRoute,
]);

export const router = createRouter({ routeTree });

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}
