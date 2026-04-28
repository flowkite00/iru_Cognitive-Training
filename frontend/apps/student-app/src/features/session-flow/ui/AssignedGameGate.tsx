import { router } from 'expo-router';
import { PropsWithChildren, useEffect } from 'react';

import type { TrainingAreaId, TrainingGameId } from '@/src/entities/training-game';

import {
  getAssignedTrainingGame,
  getTrainingFlowState,
} from '../model/store';

const MAIN_ROUTE = '/main';

type AssignedGameGateProps = PropsWithChildren<{
  areaId: TrainingAreaId;
  gameId: TrainingGameId;
}>;

export function AssignedGameGate({
  areaId,
  children,
  gameId,
}: AssignedGameGateProps) {
  const flowState = getTrainingFlowState();
  const assignedGame = getAssignedTrainingGame(areaId);
  const canRenderGame = !!flowState && assignedGame?.id === gameId;

  useEffect(() => {
    if (!flowState) {
      router.replace(MAIN_ROUTE);
      return;
    }

    if (assignedGame && assignedGame.id !== gameId) {
      router.replace(assignedGame.route);
    }
  }, [assignedGame, flowState, gameId]);

  if (!canRenderGame) {
    return null;
  }

  return <>{children}</>;
}
