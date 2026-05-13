import { router, usePathname } from 'expo-router';
import { PropsWithChildren, useEffect, useState } from 'react';

import type { TrainingAreaId, TrainingGameId } from '@/src/entities/training-game';

import { preloadTrainingGameAssets } from '../model/preloadTrainingGameAssets';
import {
  getFaceRecognitionResult,
  getAssignedTrainingGame,
  getTrainingFlowState,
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
  const flowState = getTrainingFlowState();
  const assignedGame = getAssignedTrainingGame(areaId);
  const canRenderGame = !!flowState && assignedGame?.id === gameId;
  const requiresFaceRecognition =
    flowState != null && flowState.completedAt == null && getFaceRecognitionResult() == null;
  const [areGameAssetsReady, setAreGameAssetsReady] = useState(false);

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

    if (!canRenderGame) {
      return () => {
        isMounted = false;
      };
    }

    preloadTrainingGameAssets(areaId, gameId).finally(() => {
      if (isMounted) {
        setAreGameAssetsReady(true);
      }
    });

    return () => {
      isMounted = false;
    };
  }, [areaId, canRenderGame, gameId]);

  if (requiresFaceRecognition || !canRenderGame || !areGameAssetsReady) {
    return null;
  }

  return <>{children}</>;
}
