import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  Image,
  Keyboard,
  Pressable,
  Text,
  TextInput,
  TouchableWithoutFeedback,
  View,
} from 'react-native';

import elephantImage from '@/assets/images/elephant.png';
import { ONBOARDING_STAGE_HEIGHT, ONBOARDING_STAGE_WIDTH, ResponsiveStage } from '@/src/shared/ui';

import { styles } from './AgeEntryScreen.styles';
import { authenticateAge, createChild, sanitizeAgeInput } from '../api';
import { getSavedAffiliation, saveAffiliation, saveAgeSession } from '../model/store';

const POST_LOGIN_ROUTE = '/session' as Href;
const SCREEN_TEXT = {
  accessibilityAge: '나이',
  accessibilityAffiliation: '소속기관',
  accessibilityStart: '시작하기',
  errorInvalidAge: '6세부터 15세까지 입력할 수 있어요.',
  errorMissingAge: '나이를 입력해주세요.',
  errorSaveChild: '아동 정보를 저장하지 못했어요.',
  agePlaceholder: '나이를 입력해주세요',
  affiliationPlaceholder: '소속기관을 입력해주세요 (선택)',
  startButton: '시작하기',
  subtitle: '학습을 시작할 나이와 소속기관을 입력해주세요',
  title: '나이 입력',
} as const;

export function AgeEntryScreen() {
  const [ageInput, setAgeInput] = useState('');
  const [affiliationInput, setAffiliationInput] = useState(() => getSavedAffiliation() ?? '');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isAgeInputFocused, setIsAgeInputFocused] = useState(false);
  const [isAffiliationInputFocused, setIsAffiliationInputFocused] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const canSubmit = useMemo(
    () => ageInput.trim().length > 0 && !isSubmitting,
    [ageInput, isSubmitting],
  );

  const handleAgeChange = (value: string) => {
    setAgeInput(sanitizeAgeInput(value));
    setErrorMessage(null);
  };

  const handleAffiliationChange = (value: string) => {
    setAffiliationInput(value);
    saveAffiliation(value);
  };

  const handleSubmit = async () => {
    if (!canSubmit) {
      setErrorMessage(SCREEN_TEXT.errorMissingAge);
      return;
    }

    const result = authenticateAge(ageInput);

    if (!result.ok) {
      setErrorMessage(SCREEN_TEXT.errorInvalidAge);
      return;
    }

    setIsSubmitting(true);
    try {
      const affiliation = affiliationInput.trim() || null;
      const child = await createChild(result.session.age, affiliation);
      saveAgeSession({
        affiliation,
        age: child.age,
        childId: child.childId,
        verifiedAt: result.session.verifiedAt,
      });
      router.replace(POST_LOGIN_ROUTE);
    } catch {
      setErrorMessage(SCREEN_TEXT.errorSaveChild);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <TouchableWithoutFeedback
      accessible={false}
      onPress={Keyboard.dismiss}
    >
      <View style={styles.screen}>
        <ResponsiveStage
          height={ONBOARDING_STAGE_HEIGHT}
          stageStyle={styles.stage}
          width={ONBOARDING_STAGE_WIDTH}
        >
          <View style={styles.sparkleLarge} />
          <View style={styles.sparkleSmall} />
          <View style={styles.leafTop} />
          <View style={styles.leafBottom} />

          <View
            pointerEvents="none"
            style={styles.mascotAnchor}
          >
            <Image
              accessibilityIgnoresInvertColors
              source={elephantImage}
              style={styles.mascotImage}
            />
          </View>

          <View style={styles.header}>
            <Text style={styles.title}>{SCREEN_TEXT.title}</Text>
            <Text style={styles.subtitle}>{SCREEN_TEXT.subtitle}</Text>
          </View>

          <View style={styles.formRow}>
            <View style={styles.inputCard}>
              <View style={styles.inputGroup}>
                <View style={[styles.inputShell, errorMessage && styles.inputError]}>
                  {!ageInput && !isAgeInputFocused ? (
                    <Text
                      pointerEvents="none"
                      style={styles.inputPlaceholder}
                    >
                      {SCREEN_TEXT.agePlaceholder}
                    </Text>
                  ) : null}
                  <TextInput
                    accessibilityLabel={SCREEN_TEXT.accessibilityAge}
                    inputMode="numeric"
                    keyboardType="number-pad"
                    maxLength={2}
                    onBlur={() => setIsAgeInputFocused(false)}
                    onChangeText={handleAgeChange}
                    onFocus={() => setIsAgeInputFocused(true)}
                    onSubmitEditing={handleSubmit}
                    returnKeyType="done"
                    style={styles.input}
                    textContentType="none"
                    value={ageInput}
                  />
                </View>

                <View style={styles.inputShell}>
                  {!affiliationInput && !isAffiliationInputFocused ? (
                    <Text
                      pointerEvents="none"
                      style={styles.inputPlaceholder}
                    >
                      {SCREEN_TEXT.affiliationPlaceholder}
                    </Text>
                  ) : null}
                  <TextInput
                    accessibilityLabel={SCREEN_TEXT.accessibilityAffiliation}
                    autoCapitalize="none"
                    maxLength={30}
                    onBlur={() => setIsAffiliationInputFocused(false)}
                    onChangeText={handleAffiliationChange}
                    onFocus={() => setIsAffiliationInputFocused(true)}
                    onSubmitEditing={handleSubmit}
                    returnKeyType="done"
                    style={styles.input}
                    textContentType="organizationName"
                    value={affiliationInput}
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
      </View>
    </TouchableWithoutFeedback>
  );
}
