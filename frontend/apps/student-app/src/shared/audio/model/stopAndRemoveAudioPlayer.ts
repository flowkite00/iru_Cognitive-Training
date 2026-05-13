import type { AudioPlayer } from 'expo-audio';

const safelyRunAudioAction = (action: () => void) => {
  try {
    action();
  } catch {
    // The player may already be disposed by a focus/effect cleanup racing the route change.
  }
};

export function stopAndRemoveAudioPlayer(player: AudioPlayer | null | undefined) {
  if (!player) {
    return;
  }

  safelyRunAudioAction(() => {
    player.volume = 0;
  });
  safelyRunAudioAction(() => {
    player.pause();
  });
  safelyRunAudioAction(() => {
    player.remove();
  });
}
