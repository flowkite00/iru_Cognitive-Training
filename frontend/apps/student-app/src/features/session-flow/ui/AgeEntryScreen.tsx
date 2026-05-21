import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import {
  Image,
  ImageBackground,
  Keyboard,
  type GestureResponderEvent,
  Pressable,
  Text,
  TextInput,
  View,
} from 'react-native';

import backgroundImage from '@/assets/images/background2.png';
import picnicImage from '@/assets/images/start/picnic.png';
import rabbitImage from '@/assets/images/start/rabbit.png';
import soccerBallImage from '@/assets/images/start/soccer-ball.png';
import squirrelImage from '@/assets/images/start/squirrel.png';
import { useImageLoadGate } from '@/src/shared/assets';
import {
  AssetLoadingOverlay,
  ONBOARDING_STAGE_HEIGHT,
  ONBOARDING_STAGE_WIDTH,
  ResponsiveStage,
} from '@/src/shared/ui';

import { styles } from './AgeEntryScreen.styles';
import { ApiRequestError, sanitizeSerialInput, validateSerialCode } from '../api';
import { isSerialCodeExecutionModeMatched } from '../model/serialCode';
import { saveAgeSession } from '../model/store';

const POST_LOGIN_ROUTE = '/reward' as Href;
const AGE_ENTRY_IMAGE_IDS = ['background', 'picnic', 'rabbit', 'soccer-ball', 'squirrel'] as const;

const SCREEN_TEXT = {
  accessibilitySerial: '입장 코드',
  accessibilityStart: '시작하기',
  errorInvalidSerial: '올바른 입장 코드를 입력해 주세요.',
  errorMissingSerial: '입장 코드를 입력해 주세요.',
  errorNetwork: '인터넷 연결을 확인한 뒤 다시 시도해 주세요.',
  errorServer: '잠시 문제가 생겼어요. 조금 뒤에 다시 시도해 주세요.',
  errorSaveChild: '아동 정보를 저장하지 못했어요.',
  serialPlaceholder: '예: LRU-0526-1842',
  startButton: '시작하기',
  subtitle: '학습을 시작할 입장 코드를 입력해 주세요',
  title: '입장 코드 입력',
} as const;

const SERIAL_ERROR_MESSAGES: Record<string, string> = {
  EXPIRED_TEMP_SERIAL: '입장 코드의 사용 시간이 지났어요. 새 코드를 받아 주세요.',
  INVALID_SERIAL_CODE: '입장 코드를 다시 확인해 주세요.',
  NO_ACTIVE_TRAINING_ASSIGNMENT:
    '아직 배정된 훈련이 없어요. 선생님이나 보호자에게 확인해 주세요.',
  TRAINING_ASSIGNMENT_EXPIRED:
    '훈련 기간이 지났어요. 선생님이나 보호자에게 새 훈련을 요청해 주세요.',
};

function getSerialEntryErrorMessage(error: unknown) {
  if (error instanceof ApiRequestError) {
    if (error.code && SERIAL_ERROR_MESSAGES[error.code]) {
      return SERIAL_ERROR_MESSAGES[error.code];
    }

    if (error.status >= 500) {
      return SCREEN_TEXT.errorServer;
    }

    if (error.status === 404) {
      return SERIAL_ERROR_MESSAGES.NO_ACTIVE_TRAINING_ASSIGNMENT;
    }

    if (error.status >= 400) {
      return SCREEN_TEXT.errorInvalidSerial;
    }
  }

  return SCREEN_TEXT.errorNetwork;
}

export function AgeEntryScreen() {
  const serialInputRef = useRef<TextInput>(null);
  const [serialInput, setSerialInput] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSerialInputFocused, setIsSerialInputFocused] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { areImagesReady, markImageLoaded } = useImageLoadGate(AGE_ENTRY_IMAGE_IDS);

  const canSubmit = useMemo(
    () => serialInput.trim().length > 0 && !isSubmitting,
    [serialInput, isSubmitting],
  );

  const handleSerialChange = (value: string) => {
    setSerialInput(sanitizeSerialInput(value));
    setErrorMessage(null);
  };

  const handleInputShellPress = (event: GestureResponderEvent) => {
    event.stopPropagation();
    serialInputRef.current?.focus();
  };

  const handleSubmit = async () => {
    if (!canSubmit) {
      setErrorMessage(SCREEN_TEXT.errorMissingSerial);
      return;
    }

    const serialCode = sanitizeSerialInput(serialInput);
    if (!serialCode) {
      setErrorMessage(SCREEN_TEXT.errorMissingSerial);
      return;
    }

    setIsSubmitting(true);
    try {
      const validatedSerial = await validateSerialCode(serialCode);
      if (
        !isSerialCodeExecutionModeMatched({
          executionMode: validatedSerial.executionMode,
          serialCode,
        })
      ) {
        throw new Error('serial code prefix does not match execution mode');
      }

      saveAgeSession({
        affiliation: null,
        age: 0,
        childId: validatedSerial.childId,
        dueAt: validatedSerial.dueAt,
        executionMode: validatedSerial.executionMode,
        serialCode,
        serialType: validatedSerial.serialType,
        trainingAssignmentId: validatedSerial.trainingAssignmentId,
        verifiedAt: Date.now(),
      });
      router.replace(POST_LOGIN_ROUTE);
    } catch (error) {
      console.error('[student-app] serial entry failed', error);
      setErrorMessage(getSerialEntryErrorMessage(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <ImageBackground
      onError={() => markImageLoaded('background')}
      onLoad={() => markImageLoaded('background')}
      resizeMode="cover"
      source={backgroundImage}
      style={styles.screen}
    >
      <Pressable accessible={false} onPress={Keyboard.dismiss} style={styles.keyboardDismissArea}>
        <ResponsiveStage
          height={ONBOARDING_STAGE_HEIGHT}
          stageStyle={[styles.stage, !areImagesReady && styles.stageHidden]}
          width={ONBOARDING_STAGE_WIDTH}
        >
          <View pointerEvents="none" style={styles.startAnimals}>
            <Image
              accessibilityIgnoresInvertColors
              onError={() => markImageLoaded('rabbit')}
              onLoad={() => markImageLoaded('rabbit')}
              source={rabbitImage}
              style={[styles.startAnimalImage, styles.rabbitImage]}
            />
            <Image
              accessibilityIgnoresInvertColors
              onError={() => markImageLoaded('soccer-ball')}
              onLoad={() => markImageLoaded('soccer-ball')}
              source={soccerBallImage}
              style={[styles.startAnimalImage, styles.soccerBallImage]}
            />
            <Image
              accessibilityIgnoresInvertColors
              onError={() => markImageLoaded('squirrel')}
              onLoad={() => markImageLoaded('squirrel')}
              source={squirrelImage}
              style={[styles.startAnimalImage, styles.squirrelImage]}
            />
          </View>

          <Image
            accessibilityIgnoresInvertColors
            onError={() => markImageLoaded('picnic')}
            onLoad={() => markImageLoaded('picnic')}
            source={picnicImage}
            style={styles.picnicImage}
          />

          <View style={styles.header}>
            <Text style={styles.title}>{SCREEN_TEXT.title}</Text>
            <Text style={styles.subtitle}>{SCREEN_TEXT.subtitle}</Text>
          </View>

          <View style={styles.formRow}>
            <View style={styles.inputCard}>
              <View style={styles.inputGroup}>
                <Pressable
                  accessible={false}
                  onPress={handleInputShellPress}
                  style={[styles.inputShell, errorMessage && styles.inputError]}
                >
                  {!serialInput && !isSerialInputFocused ? (
                    <Text pointerEvents="none" style={styles.inputPlaceholder}>
                      {SCREEN_TEXT.serialPlaceholder}
                    </Text>
                  ) : null}
                  <TextInput
                    ref={serialInputRef}
                    accessibilityLabel={SCREEN_TEXT.accessibilitySerial}
                    autoCapitalize="characters"
                    autoCorrect={false}
                    inputMode="text"
                    keyboardType="default"
                    maxLength={32}
                    onBlur={() => setIsSerialInputFocused(false)}
                    onChangeText={handleSerialChange}
                    onFocus={() => setIsSerialInputFocused(true)}
                    onSubmitEditing={handleSubmit}
                    returnKeyType="done"
                    style={styles.input}
                    textContentType="none"
                    value={serialInput}
                  />
                </Pressable>

                <Text style={[styles.feedbackText, !errorMessage && styles.feedbackTextHidden]}>
                  {errorMessage ?? ' '}
                </Text>
              </View>
            </View>

            <Pressable
              accessibilityLabel={SCREEN_TEXT.accessibilityStart}
              accessibilityRole="button"
              accessibilityState={{ disabled: !canSubmit }}
              disabled={!canSubmit}
              onPress={handleSubmit}
              style={({ pressed }) => [
                styles.startButton,
                !canSubmit && styles.startButtonDisabled,
                pressed && canSubmit && styles.buttonPressed,
              ]}
            >
              <Text style={styles.startButtonText}>{SCREEN_TEXT.startButton}</Text>
            </Pressable>
          </View>
        </ResponsiveStage>
        {!areImagesReady ? <AssetLoadingOverlay /> : null}
      </Pressable>
    </ImageBackground>
  );
}
