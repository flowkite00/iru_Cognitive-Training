import { useEffect } from 'react';

import { AgeEntryScreen } from '@/src/features/session-flow';
import { preloadMainPageAssets } from '@/src/widgets/mainpage';

export default function HomeScreen() {
  useEffect(() => {
    void preloadMainPageAssets();
  }, []);

  return <AgeEntryScreen />;
}
