import { Redirect } from 'expo-router';

import { AgeEntryScreen } from '@/src/features/session-flow';
import {
  PRIVACY_CONSENT_VERSION,
  useSessionFlowStore,
} from '@/src/features/session-flow/model/store';

export default function AgeScreen() {
  const hasActiveConsent = useSessionFlowStore(
    state => state.privacyConsent?.version === PRIVACY_CONSENT_VERSION,
  );

  if (!hasActiveConsent) {
    return <Redirect href="/" />;
  }

  return <AgeEntryScreen />;
}
