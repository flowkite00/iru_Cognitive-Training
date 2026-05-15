import { Redirect } from 'expo-router';
import type { Href } from 'expo-router';
import { useEffect, useState } from 'react';

import { PrivacyConsentScreen } from '@/src/features/session-flow';
import { flushPendingAttentionUploads } from '@/src/features/session-flow/model/attentionUploadQueue';
import { isSerialCodeExecutionModeMatched } from '@/src/features/session-flow/model/serialCode';
import {
  clearSessionFlow,
  enqueueStoredAttentionUploadPayload,
  PRIVACY_CONSENT_VERSION,
  useSessionFlowStore,
} from '@/src/features/session-flow/model/store';

export default function HomeScreen() {
  const hasActiveConsent = useSessionFlowStore(
    state => state.privacyConsent?.version === PRIVACY_CONSENT_VERSION,
  );

  if (hasActiveConsent) {
    return <StartupRecoveryScreen />;
  }

  return <PrivacyConsentScreen />;
}

function StartupRecoveryScreen() {
  const [nextRoute, setNextRoute] = useState<Href | null>(null);
  const ageSession = useSessionFlowStore(state => state.ageSession);
  const localTrainingFlow = useSessionFlowStore(state => state.trainingFlow);
  const childId = ageSession?.childId ?? null;
  const executionMode = ageSession?.executionMode ?? null;
  const serialCode = ageSession?.serialCode ?? null;

  useEffect(() => {
    if (nextRoute != null) {
      return undefined;
    }

    let isCancelled = false;

    const recoverSession = async () => {
      enqueueStoredAttentionUploadPayload(null);
      void flushPendingAttentionUploads();

      if (
        ageSession &&
        !isSerialCodeExecutionModeMatched({
          executionMode,
          serialCode,
        })
      ) {
        clearSessionFlow();
        setNextRoute('/age');
        return;
      }

      if (childId || localTrainingFlow) {
        clearSessionFlow();
      }

      if (!isCancelled) {
        setNextRoute('/age');
      }
    };

    void recoverSession();

    return () => {
      isCancelled = true;
    };
  }, [
    ageSession,
    childId,
    executionMode,
    localTrainingFlow,
    nextRoute,
    serialCode,
  ]);

  if (nextRoute == null) {
    return null;
  }

  return <Redirect href={nextRoute} />;
}
