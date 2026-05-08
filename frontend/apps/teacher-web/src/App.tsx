import { DataDeletionPage, PrivacyPolicyPage } from './pages/privacy';
import { OverallStatisticsPage } from './pages/statistics/OverallStatisticsPage';

const normalizePath = (path: string): string => {
  const normalized = path.replace(/\/+$/, '');
  return normalized === '' ? '/' : normalized;
};

function App() {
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

  return <OverallStatisticsPage />;
}

export default App;
