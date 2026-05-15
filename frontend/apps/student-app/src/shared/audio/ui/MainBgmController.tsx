import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import { usePathname } from 'expo-router';
import { useEffect, useMemo } from 'react';

import mainBgmSource from '@/assets/sounds/bgm/paper-moon-garden.mp3';

import { useMainBgmPlaybackMode } from '../model/mainBgmPlaybackMode';

const MAIN_BGM_VOLUME = 0.35;
const PLAYBACK_START_DELAY_MS = 150;

export function MainBgmController() {
  const pathname = usePathname();
  const playbackMode = useMainBgmPlaybackMode();
  const player = useMemo(() => {
    const audioPlayer = createAudioPlayer(mainBgmSource, {
      downloadFirst: true,
      keepAudioSessionActive: true,
    });

    audioPlayer.loop = true;
    audioPlayer.volume = MAIN_BGM_VOLUME;

    return audioPlayer;
  }, []);
  const shouldPlayBgm = playbackMode !== 'game-play';

  useEffect(() => {
    console.warn('[student-app bgm] route changed', {
      pathname,
      playbackMode,
      shouldPlayBgm,
    });
  }, [pathname, playbackMode, shouldPlayBgm]);

  useEffect(() => {
    void setAudioModeAsync({
      interruptionMode: 'mixWithOthers',
      playsInSilentMode: true,
    });
  }, []);

  useEffect(() => {
    if (shouldPlayBgm) {
      const playbackTimer = setTimeout(() => {
        if (!player.playing) {
          player.play();
        }
      }, PLAYBACK_START_DELAY_MS);

      return () => clearTimeout(playbackTimer);
    }

    if (player.playing) {
      player.pause();
    }
  }, [player, shouldPlayBgm]);

  useEffect(() => {
    return () => {
      player.remove();
    };
  }, [player]);

  return null;
}
