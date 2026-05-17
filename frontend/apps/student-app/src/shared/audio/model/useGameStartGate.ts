import { useCallback, useEffect, useRef, useState } from 'react';

import gameStartAnnouncementAudio from '@/assets/sounds/game_start.mp3';
import gameStartCueAudio from '@/assets/sounds/start.mp3';

import { playAudioSourceWithCompletion } from './playAudioSourceWithCompletion';

type GameStartGateStatus = 'idle' | 'waiting-for-stage' | 'announcing' | 'start-cue';

type GameStartGateOptions = {
  isGameActive: boolean;
  isStageReady: boolean;
  pauseGame: () => void;
  resumeGame: () => void;
  startGame: () => void | Promise<void>;
};

const GAME_START_ANNOUNCEMENT_FALLBACK_MS = 3000;
const GAME_START_CUE_MS = 1000;
const GAME_START_CUE_FALLBACK_MS = 1200;

export function useGameStartGate({
  isGameActive,
  isStageReady,
  pauseGame,
  resumeGame,
  startGame,
}: GameStartGateOptions) {
  const [status, setStatus] = useState<GameStartGateStatus>('idle');
  const cleanupRef = useRef<(() => void) | null>(null);
  const startCueTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const statusRef = useRef<GameStartGateStatus>('idle');

  const updateStatus = useCallback((nextStatus: GameStartGateStatus) => {
    statusRef.current = nextStatus;
    setStatus(nextStatus);
  }, []);

  useEffect(() => () => {
    cleanupRef.current?.();
    cleanupRef.current = null;
    if (startCueTimerRef.current) {
      clearTimeout(startCueTimerRef.current);
      startCueTimerRef.current = null;
    }
  }, []);

  const beginStartSequence = useCallback(() => {
    if (statusRef.current !== 'idle') {
      return;
    }

    updateStatus('waiting-for-stage');
    void Promise.resolve(startGame()).catch((error: unknown) => {
      console.warn('[student-app] failed to enter game before start gate', error);
      updateStatus('idle');
    });
  }, [startGame, updateStatus]);

  useEffect(() => {
    if (status !== 'waiting-for-stage' || !isGameActive || !isStageReady) {
      return;
    }

    pauseGame();
    updateStatus('announcing');

    const finishStartCue = (startedAt: number) => {
      const elapsedMs = Date.now() - startedAt;
      const remainingMs = Math.max(GAME_START_CUE_MS - elapsedMs, 0);

      startCueTimerRef.current = setTimeout(() => {
        startCueTimerRef.current = null;
        resumeGame();
        updateStatus('idle');
      }, remainingMs);
    };

    const { cleanup } = playAudioSourceWithCompletion(gameStartAnnouncementAudio, {
      downloadFirst: true,
      fallbackMs: GAME_START_ANNOUNCEMENT_FALLBACK_MS,
      onComplete: () => {
        cleanupRef.current = null;
        updateStatus('start-cue');
        const startCueStartedAt = Date.now();
        const { cleanup: cleanupStartCue } = playAudioSourceWithCompletion(gameStartCueAudio, {
          downloadFirst: true,
          fallbackMs: GAME_START_CUE_FALLBACK_MS,
          onComplete: () => {
            cleanupRef.current = null;
            finishStartCue(startCueStartedAt);
          },
          warnLabel: 'game start cue audio',
        });

        cleanupRef.current = cleanupStartCue;
      },
      warnLabel: 'game start announcement audio',
    });

    cleanupRef.current = cleanup;
  }, [isGameActive, isStageReady, pauseGame, resumeGame, status, updateStatus]);

  return {
    isStartGateActive:
      status === 'waiting-for-stage' || status === 'announcing' || status === 'start-cue',
    showStartCue: status === 'start-cue',
    startGame: beginStartSequence,
  };
}
