declare module '*.mp3' {
  import type { AudioSource } from 'expo-audio';

  const source: AudioSource;
  export default source;
}

declare module '*.wav' {
  import type { AudioSource } from 'expo-audio';

  const source: AudioSource;
  export default source;
}

declare module '*.m4a' {
  import type { AudioSource } from 'expo-audio';

  const source: AudioSource;
  export default source;
}
