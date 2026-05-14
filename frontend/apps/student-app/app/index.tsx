import { Redirect } from 'expo-router';
import type { Href } from 'expo-router';
import { useEffect, useState } from 'react';

import { PrivacyConsentScreen } from '@/src/features/session-flow';
import { getActiveTrainingSession } from '@/src/features/session-flow/api';
import { flushPendingAttentionUploads } from '@/src/features/session-flow/model/attentionUploadQueue';
import { preloadAssignedTrainingGameAssets } from '@/src/features/session-flow/model/preloadTrainingGameAssets';
import { isSerialCodeExecutionModeMatched } from '@/src/features/session-flow/model/serialCode';
import {
  clearLearningSessionSelection,
  clearSessionFlow,
  completeBackendTrainingSession,
  completeRecoveredTrainingFlow,
  enqueueStoredAttentionUploadPayload,
  hasCompletedAllBackendSessionGames,
  hasCompletedAllTrainingFlowGames,
  PRIVACY_CONSENT_VERSION,
  saveLearningSessionSelection,
  type TrainingFlowState,
  useSessionFlowStore,
} from '@/src/features/session-flow/model/store';

const REWARD_STAMP_ROUTE = {
  params: { mode: 'stamp' },
  pathname: '/reward',
} as const;
const TRAINING_ENTRY_ROUTE = '/reward' as Href;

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
  const trainingAssignmentId = ageSession?.trainingAssignmentId ?? null;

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

      if (!childId) {
        setNextRoute(resolveLocalRoute(localTrainingFlow));
        return;
      }

      try {
        const activeSession = await getActiveTrainingSession(childId);

        if (isCancelled) {
          return;
        }

        const matchingActiveSession =
          activeSession &&
          (
            trainingAssignmentId == null ||
            activeSession.trainingAssignmentId === trainingAssignmentId
          )
            ? activeSession
            : null;

        if (matchingActiveSession) {
          const startedAt = localTrainingFlow?.trainingSessionId === matchingActiveSession.trainingSessionId
            ? localTrainingFlow.startedAt
            : null;
          saveLearningSessionSelection('A', matchingActiveSession, { startedAt });
          void preloadAssignedTrainingGameAssets(matchingActiveSession.games);

          if (hasCompletedAllBackendSessionGames(matchingActiveSession)) {
            try {
              await completeBackendTrainingSession({ totalDurationSeconds: null });
              completeRecoveredTrainingFlow();

              if (!isCancelled) {
                setNextRoute(REWARD_STAMP_ROUTE);
              }
            } catch (error) {
              console.warn('[student-app] failed to complete recovered training session', error);

              if (!isCancelled) {
                setNextRoute('/complete');
              }
            }
            return;
          }

          setNextRoute('/main');
          return;
        }

        if (hasCompletedAllTrainingFlowGames(localTrainingFlow)) {
          completeRecoveredTrainingFlow();
          setNextRoute(REWARD_STAMP_ROUTE);
          return;
        }

        if (localTrainingFlow?.completedAt) {
          setNextRoute('/complete');
          return;
        }

        if (localTrainingFlow) {
          clearLearningSessionSelection();
        }

        setNextRoute(TRAINING_ENTRY_ROUTE);
      } catch (error) {
        console.warn('[student-app] failed to recover active training session', error);

        if (!isCancelled) {
          setNextRoute(resolveLocalRoute(localTrainingFlow, TRAINING_ENTRY_ROUTE));
        }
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
    trainingAssignmentId,
  ]);

  if (nextRoute == null) {
    return null;
  }

  return <Redirect href={nextRoute} />;
}

function resolveLocalRoute(
  trainingFlow: TrainingFlowState | null,
  fallbackRoute: Href = '/age',
): Href {
  if (trainingFlow?.completedAt) {
    return '/complete';
  }

  if (trainingFlow) {
    return '/main';
  }

  return fallbackRoute;
}
