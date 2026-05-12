import { Redirect } from 'expo-router';

import { PrivacyConsentScreen } from '@/src/features/session-flow';
import {
  getTrainingFlowState,
  hasActivePrivacyConsent,
} from '@/src/features/session-flow/model/store';

export default function HomeScreen() {
  if (hasActivePrivacyConsent()) {
    const trainingFlow = getTrainingFlowState();

    if (trainingFlow?.completedAt) {
      return <Redirect href="/complete" />;
    }

    if (trainingFlow) {
      return <Redirect href="/main" />;
    }

    return <Redirect href="/age" />;
  }

  return <PrivacyConsentScreen />;
}
