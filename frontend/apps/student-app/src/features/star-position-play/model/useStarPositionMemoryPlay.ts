import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import blueStarImage from '@/assets/images/star-position/blue-star.png';
import greenStarImage from '@/assets/images/star-position/green-star.png';
import purpleStarImage from '@/assets/images/star-position/purple-star.png';
import redStarImage from '@/assets/images/star-position/red-star.png';
import yellowStarImage from '@/assets/images/star-position/yellow-star.png';

import type { Level, Phase, RoundCue, RoundState } from './types';

const LEVEL_CONFIGS: Record<
  Level,
  {
    distractorCount: number;
    flashMs: number;
    roundCount: number;
    slotCount: number;
  }
> = {
  1: { distractorCount: 0, flashMs: 2000, roundCount: 12, slotCount: 3 },
  2: { distractorCount: 1, flashMs: 2000, roundCount: 9, slotCount: 3 },
  3: { distractorCount: 0, flashMs: 1800, roundCount: 8, slotCount: 4 },
  4: { distractorCount: 1, flashMs: 1500, roundCount: 7, slotCount: 4 },
  5: { distractorCount: 1, flashMs: 1200, roundCount: 6, slotCount: 5 },
};

const STAR_IMAGES = [
  redStarImage,
  yellowStarImage,
  greenStarImage,
  blueStarImage,
  purpleStarImage,
] as const;


const SESSION_TOTAL_MS = 180_000;
const CUE_GAP_MS = 260;
const RESULT_DELAY_MS = 900;

export type UseStarPositionMemoryPlayResult = {
  guideText: string;
  handleRestart: () => void;
  handleSlotPress: (slotIndex: number) => void;
  highlightedSlotIndex: number | null;
  phase: Phase;
  round: RoundState;
  roundOutcome: 'failed' | 'success' | null;
  sessionEnded: boolean;
  slotIndices: number[];
  startGame: () => void;
  visibleCue: RoundCue | null;
};

export function useStarPositionMemoryPlay(): UseStarPositionMemoryPlayResult {
  const level: Level = 1;
  const [sessionRemainingMs, setSessionRemainingMs] = useState(SESSION_TOTAL_MS);
  const [roundNumber, setRoundNumber] = useState(1);
  const [phase, setPhase] = useState<Phase>('intro');
  const [round, setRound] = useState<RoundState>(() => createRound(1, createSeed()));
  const [memorizeStep, setMemorizeStep] = useState(0);
  const [selectedSlotIndices, setSelectedSlotIndices] = useState<number[]>([]);
  const [mistakeCount, setMistakeCount] = useState(0);
  const [roundOutcome, setRoundOutcome] = useState<'failed' | 'success' | null>(null);
  const [highlightedSlotIndex, setHighlightedSlotIndex] = useState<number | null>(null);

  const highlightTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const nextRoundTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const roundSettledRef = useRef(false);
  const roundStartedAtRef = useRef(0);
  const selectedSlotIndicesRef = useRef<number[]>([]);
  const mistakeCountRef = useRef(0);
  const sessionRemainingRef = useRef(SESSION_TOTAL_MS);

  const levelConfig = LEVEL_CONFIGS[level];
  const slotIndices = useMemo(
    () => Array.from({ length: levelConfig.slotCount }, (_, index) => index),
    [levelConfig.slotCount],
  );
  const sessionEnded = sessionRemainingMs <= 0;
  const guideText =
    phase === 'memorize' ? '별 위치를 기억해보아요' : '이제 별이 반짝인 순서대로 별을 눌러보아요';
  const visibleCue = useMemo(() => {
    if (phase !== 'memorize' || sessionEnded || memorizeStep % 2 === 1) {
      return null;
    }

    return round.cues[Math.floor(memorizeStep / 2)] ?? null;
  }, [memorizeStep, phase, round.cues, sessionEnded]);

  useEffect(() => {
    selectedSlotIndicesRef.current = selectedSlotIndices;
  }, [selectedSlotIndices]);

  useEffect(() => {
    mistakeCountRef.current = mistakeCount;
  }, [mistakeCount]);

  useEffect(() => {
    sessionRemainingRef.current = sessionRemainingMs;
  }, [sessionRemainingMs]);

  useEffect(() => {
    roundStartedAtRef.current = Date.now();
  }, []);

  const clearTimers = useCallback(() => {
    if (nextRoundTimeoutRef.current) {
      clearTimeout(nextRoundTimeoutRef.current);
      nextRoundTimeoutRef.current = null;
    }

    if (highlightTimeoutRef.current) {
      clearTimeout(highlightTimeoutRef.current);
      highlightTimeoutRef.current = null;
    }
  }, []);

  useEffect(() => clearTimers, [clearTimers]);

  const prepareRound = useCallback(
    (nextLevel: Level) => {
      clearTimers();

      const nextRound = createRound(nextLevel, createSeed());

      roundSettledRef.current = false;
      roundStartedAtRef.current = Date.now();
      setRound(nextRound);
      setPhase('memorize');
      setMemorizeStep(0);
      setSelectedSlotIndices([]);
      setMistakeCount(0);
      setRoundOutcome(null);
      setHighlightedSlotIndex(null);
    },
    [clearTimers],
  );

  const resetSession = useCallback(
    (nextLevel: Level) => {
      setSessionRemainingMs(SESSION_TOTAL_MS);
      setRoundNumber(1);
      prepareRound(nextLevel);
    },
    [prepareRound],
  );

  const completeRound = useCallback(
    (outcome: 'failed' | 'success') => {
      if (roundSettledRef.current) {
        return;
      }

      roundSettledRef.current = true;
      setRoundOutcome(outcome);

      const elapsedMs = Date.now() - roundStartedAtRef.current;
      const nextRoundDelayMs = Math.max(getRoundTotalMs(level) - elapsedMs, RESULT_DELAY_MS);

      nextRoundTimeoutRef.current = setTimeout(() => {
        if (roundNumber >= LEVEL_CONFIGS[level].roundCount) {
          setSessionRemainingMs(0);
          return;
        }

        if (sessionRemainingRef.current <= 0) {
          return;
        }

        setRoundNumber((current) => current + 1);
        prepareRound(level);
      }, nextRoundDelayMs);
    },
    [level, prepareRound, roundNumber],
  );

  const handleRestart = () => {
    resetSession(level);
  };

  const handleSlotPress = (slotIndex: number) => {
    if (phase !== 'recall' || roundOutcome || sessionEnded) {
      return;
    }

    if (highlightTimeoutRef.current) {
      clearTimeout(highlightTimeoutRef.current);
    }

    setHighlightedSlotIndex(slotIndex);
    highlightTimeoutRef.current = setTimeout(() => {
      setHighlightedSlotIndex(null);
    }, 1000);

    const nextIndex = selectedSlotIndicesRef.current.length;
    const expectedSlotIndex = round.targetSlotIndices[nextIndex];
    const nextSelections = [...selectedSlotIndicesRef.current, slotIndex];

    selectedSlotIndicesRef.current = nextSelections;

    if (slotIndex === expectedSlotIndex) {
      setSelectedSlotIndices(nextSelections);

      if (nextSelections.length === round.targetSlotIndices.length) {
        completeRound(mistakeCountRef.current === 0 ? 'success' : 'failed');
      }

      return;
    }

    setMistakeCount((current) => current + 1);
  };

  useEffect(() => {
    if (phase === 'intro' || sessionEnded) {
      clearTimers();
      return;
    }

    const interval = setInterval(() => {
      setSessionRemainingMs((current) => Math.max(current - 1000, 0));
    }, 1000);

    return () => clearInterval(interval);
  }, [clearTimers, phase, sessionEnded]);

  useEffect(() => {
    if (phase !== 'memorize' || sessionEnded) {
      return;
    }

    const totalCueSteps = round.cues.length * 2;

    if (memorizeStep >= totalCueSteps) {
      const transitionTimeout = setTimeout(() => {
        setPhase('recall');
      }, CUE_GAP_MS);

      return () => clearTimeout(transitionTimeout);
    }

    const stepDuration = memorizeStep % 2 === 0 ? levelConfig.flashMs : CUE_GAP_MS;
    const stepTimeout = setTimeout(() => {
      setMemorizeStep((current) => current + 1);
    }, stepDuration);

    return () => clearTimeout(stepTimeout);
  }, [levelConfig.flashMs, memorizeStep, phase, round.cues.length, sessionEnded]);

  useEffect(() => {
    if (phase !== 'recall' || roundOutcome || sessionEnded) {
      return;
    }

    const recallMs = getRecallMs(level, round.cues.length);
    const recallTimeout = setTimeout(() => {
      completeRound('failed');
    }, recallMs);

    return () => clearTimeout(recallTimeout);
  }, [completeRound, level, phase, round.cues.length, round.id, roundOutcome, sessionEnded]);


  return {
    guideText,
    handleRestart,
    handleSlotPress,
    highlightedSlotIndex,
    phase,
    round,
    roundOutcome,
    sessionEnded,
    slotIndices,
    startGame: handleRestart,
    visibleCue,
  };
}

function createRound(level: Level, seed: number): RoundState {
  const { distractorCount, slotCount } = LEVEL_CONFIGS[level];
  const baseSlotIndices = Array.from({ length: slotCount }, (_, index) => index);
  const targetSlotIndices = shuffle(baseSlotIndices, seed);
  const starImage = STAR_IMAGES[seed % STAR_IMAGES.length];

  const cues: RoundCue[] = targetSlotIndices.map((slotIndex, index) => ({
    id: `target-${seed}-${index}`,
    slotIndex,
    type: 'target',
  }));

  const distractorSlots = shuffle(baseSlotIndices, seed + 41).slice(0, distractorCount);

  distractorSlots.forEach((slotIndex, index) => {
    const insertIndex = Math.min(
      cues.length,
      1 + ((seed + index * 17) % Math.max(cues.length - 1, 1)),
    );

    cues.splice(insertIndex, 0, {
      id: `distractor-${seed}-${index}`,
      slotIndex,
      type: 'distractor',
    });
  });

  return {
    cues,
    id: `round-${seed}`,
    starImage,
    targetSlotIndices,
  };
}

function getRoundTotalMs(level: Level) {
  return SESSION_TOTAL_MS / LEVEL_CONFIGS[level].roundCount;
}

function getMemorizeMs(level: Level, cueCount: number) {
  return cueCount * (LEVEL_CONFIGS[level].flashMs + CUE_GAP_MS) + CUE_GAP_MS;
}

function getRecallMs(level: Level, cueCount: number) {
  return Math.max(getRoundTotalMs(level) - getMemorizeMs(level, cueCount) - RESULT_DELAY_MS, 1000);
}

function shuffle<T>(items: readonly T[], seed: number): T[] {
  const result = [...items];
  let currentSeed = seed;

  for (let index = result.length - 1; index > 0; index -= 1) {
    currentSeed = (currentSeed * 9301 + 49297) % 233280;
    const randomIndex = Math.floor((currentSeed / 233280) * (index + 1));
    const temp = result[index];
    result[index] = result[randomIndex];
    result[randomIndex] = temp;
  }

  return result;
}

function createSeed() {
  return Date.now() + Math.floor(Math.random() * 1000);
}
