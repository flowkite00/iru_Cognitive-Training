import { Redirect } from 'expo-router';

import { AgeEntryScreen } from '@/src/features/session-flow';
import { hasActivePrivacyConsent } from '@/src/features/session-flow/model/store';

export default function AgeScreen() {
  if (!hasActivePrivacyConsent()) {
    return <Redirect href="/" />;
  }

  return <AgeEntryScreen />;
}
