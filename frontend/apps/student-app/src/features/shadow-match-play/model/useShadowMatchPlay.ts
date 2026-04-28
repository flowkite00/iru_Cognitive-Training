import { useMemo, useState } from 'react';

import {
  SHADOW_MATCH_LEVEL1,
  SHADOW_MATCH_LEVEL2,
  SHADOW_MATCH_LEVEL4,
  type ShadowMatchLevel,
  type ShadowMatchOption,
} from './level1';

type ShadowMatchPhase = 'intro' | 'playing' | 'done';

export type UseShadowMatchPlayResult = {
  currentLevel: ShadowMatchLevel;
  currentProblemNumber: number;
  handleOptionPress: (optionId: ShadowMatchOption['id']) => void;
  phase: ShadowMatchPhase;
  remainingCount: number;
  restart: () => void;
  selectedOptionId: ShadowMatchOption['id'] | null;
  startGame: () => void;
  totalProblemCount: number;
};

export function useShadowMatchPlay(): UseShadowMatchPlayResult {
  const sequence = useMemo<ShadowMatchLevel[]>(
    () => [SHADOW_MATCH_LEVEL1, SHADOW_MATCH_LEVEL2, SHADOW_MATCH_LEVEL4],
    [],
  );
  const totalProblemCount = sequence.length;
  const [phase, setPhase] = useState<ShadowMatchPhase>('intro');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedOptionId, setSelectedOptionId] = useState<ShadowMatchOption['id'] | null>(null);

  const currentLevel = sequence[currentIndex] ?? SHADOW_MATCH_LEVEL1;

  const remainingCount = totalProblemCount - currentIndex;

  const startGame = () => {
    setCurrentIndex(0);
    setSelectedOptionId(null);
    setPhase('playing');
  };

  const restart = () => {
    setCurrentIndex(0);
    setSelectedOptionId(null);
    setPhase('intro');
  };

  const handleOptionPress = (optionId: ShadowMatchOption['id']) => {
    if (phase !== 'playing') {
      return;
    }

    setSelectedOptionId(optionId);

    if (currentIndex >= totalProblemCount - 1) {
      setPhase('done');
      setSelectedOptionId(null);
      return;
    }

    setCurrentIndex((current) => current + 1);
    setSelectedOptionId(null);
  };

  return {
    currentLevel,
    currentProblemNumber: currentIndex + 1,
    handleOptionPress,
    phase,
    remainingCount,
    restart,
    selectedOptionId,
    startGame,
    totalProblemCount,
  };
}
