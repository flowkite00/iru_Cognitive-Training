import { useCallback, useEffect, useRef, useState } from 'react';

import gameStartAnnouncementAudio from '@/assets/sounds/game_start.mp3';

import { useMainBgmPlaybackModeRequest } from './mainBgmPlaybackMode';
import { playAudioSourceWithCompletion } from './playAudioSourceWithCompletion';

type StartGameHandler = () => void | Promise<void>;

const GAME_START_ANNOUNCEMENT_FALLBACK_MS = 5000;

export function useGameStartAnnouncement(startGame: StartGameHandler) {
  const [isAnnouncing, setIsAnnouncing] = useState(false);
  const cleanupRef = useRef<(() => void) | null>(null);
  const playbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isPlayingRef = useRef(false);
  const startGameRef = useRef(startGame);

  useMainBgmPlaybackModeRequest(isAnnouncing ? 'game-play' : 'game-intro');

  useEffect(() => {
    startGameRef.current = startGame;
  }, [startGame]);

  useEffect(() => () => {
    if (playbackTimerRef.current) {
      clearTimeout(playbackTimerRef.current);
      playbackTimerRef.current = null;
    }
    cleanupRef.current?.();
    cleanupRef.current = null;
    isPlayingRef.current = false;
  }, []);

  return useCallback(() => {
    if (isPlayingRef.current) {
      return;
    }

    isPlayingRef.current = true;
    cleanupRef.current?.();
    setIsAnnouncing(true);

    playbackTimerRef.current = setTimeout(() => {
      playbackTimerRef.current = null;
      const { cleanup } = playAudioSourceWithCompletion(gameStartAnnouncementAudio, {
        downloadFirst: true,
        fallbackMs: GAME_START_ANNOUNCEMENT_FALLBACK_MS,
        onComplete: () => {
          cleanupRef.current = null;
          isPlayingRef.current = false;
          setIsAnnouncing(false);
          void startGameRef.current();
        },
        warnLabel: 'game start announcement audio',
      });

      cleanupRef.current = cleanup;
    }, 120);
  }, []);
}
