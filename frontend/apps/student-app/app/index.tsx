import { Redirect } from 'expo-router';
import type { Href } from 'expo-router';
import { useEffect, useState } from 'react';

import { PrivacyConsentScreen } from '@/src/features/session-flow';
import { getActiveTrainingSession } from '@/src/features/session-flow/api';
import {
  clearLearningSessionSelection,
  completeBackendTrainingSession,
  completeRecoveredTrainingFlow,
  getAgeSession,
  getTrainingFlowState,
  hasCompletedAllBackendSessionGames,
  hasCompletedAllTrainingFlowGames,
  hasActivePrivacyConsent,
  saveLearningSessionSelection,
} from '@/src/features/session-flow/model/store';

const REWARD_STAMP_ROUTE = {
  params: { mode: 'stamp' },
  pathname: '/reward',
} as const;
const TRAINING_ENTRY_ROUTE = '/reward' as Href;

export default function HomeScreen() {
  if (hasActivePrivacyConsent()) {
    return <StartupRecoveryScreen />;
  }

  return <PrivacyConsentScreen />;
}

function StartupRecoveryScreen() {
  const [nextRoute, setNextRoute] = useState<Href | null>(null);

  useEffect(() => {
    let isCancelled = false;

    const recoverSession = async () => {
      const ageSession = getAgeSession();
      const localTrainingFlow = getTrainingFlowState();

      if (!ageSession?.childId) {
        setNextRoute(resolveLocalRoute(localTrainingFlow));
        return;
      }

      try {
        const activeSession = await getActiveTrainingSession(ageSession.childId);

        if (isCancelled) {
          return;
        }

        if (activeSession) {
          const startedAt = localTrainingFlow?.trainingSessionId === activeSession.trainingSessionId
            ? localTrainingFlow.startedAt
            : null;
          saveLearningSessionSelection('A', activeSession, { startedAt });

          if (hasCompletedAllBackendSessionGames(activeSession)) {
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
  }, []);

  if (nextRoute == null) {
    return null;
  }

  return <Redirect href={nextRoute} />;
}

function resolveLocalRoute(
  trainingFlow: ReturnType<typeof getTrainingFlowState>,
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
