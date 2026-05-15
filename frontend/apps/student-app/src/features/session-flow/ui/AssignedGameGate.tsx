import { router, usePathname } from 'expo-router';
import { PropsWithChildren, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { TrainingAreaId, TrainingGameId } from '@/src/entities/training-game';
import { AssetLoadingOverlay } from '@/src/shared/ui';

import { reconcileActiveTrainingSession } from '../model/activeTrainingSessionGuard';
import { preloadTrainingGameAssets } from '../model/preloadTrainingGameAssets';
import {
  getAssignedTrainingGame,
  useSessionFlowStore,
} from '../model/store';

const MAIN_ROUTE = '/main';
const FACE_CHECK_ROUTE = '/face-check';

type AssignedGameGateProps = PropsWithChildren<{
  areaId: TrainingAreaId;
  gameId: TrainingGameId;
}>;

export function AssignedGameGate({
  areaId,
  children,
  gameId,
}: AssignedGameGateProps) {
  const pathname = usePathname();
  const flowState = useSessionFlowStore(state => state.trainingFlow);
  const faceRecognitionResult = useSessionFlowStore(state => state.faceRecognitionResult);
  const childId = useSessionFlowStore(state => state.ageSession?.childId ?? null);
  const trainingAssignmentId = useSessionFlowStore(
    state => state.ageSession?.trainingAssignmentId ?? null,
  );
  const trainingSessionId = flowState?.trainingSessionId ?? null;
  const assignedGame = getAssignedTrainingGame(areaId);
  const canRenderGame = !!flowState && assignedGame?.id === gameId;
  const backendSessionKey = canRenderGame && childId && trainingSessionId
    ? `${childId}:${trainingSessionId}:${areaId}:${gameId}`
    : null;
  const assetKey = canRenderGame ? `${areaId}:${gameId}` : null;
  const requiresFaceRecognition =
    flowState != null && flowState.completedAt == null && faceRecognitionResult == null;
  const [readyAssetKey, setReadyAssetKey] = useState<string | null>(null);
  const [readyBackendSessionKey, setReadyBackendSessionKey] = useState<string | null>(null);
  const areGameAssetsReady = assetKey != null && readyAssetKey === assetKey;
  const isBackendSessionReady =
    backendSessionKey != null && readyBackendSessionKey === backendSessionKey;

  useEffect(() => {
    if (!flowState) {
      router.replace(MAIN_ROUTE);
      return;
    }

    if (assignedGame && assignedGame.id !== gameId) {
      router.replace(assignedGame.route);
      return;
    }

    if (requiresFaceRecognition) {
      router.replace({
        pathname: FACE_CHECK_ROUTE,
        params: { returnTo: assignedGame?.route ?? pathname },
      });
    }
  }, [assignedGame, flowState, gameId, pathname, requiresFaceRecognition]);

  useEffect(() => {
    let isMounted = true;

    if (!backendSessionKey || !childId || !trainingSessionId) {
      return () => {
        isMounted = false;
      };
    }

    reconcileActiveTrainingSession({
      childId,
      expectedTrainingAssignmentId: trainingAssignmentId,
      expectedTrainingSessionId: trainingSessionId,
    })
      .then((result) => {
        if (!isMounted) {
          return;
        }

        if (result.status === 'missing') {
          router.replace('/session');
          return;
        }

        if (result.status === 'replaced') {
          router.replace(MAIN_ROUTE);
          return;
        }

        setReadyBackendSessionKey(backendSessionKey);
      })
      .catch((error) => {
        console.warn('[student-app] failed to validate game gate active training session', error);

        if (isMounted) {
          router.replace('/session');
        }
      });

    return () => {
      isMounted = false;
    };
  }, [backendSessionKey, childId, trainingAssignmentId, trainingSessionId]);

  useEffect(() => {
    let isMounted = true;

    if (!assetKey || !canRenderGame) {
      return () => {
        isMounted = false;
      };
    }

    preloadTrainingGameAssets(areaId, gameId).then((preloaded) => {
      if (!isMounted) {
        return;
      }

      if (!preloaded) {
        console.warn('[student-app] continuing after assigned game asset preload failed', {
          areaId,
          gameId,
        });
      }

      setReadyAssetKey(assetKey);
    }).catch((error: unknown) => {
      console.warn('[student-app] failed to preload assigned game assets before render', {
        areaId,
        error,
        gameId,
      });

      if (isMounted) {
        setReadyAssetKey(assetKey);
      }
    });

    return () => {
      isMounted = false;
    };
  }, [areaId, assetKey, canRenderGame, gameId]);

  if (requiresFaceRecognition || !canRenderGame) {
    return null;
  }

  if (!isBackendSessionReady || !areGameAssetsReady) {
    return (
      <View style={styles.loadingScreen}>
        <AssetLoadingOverlay message="게임을 준비하고 있어요. 잠시만 기다려 주세요" />
      </View>
    );
  }

  return <>{children}</>;
}

const styles = StyleSheet.create({
  loadingScreen: {
    flex: 1,
  },
});
