import { PrivacyPage } from './pages/privacy/PrivacyPage';
import { OverallStatisticsPage } from './pages/statistics/OverallStatisticsPage';

function App() {
  if (window.location.pathname === '/privacy') {
    return <PrivacyPage />;
  }

  return <OverallStatisticsPage />;
}

export default App;
