import { usePathname } from 'expo-router';
import { setAudioModeAsync, useAudioPlayer } from 'expo-audio';
import { useEffect } from 'react';

const MAIN_BGM_SOURCE = require('../../../../assets/sounds/bgm/paper-moon-garden.mp3');
const MAIN_BGM_VOLUME = 0.35;
const PLAYBACK_START_DELAY_MS = 150;

export function MainBgmController() {
  const pathname = usePathname();
  const player = useAudioPlayer(MAIN_BGM_SOURCE, {
    downloadFirst: true,
    keepAudioSessionActive: true,
  });
  const shouldPlayBgm = pathname === '/main';

  useEffect(() => {
    void setAudioModeAsync({
      interruptionMode: 'mixWithOthers',
      playsInSilentMode: true,
    });
  }, []);

  useEffect(() => {
    player.loop = true;
    player.volume = MAIN_BGM_VOLUME;
  }, [player]);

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

  return null;
}
