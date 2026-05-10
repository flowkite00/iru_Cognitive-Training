import { useState } from 'react';

import type { AuthSession } from '@/features/auth';

import { AuthPage } from './pages/auth/AuthPage';
import { PrivacyPage } from './pages/privacy/PrivacyPage';
import { OverallStatisticsPage } from './pages/statistics/OverallStatisticsPage';

function App() {
  const [session, setSession] = useState<AuthSession | null>(null);

  if (window.location.pathname === '/privacy') {
    return <PrivacyPage />;
  }

  if (!session) {
    return <AuthPage onAuthenticated={setSession} />;
  }

  return <OverallStatisticsPage onBackToLogin={() => setSession(null)} />;
}

export default App;
