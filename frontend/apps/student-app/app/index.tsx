import { Redirect } from 'expo-router';
import { useEffect } from 'react';

import { PrivacyConsentScreen } from '@/src/features/session-flow';
import { hasActivePrivacyConsent } from '@/src/features/session-flow/model/store';
import { preloadMainPageAssets } from '@/src/widgets/mainpage';

export default function HomeScreen() {
  useEffect(() => {
    void preloadMainPageAssets();
  }, []);

  if (hasActivePrivacyConsent()) {
    return <Redirect href="/age" />;
  }

  return <PrivacyConsentScreen />;
}
