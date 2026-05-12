import { Redirect } from 'expo-router';

import { PrivacyConsentScreen } from '@/src/features/session-flow';
import { hasActivePrivacyConsent } from '@/src/features/session-flow/model/store';

export default function HomeScreen() {
  if (hasActivePrivacyConsent()) {
    return <Redirect href="/age" />;
  }

  return <PrivacyConsentScreen />;
}
