import {
  createRootRoute,
  createRoute,
  createRouter,
} from '@tanstack/react-router';

import {
  DataDeletionRoute,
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
