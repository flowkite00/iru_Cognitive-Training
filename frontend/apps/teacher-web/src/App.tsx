import { useState } from 'react';

import type { AuthSession } from '@/features/auth';

import { AuthPage } from './pages/auth/AuthPage';
import { DataDeletionPage, PrivacyPolicyPage } from './pages/privacy';
import { OverallStatisticsPage } from './pages/statistics/OverallStatisticsPage';

const normalizePath = (path: string): string => {
  const normalized = path.replace(/\/+$/, '');
  return normalized === '' ? '/' : normalized;
};

function App() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const currentPath = normalizePath(window.location.pathname);

  if (currentPath === '/privacy') {
    return <PrivacyPolicyPage />;
  }

  if (
    currentPath === '/privacy/data-delete' ||
    currentPath === '/privacy/data-deletion'
  ) {
    return <DataDeletionPage />;
  }

  if (!session) {
    return <AuthPage onAuthenticated={setSession} />;
  }

  return <OverallStatisticsPage onBackToLogin={() => setSession(null)} />;
}

export default App;
