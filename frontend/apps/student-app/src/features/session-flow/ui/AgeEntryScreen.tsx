import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  Keyboard,
  Pressable,
  Text,
  TextInput,
  TouchableWithoutFeedback,
  View,
} from 'react-native';

import { authenticateAge, createChild, sanitizeAgeInput } from '../api';
import { saveAgeSession } from '../model/store';
import { styles } from './AgeEntryScreen.styles';

const POST_LOGIN_ROUTE = '/session' as Href;
const SCREEN_TEXT = {
  accessibilityAge: '\uB098\uC774',
  accessibilityStart: '\uC2DC\uC791\uD558\uAE30',
  errorInvalidAge:
    '1\uC138\uBD80\uD130 18\uC138\uAE4C\uC9C0 \uC785\uB825\uD560 \uC218 \uC788\uC5B4\uC694.',
  errorMissingAge: '\uB098\uC774\uB97C \uC785\uB825\uD574\uC8FC\uC138\uC694.',
  errorSaveChild:
    '\uC544\uB3D9 \uC815\uBCF4\uB97C \uC800\uC7A5\uD558\uC9C0 \uBABB\uD588\uC5B4\uC694.',
  placeholder: '\uB098\uC774\uB97C \uC785\uB825\uD574\uC8FC\uC138\uC694',
  startButton: '\uC2DC\uC791\uD558\uAE30',
  subtitle:
    '\uD559\uC2B5\uC744 \uC2DC\uC791\uD560 \uB098\uC774\uB97C \uC785\uB825\uD574\uC8FC\uC138\uC694',
  title: '\uB098\uC774 \uC785\uB825',
} as const;

export function AgeEntryScreen() {
  const [ageInput, setAgeInput] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isAgeInputFocused, setIsAgeInputFocused] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const canSubmit = useMemo(
    () => ageInput.trim().length > 0 && !isSubmitting,
    [ageInput, isSubmitting],
  );

  const handleAgeChange = (value: string) => {
    setAgeInput(sanitizeAgeInput(value));
    setErrorMessage(null);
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
      const child = await createChild(result.session.age);
      saveAgeSession({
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
    <TouchableWithoutFeedback accessible={false} onPress={Keyboard.dismiss}>
      <View style={styles.screen}>
        <View style={styles.stage}>
          <View style={styles.sparkleLarge} />
          <View style={styles.sparkleSmall} />
          <View style={styles.leafTop} />
          <View style={styles.leafBottom} />

          <View style={styles.header}>
            <Text style={styles.title}>{SCREEN_TEXT.title}</Text>
            <Text style={styles.subtitle}>{SCREEN_TEXT.subtitle}</Text>
          </View>

          <View style={styles.formRow}>
            <View style={styles.inputCard}>
              <View pointerEvents="none" style={styles.mascotAnchor}>
                <View style={styles.mascotGlow} />
                <View style={styles.mascotBody} />
                <View style={styles.mascotFace} />
                <View style={styles.mascotEarLeft} />
                <View style={styles.mascotEarRight} />
              </View>

              <View style={styles.inputGroup}>
                <View style={[styles.inputShell, errorMessage && styles.inputError]}>
                  {!ageInput && !isAgeInputFocused ? (
                    <Text pointerEvents="none" style={styles.inputPlaceholder}>
                      {SCREEN_TEXT.placeholder}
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
        </View>
      </View>
    </TouchableWithoutFeedback>
  );
}
