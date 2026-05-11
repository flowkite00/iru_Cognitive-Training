import {
  createRootRoute,
  createRoute,
  createRouter,
} from '@tanstack/react-router';

import {
  DataDeletionRoute,
  PrivacyRoute,
  RootRoute,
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
