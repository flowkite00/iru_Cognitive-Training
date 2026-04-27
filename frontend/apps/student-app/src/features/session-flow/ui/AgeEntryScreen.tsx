import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import { authenticateAge, sanitizeAgeInput } from '../api';
import { styles } from './AgeEntryScreen.styles';
import { saveAgeSession } from '../model/store';

const AGE_PLACEHOLDER = '나이를 입력해주세요';
const POST_LOGIN_ROUTE = '/session' as Href;

export function AgeEntryScreen() {
  const [ageInput, setAgeInput] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isAgeInputFocused, setIsAgeInputFocused] = useState(false);

  const canSubmit = useMemo(() => ageInput.trim().length > 0, [ageInput]);

  const handleAgeChange = (value: string) => {
    setAgeInput(sanitizeAgeInput(value));
    setErrorMessage(null);
  };

  const handleSubmit = () => {
    if (!canSubmit) {
      setErrorMessage('나이를 입력해주세요.');
      return;
    }

    const result = authenticateAge(ageInput);

    if (!result.ok) {
      setErrorMessage('5세부터 15세까지 입력할 수 있어요.');
      return;
    }

    saveAgeSession(result.session);
    router.replace(POST_LOGIN_ROUTE);
  };

  return (
    <View style={styles.screen}>
      <View style={styles.stage}>
        <View style={styles.sparkleLarge} />
        <View style={styles.sparkleSmall} />
        <View style={styles.leafTop} />
        <View style={styles.leafBottom} />

        <View style={styles.header}>
          <Text style={styles.title}>나이 입력</Text>
          <Text style={styles.subtitle}>학습을 시작할 나이를 입력해주세요</Text>
        </View>

        <View style={styles.formRow}>
          <View style={styles.inputCard}>
            <View
              pointerEvents="none"
              style={styles.mascotAnchor}
            >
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
                    {AGE_PLACEHOLDER}
                  </Text>
                ) : null}
                <TextInput
                  accessibilityLabel="나이"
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
            accessibilityLabel="시작하기"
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
            <Text style={styles.startButtonText}>시작하기</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}
