import {
  DeviceEventEmitter,
  NativeModules,
  PermissionsAndroid,
  Platform,
  type EmitterSubscription,
} from 'react-native';

type StudentSpeechRecognizerModule = {
  cancel: () => Promise<void>;
  isAvailable: () => Promise<boolean>;
  start: (locale?: string) => Promise<void>;
  stop: () => Promise<void>;
};

export type SpeechRecognitionError = {
  code: string;
  message: string;
};

type SpeechRecognitionResultEvent = {
  alternatives?: string[];
  isFinal?: boolean;
  text?: string;
};

type SpeechRecognitionErrorEvent = {
  code?: string;
  message?: string;
};

type SpeechRecognitionListeners = {
  onEnd?: () => void;
  onError?: (error: SpeechRecognitionError) => void;
  onPartialResult?: (text: string) => void;
  onResult?: (text: string) => void;
  onStart?: () => void;
};

const speechRecognizer = NativeModules.StudentSpeechRecognizer as
  | StudentSpeechRecognizerModule
  | undefined;

const EVENT_START = 'StudentSpeechRecognizerStart';
const EVENT_END = 'StudentSpeechRecognizerEnd';
const EVENT_ERROR = 'StudentSpeechRecognizerError';
const EVENT_PARTIAL_RESULTS = 'StudentSpeechRecognizerPartialResults';
const EVENT_RESULTS = 'StudentSpeechRecognizerResults';
const KOREAN_PERMISSION_TEXT = {
  title: '마이크 권한이 필요해요',
  message: '말한 내용을 글자로 바꾸려면 마이크 권한이 필요합니다.',
  buttonPositive: '허용',
  buttonNegative: '취소',
} as const;

export function isSpeechRecognitionSupported() {
  return Platform.OS === 'android' && speechRecognizer != null;
}

export async function isSpeechRecognitionAvailable() {
  if (Platform.OS !== 'android' || !speechRecognizer) {
    return false;
  }

  return speechRecognizer.isAvailable();
}

export async function requestSpeechRecognitionPermission() {
  if (Platform.OS !== 'android') {
    return false;
  }

  const currentPermission = await PermissionsAndroid.check(
    PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
  );

  if (currentPermission) {
    return true;
  }

  const result = await PermissionsAndroid.request(
    PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
    KOREAN_PERMISSION_TEXT,
  );

  return result === PermissionsAndroid.RESULTS.GRANTED;
}

export function subscribeSpeechRecognition({
  onEnd,
  onError,
  onPartialResult,
  onResult,
  onStart,
}: SpeechRecognitionListeners) {
  const subscriptions: EmitterSubscription[] = [
    DeviceEventEmitter.addListener(EVENT_START, () => {
      onStart?.();
    }),
    DeviceEventEmitter.addListener(EVENT_END, () => {
      onEnd?.();
    }),
    DeviceEventEmitter.addListener(EVENT_PARTIAL_RESULTS, (event: SpeechRecognitionResultEvent) => {
      const text = normalizeTranscript(event.text);

      if (text) {
        onPartialResult?.(text);
      }
    }),
    DeviceEventEmitter.addListener(EVENT_RESULTS, (event: SpeechRecognitionResultEvent) => {
      const text = normalizeTranscript(event.text);

      if (text) {
        onResult?.(text);
      }
    }),
    DeviceEventEmitter.addListener(EVENT_ERROR, (event: SpeechRecognitionErrorEvent) => {
      onError?.({
        code: event.code ?? 'UNKNOWN',
        message: event.message ?? 'Speech recognition failed.',
      });
    }),
  ];

  return () => {
    subscriptions.forEach((subscription) => subscription.remove());
  };
}

export async function startSpeechRecognition(locale = 'ko-KR') {
  if (!speechRecognizer) {
    throw new Error('Speech recognition native module is not available.');
  }

  const hasPermission = await requestSpeechRecognitionPermission();

  if (!hasPermission) {
    throw new Error('Microphone permission was not granted.');
  }

  const isAvailable = await speechRecognizer.isAvailable();

  if (!isAvailable) {
    throw new Error('Speech recognition is not available on this device.');
  }

  await speechRecognizer.start(locale);
}

export async function stopSpeechRecognition() {
  if (!speechRecognizer) {
    return;
  }

  await speechRecognizer.stop();
}

export async function cancelSpeechRecognition() {
  if (!speechRecognizer) {
    return;
  }

  await speechRecognizer.cancel();
}

function normalizeTranscript(value: string | null | undefined) {
  return typeof value === 'string' ? value.trim() : '';
}
