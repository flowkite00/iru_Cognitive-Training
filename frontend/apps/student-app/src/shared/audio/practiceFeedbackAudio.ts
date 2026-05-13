import type { AudioSource } from 'expo-audio';

import practiceCorrectFeedbackAudio from '@/assets/sounds/practice/feedback/correct.mp3';
import practiceWrongFeedbackAudio from '@/assets/sounds/practice/feedback/wrong.mp3';

export const PRACTICE_CORRECT_FEEDBACK_AUDIO: AudioSource = practiceCorrectFeedbackAudio;
export const PRACTICE_WRONG_FEEDBACK_AUDIO: AudioSource = practiceWrongFeedbackAudio;
export const PRACTICE_CORRECT_FEEDBACK_TEXT = '\uC798\uD588\uC5B4\uC694!';
export const PRACTICE_WRONG_FEEDBACK_TEXT = '\uB2E4\uC2DC \uC0DD\uAC01\uD574\uBD10\uC694!';
