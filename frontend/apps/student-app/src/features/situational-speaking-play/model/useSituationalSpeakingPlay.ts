import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import {
  getSituationalSpeakingProblemsByLevel,
  type SituationalSpeakingChoice,
  type SituationalSpeakingLevel,
  type SituationalSpeakingProblem,
} from './problems';

const SESSION_TOTAL_MS = 180_000;
const ROUND_COUNT = 12;
const ROUND_MS = SESSION_TOTAL_MS / ROUND_COUNT;
const SELECTED_HOLD_MS = 900;

export type UseSituationalSpeakingPlayResult = {
  choices: SituationalSpeakingChoice[];
  completeRound: (choice?: SituationalSpeakingChoice) => void;
  currentProblem: SituationalSpeakingProblem;
  phase: 'intro' | 'playing' | 'done';
  resetSession: () => void;
  selectedChoice: SituationalSpeakingChoice | null;
  selectedChoiceId: string | null;
  sessionEnded: boolean;
  startGame: () => void;
};

export function useSituationalSpeakingPlay(): UseSituationalSpeakingPlayResult {
  const level: SituationalSpeakingLevel = 1;
  const [problemSeed, setProblemSeed] = useState(() => createSeed());
  const [choiceSeed, setChoiceSeed] = useState(() => createSeed());
  const [roundIndex, setRoundIndex] = useState(0);
  const [selectedChoiceId, setSelectedChoiceId] = useState<string | null>(null);
  const [sessionEnded, setSessionEnded] = useState(false);
  const [hasStarted, setHasStarted] = useState(false);

  const roundSettledRef = useRef(false);
  const roundTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const selectedHoldTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const levelProblems = useMemo(() => getSituationalSpeakingProblemsByLevel(level), [level]);
  const sessionProblems = useMemo(
    () => shuffle(levelProblems, problemSeed).slice(0, ROUND_COUNT),
    [levelProblems, problemSeed],
  );
  const currentProblem = sessionProblems[Math.min(roundIndex, sessionProblems.length - 1)];
  const choices = useMemo(
    () => shuffle(currentProblem.choices, choiceSeed),
    [choiceSeed, currentProblem.choices],
  );
  const selectedChoice = choices.find((choice) => choice.id === selectedChoiceId) ?? null;

  const clearTimers = useCallback(() => {
    if (roundTimeoutRef.current) {
      clearTimeout(roundTimeoutRef.current);
      roundTimeoutRef.current = null;
    }

    if (selectedHoldTimeoutRef.current) {
      clearTimeout(selectedHoldTimeoutRef.current);
      selectedHoldTimeoutRef.current = null;
    }
  }, []);

  const advanceRound = useCallback(() => {
    if (roundIndex >= sessionProblems.length - 1) {
      setSessionEnded(true);
      return;
    }

    setSelectedChoiceId(null);
    setRoundIndex((current) => current + 1);
    setChoiceSeed(createSeed());
  }, [roundIndex, sessionProblems.length]);

  const completeRound = useCallback(
    (choice?: SituationalSpeakingChoice) => {
      if (!hasStarted || roundSettledRef.current || sessionEnded) {
        return;
      }

      roundSettledRef.current = true;
      clearTimers();

      if (choice) {
        setSelectedChoiceId(choice.id);
        selectedHoldTimeoutRef.current = setTimeout(advanceRound, SELECTED_HOLD_MS);
        return;
      }

      advanceRound();
    },
    [advanceRound, clearTimers, hasStarted, sessionEnded],
  );

  const startGame = useCallback(() => {
    setProblemSeed(createSeed());
    setChoiceSeed(createSeed());
    setRoundIndex(0);
    setSelectedChoiceId(null);
    setSessionEnded(false);
    setHasStarted(true);
  }, []);

  useEffect(() => {
    roundSettledRef.current = false;

    if (!hasStarted || sessionEnded) {
      clearTimers();
      return;
    }

    roundTimeoutRef.current = setTimeout(() => {
      completeRound();
    }, ROUND_MS);

    return clearTimers;
  }, [clearTimers, completeRound, currentProblem.id, hasStarted, sessionEnded]);

  const phase = !hasStarted ? 'intro' : sessionEnded ? 'done' : 'playing';

  return {
    choices,
    completeRound,
    currentProblem,
    phase,
    resetSession: startGame,
    selectedChoice,
    selectedChoiceId,
    sessionEnded,
    startGame,
  };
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
