import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  Image,
  ImageBackground,
  Keyboard,
  Pressable,
  Text,
  TextInput,
  TouchableWithoutFeedback,
  View,
} from 'react-native';

import backgroundImage from '@/assets/images/background2.png';
import picnicImage from '@/assets/images/start/picnic.png';
import rabbitImage from '@/assets/images/start/rabbit.png';
import soccerBallImage from '@/assets/images/start/soccer-ball.png';
import squirrelImage from '@/assets/images/start/squirrel.png';
import { ONBOARDING_STAGE_HEIGHT, ONBOARDING_STAGE_WIDTH, ResponsiveStage } from '@/src/shared/ui';

import { styles } from './AgeEntryScreen.styles';
import { sanitizeSerialInput, validateSerialCode } from '../api';
import { saveAgeSession } from '../model/store';

const POST_LOGIN_ROUTE = '/session' as Href;
const SCREEN_TEXT = {
  accessibilitySerial: '시리얼번호',
  accessibilityStart: '시작하기',
  errorInvalidSerial: '올바른 시리얼번호를 입력해주세요.',
  errorMissingSerial: '시리얼번호를 입력해주세요.',
  errorSaveChild: '아동 정보를 저장하지 못했어요.',
  serialPlaceholder: '시리얼번호를 입력해주세요',
  startButton: '시작하기',
  subtitle: '학습을 시작할 시리얼번호를 입력해주세요',
  title: '시리얼번호 입력',
} as const;

export function AgeEntryScreen() {
  const [serialInput, setSerialInput] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSerialInputFocused, setIsSerialInputFocused] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const canSubmit = useMemo(
    () => serialInput.trim().length > 0 && !isSubmitting,
    [serialInput, isSubmitting],
  );

  const handleSerialChange = (value: string) => {
    setSerialInput(sanitizeSerialInput(value));
    setErrorMessage(null);
  };

  const handleSubmit = async () => {
    if (!canSubmit) {
      setErrorMessage(SCREEN_TEXT.errorMissingSerial);
      return;
    }

    const serialCode = serialInput.trim();
    if (!serialCode) {
      setErrorMessage(SCREEN_TEXT.errorMissingSerial);
      return;
    }

    setIsSubmitting(true);
    try {
      const validatedSerial = await validateSerialCode(serialCode);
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
    } catch {
      setErrorMessage(SCREEN_TEXT.errorSaveChild);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <TouchableWithoutFeedback accessible={false} onPress={Keyboard.dismiss}>
      <ImageBackground resizeMode="cover" source={backgroundImage} style={styles.screen}>
        <ResponsiveStage
          height={ONBOARDING_STAGE_HEIGHT}
          stageStyle={styles.stage}
          width={ONBOARDING_STAGE_WIDTH}
        >
          <View pointerEvents="none" style={styles.startAnimals}>
            <Image
              accessibilityIgnoresInvertColors
              source={rabbitImage}
              style={[styles.startAnimalImage, styles.rabbitImage]}
            />
            <Image
              accessibilityIgnoresInvertColors
              source={soccerBallImage}
              style={[styles.startAnimalImage, styles.soccerBallImage]}
            />
            <Image
              accessibilityIgnoresInvertColors
              source={squirrelImage}
              style={[styles.startAnimalImage, styles.squirrelImage]}
            />
          </View>

          <Image
            accessibilityIgnoresInvertColors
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
                <View style={[styles.inputShell, errorMessage && styles.inputError]}>
                  {!serialInput && !isSerialInputFocused ? (
                    <Text pointerEvents="none" style={styles.inputPlaceholder}>
                      {SCREEN_TEXT.serialPlaceholder}
                    </Text>
                  ) : null}
                  <TextInput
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
                </View>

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
      </ImageBackground>
    </TouchableWithoutFeedback>
  );
}
