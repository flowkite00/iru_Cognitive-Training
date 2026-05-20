import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import gameStartAnnouncementAudio from '@/assets/sounds/game_start.mp3';
import gameStartCueAudio from '@/assets/sounds/start.mp3';

import { useMainBgmPlaybackModeRequest } from './mainBgmPlaybackMode';
import { playAudioSourceWithCompletion } from './playAudioSourceWithCompletion';

type GameStartGateStatus = 'idle' | 'waiting-for-stage' | 'announcing' | 'start-cue';

type GameStartGateOptions = {
  isGameActive: boolean;
  isStageReady: boolean;
  pauseGame: () => void;
  resumeGame: () => void | Promise<void>;
  startGame: () => void | Promise<void>;
};

const GAME_START_ANNOUNCEMENT_FALLBACK_MS = 5000;
const GAME_START_CUE_FALLBACK_MS = 2000;
const START_GAME_DEFER_MS = 150;

export function useGameStartGate({
  isGameActive,
  isStageReady,
  pauseGame,
  resumeGame,
  startGame,
}: GameStartGateOptions) {
  const [status, setStatus] = useState<GameStartGateStatus>('idle');
  const [isAppActive, setIsAppActive] = useState(true);
  const cleanupRef = useRef<(() => void) | null>(null);
  const startGameTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const startCueStartTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const startCueTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const statusRef = useRef<GameStartGateStatus>('idle');
  const isStartGateActive =
    status === 'waiting-for-stage' || status === 'announcing' || status === 'start-cue';

  useMainBgmPlaybackModeRequest(isStartGateActive ? 'game-start-gate' : null);

  const updateStatus = useCallback((nextStatus: GameStartGateStatus) => {
    statusRef.current = nextStatus;
    setStatus(nextStatus);
  }, []);

  const clearCurrentPlayback = useCallback(() => {
    if (startGameTimerRef.current) {
      clearTimeout(startGameTimerRef.current);
      startGameTimerRef.current = null;
    }
    if (startCueStartTimerRef.current) {
      clearTimeout(startCueStartTimerRef.current);
      startCueStartTimerRef.current = null;
    }
    cleanupRef.current?.();
    cleanupRef.current = null;
    if (startCueTimerRef.current) {
      clearTimeout(startCueTimerRef.current);
      startCueTimerRef.current = null;
    }
  }, []);

  useEffect(() => () => {
    clearCurrentPlayback();
  }, [clearCurrentPlayback]);

  const beginStartSequence = useCallback(() => {
    if (statusRef.current !== 'idle') {
      return;
    }

    updateStatus('waiting-for-stage');
    startGameTimerRef.current = setTimeout(() => {
      startGameTimerRef.current = null;

      if (statusRef.current !== 'waiting-for-stage') {
        return;
      }

      void Promise.resolve(startGame()).catch((error: unknown) => {
        console.warn('[student-app] failed to enter game before start gate', error);
        updateStatus('idle');
      });
    }, START_GAME_DEFER_MS);
  }, [startGame, updateStatus]);

  useEffect(() => {
    const pauseStartGate = () => {
      setIsAppActive(false);

      if (statusRef.current !== 'announcing' && statusRef.current !== 'start-cue') {
        return;
      }

      clearCurrentPlayback();
      pauseGame();
      updateStatus('waiting-for-stage');
    };

    const stateSubscription = AppState.addEventListener('change', (nextAppState) => {
      if (nextAppState === 'active') {
        setIsAppActive(true);
        return;
      }

      pauseStartGate();
    });

    return () => {
      stateSubscription.remove();
    };
  }, [clearCurrentPlayback, pauseGame, updateStatus]);

  useEffect(() => {
    if (status !== 'waiting-for-stage' || !isAppActive || !isGameActive || !isStageReady) {
      return;
    }

    pauseGame();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- This gate must synchronously switch overlay state before starting the announcement player.
    updateStatus('announcing');

    const finishStartCue = () => {
      startCueTimerRef.current = null;
      cleanupRef.current = null;
      void Promise.resolve(resumeGame())
        .catch((error: unknown) => {
          console.warn('[student-app] failed to resume game after start gate', error);
        })
        .finally(() => {
          updateStatus('idle');
        });
    };

    const playStartCue = () => {
      if (statusRef.current !== 'start-cue') {
        return;
      }

      const { cleanup: cleanupStartCue } = playAudioSourceWithCompletion(gameStartCueAudio, {
        fallbackMs: GAME_START_CUE_FALLBACK_MS,
        onComplete: finishStartCue,
        warnLabel: 'game start cue audio',
      });

      cleanupRef.current = cleanupStartCue;
    };

    const { cleanup } = playAudioSourceWithCompletion(gameStartAnnouncementAudio, {
      fallbackMs: GAME_START_ANNOUNCEMENT_FALLBACK_MS,
      onComplete: () => {
        cleanupRef.current = null;
        updateStatus('start-cue');
        startCueStartTimerRef.current = setTimeout(() => {
          startCueStartTimerRef.current = null;
          playStartCue();
        }, 0);
      },
      warnLabel: 'game start announcement audio',
    });

    cleanupRef.current = cleanup;
  }, [isAppActive, isGameActive, isStageReady, pauseGame, resumeGame, status, updateStatus]);

  return {
    isStartGateActive,
    showStartCue: status === 'start-cue',
    startGame: beginStartSequence,
  };
}
