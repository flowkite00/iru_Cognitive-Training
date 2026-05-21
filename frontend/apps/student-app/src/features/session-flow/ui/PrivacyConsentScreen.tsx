import { router, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import { Linking, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { Camera } from 'react-native-vision-camera';

import { requestSpeechRecognitionPermission } from '@/src/shared/speech';
import {
  ONBOARDING_STAGE_HEIGHT,
  ONBOARDING_STAGE_WIDTH,
  ResponsiveStage,
} from '@/src/shared/ui';

import { styles } from './PrivacyConsentScreen.styles';
import { savePrivacyConsent } from '../model/store';

const AGE_ENTRY_ROUTE = '/age' as Href;

type ConsentItemId = 'age' | 'childId' | 'camera' | 'microphone';

type ConsentItem = {
  id: ConsentItemId;
  title: string;
  summary: string;
  details: string[];
  emphasis?: string;
};

const CONSENT_ITEMS: ConsentItem[] = [
  {
    id: 'age',
    title: '아이 나이',
    summary: '학습을 시작할 수 있는 나이인지 확인하기 위해 사용해요.',
    details: [
      '입력한 나이는 아동 정보 생성과 학습 세션 시작에 사용돼요.',
      '현재 앱에서는 6세부터 15세까지 학습을 시작할 수 있어요.',
    ],
  },
  {
    id: 'childId',
    title: '아이 식별자(ID)',
    summary: '아이의 학습 세션과 게임 결과를 연결하기 위해 사용해요.',
    details: [
      '나이 입력 후 서버에서 아동 식별자(ID)가 만들어져요.',
      '이 ID는 이름 대신 학습 결과, 반응 시간, 주의도 결과를 묶는 데 사용돼요.',
    ],
  },
  {
    id: 'camera',
    title: '카메라 권한',
    summary: '얼굴 확인과 학습 중 주의도 측정을 위해 사용해요.',
    emphasis: '사진이나 동영상을 저장하지 않아요.',
    details: [
      '카메라는 얼굴이 보이는지, 눈/시선/고개 방향이 어떤지 확인하는 데만 사용돼요.',
      '서버에는 원본 화면이 아니라 얼굴 감지 여부, 눈 뜸 점수, 시선 점수 같은 특징값만 보내요.',
    ],
  },
  {
    id: 'microphone',
    title: '마이크 권한',
    summary: '말하기 문제에서 답변을 글자로 바꾸기 위해 사용해요.',
    emphasis: '음성을 녹음하거나 음성 파일을 저장하지 않아요.',
    details: [
      '마이크는 말하기 문제를 풀 때만 사용돼요.',
      '서버에는 원본 음성이 아니라 음성 인식으로 바뀐 텍스트만 학습 결과로 저장돼요.',
    ],
  },
];

export function PrivacyConsentScreen() {
  const [checkedIds, setCheckedIds] = useState<ConsentItemId[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isRequestingPermissions, setIsRequestingPermissions] = useState(false);
  const [shouldShowSettingsButton, setShouldShowSettingsButton] = useState(false);

  const allChecked = checkedIds.length === CONSENT_ITEMS.length;
  const checkedMap = useMemo(
    () => new Set<ConsentItemId>(checkedIds),
    [checkedIds],
  );

  const toggleConsent = (id: ConsentItemId) => {
    setErrorMessage(null);
    setShouldShowSettingsButton(false);
    setCheckedIds((currentIds) =>
      currentIds.includes(id)
        ? currentIds.filter((currentId) => currentId !== id)
        : [...currentIds, id],
    );
  };

  const toggleAll = () => {
    setErrorMessage(null);
    setShouldShowSettingsButton(false);
    setCheckedIds(allChecked ? [] : CONSENT_ITEMS.map((item) => item.id));
  };

  const handleContinue = async () => {
    if (!allChecked || isRequestingPermissions) {
      return;
    }

    setErrorMessage(null);
    setShouldShowSettingsButton(false);
    setIsRequestingPermissions(true);

    try {
      const cameraGranted = await requestCameraPermission();

      if (!cameraGranted) {
        setShouldShowSettingsButton(true);
        setErrorMessage(
          '카메라 권한은 얼굴 확인과 주의도 측정에 꼭 필요해요. 권한을 거부했다면 기기 설정에서 카메라를 허용해주세요.',
        );
        return;
      }

      const microphoneGranted = await requestMicrophonePermission().catch(() => false);

      if (!microphoneGranted) {
        setShouldShowSettingsButton(true);
        setErrorMessage(
          '마이크 권한이 필요합니다. 권한 요청을 허용하거나 설정에서 마이크 권한을 켜주세요.',
        );
        return;
      }

      savePrivacyConsent();
      router.replace(AGE_ENTRY_ROUTE);
    } catch {
      setShouldShowSettingsButton(true);
      setErrorMessage(
        '권한 요청 중 문제가 생겼어요. 카메라 권한이 꺼져 있다면 기기 설정에서 허용해주세요.',
      );
    } finally {
      setIsRequestingPermissions(false);
    }
  };

  const handleOpenSettings = () => {
    void Linking.openSettings();
  };

  return (
    <View style={styles.screen}>
      <ResponsiveStage
        height={ONBOARDING_STAGE_HEIGHT}
        stageStyle={styles.stage}
        width={ONBOARDING_STAGE_WIDTH}
      >
        <View style={styles.header}>
          <Text style={styles.kicker}>필수 개인정보 처리 동의</Text>
          <Text style={styles.title}>학습을 시작하기 전에 확인해주세요</Text>
          <Text style={styles.subtitle}>
            아래 네 가지 항목에 모두 동의해야 나이 입력 화면으로 이동할 수 있어요.
          </Text>
        </View>

        <View style={styles.contentRow}>
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            style={styles.listPanel}
          >
            <Pressable
              accessibilityLabel="필수 항목 전체 동의"
              accessibilityRole="checkbox"
              accessibilityState={{ checked: allChecked }}
              onPress={toggleAll}
              style={({ pressed }) => [
                styles.allConsentRow,
                allChecked && styles.allConsentRowChecked,
                pressed && styles.pressed,
              ]}
            >
              <View style={[styles.checkbox, allChecked && styles.checkboxChecked]}>
                <Text style={styles.checkmark}>{allChecked ? '✓' : ''}</Text>
              </View>
              <View style={styles.allConsentTextGroup}>
                <Text style={styles.allConsentTitle}>필수 항목 모두 동의</Text>
                <Text style={styles.allConsentDescription}>
                  아이 나이, 아이 식별자, 카메라 권한, 마이크 권한 사용에 동의해요.
                </Text>
              </View>
            </Pressable>

            {CONSENT_ITEMS.map((item) => {
              const isChecked = checkedMap.has(item.id);

              return (
                <Pressable
                  accessibilityLabel={`${item.title} 개인정보 처리 동의`}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: isChecked }}
                  key={item.id}
                  onPress={() => toggleConsent(item.id)}
                  style={({ pressed }) => [
                    styles.consentCard,
                    isChecked && styles.consentCardChecked,
                    pressed && styles.pressed,
                  ]}
                >
                  <View style={[styles.checkbox, isChecked && styles.checkboxChecked]}>
                    <Text style={styles.checkmark}>{isChecked ? '✓' : ''}</Text>
                  </View>

                  <View style={styles.cardBody}>
                    <View style={styles.cardHeader}>
                      <Text style={styles.requiredBadge}>필수</Text>
                      <Text style={styles.cardTitle}>{item.title}</Text>
                    </View>
                    <Text style={styles.cardSummary}>{item.summary}</Text>
                    {item.emphasis ? (
                      <Text style={styles.emphasisText}>{item.emphasis}</Text>
                    ) : null}
                    {item.details.map((detail) => (
                      <Text key={detail} style={styles.detailText}>
                        {detail}
                      </Text>
                    ))}
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>

          <View style={styles.sideColumn}>
            <View style={styles.noticePanel}>
            <Text style={styles.noticeTitle}>저장하지 않는 정보</Text>
            <View style={styles.noticeItem}>
              <Text style={styles.noticeMarker}>카메라</Text>
              <Text style={styles.noticeText}>
                원본 사진이나 동영상은 서버에 저장하지 않고, 얼굴 특징값만
                사용해요.
              </Text>
            </View>
            <View style={styles.noticeItem}>
              <Text style={styles.noticeMarker}>마이크</Text>
              <Text style={styles.noticeText}>
                음성을 녹음하거나 음성 파일을 저장하지 않고, 인식된 텍스트만
                사용해요.
              </Text>
            </View>
            <Text style={styles.noticeFootnote}>
              동의 후에도 실제 카메라와 마이크 사용 시점에는 기기 권한 허용이 따로
              필요해요.
            </Text>
            </View>

        <Pressable
          accessibilityLabel="동의하고 나이 입력하기"
          accessibilityRole="button"
          accessibilityState={{ disabled: !allChecked || isRequestingPermissions }}
          disabled={!allChecked || isRequestingPermissions}
          onPress={handleContinue}
          style={({ pressed }) => [
            styles.continueButton,
            (!allChecked || isRequestingPermissions) && styles.continueButtonDisabled,
            pressed && allChecked && !isRequestingPermissions && styles.buttonPressed,
          ]}
        >
          <Text style={styles.continueButtonText}>
            {isRequestingPermissions ? '권한 요청 중...' : '동의하고 나이 입력하기'}
          </Text>
        </Pressable>

        <Text style={[styles.errorText, !errorMessage && styles.errorTextHidden]}>
          {errorMessage ?? ' '}
        </Text>
        {shouldShowSettingsButton ? (
          <Pressable
            accessibilityLabel="앱 설정 열기"
            accessibilityRole="button"
            onPress={handleOpenSettings}
            style={({ pressed }) => [
              styles.settingsButton,
              pressed && styles.buttonPressed,
            ]}
          >
            <Text style={styles.settingsButtonText}>앱 설정 열기</Text>
          </Pressable>
        ) : null}
          </View>
        </View>
      </ResponsiveStage>
    </View>
  );
}

async function requestCameraPermission() {
  if (Platform.OS === 'web') {
    return true;
  }

  const currentStatus = await Camera.getCameraPermissionStatus();

  if (currentStatus === 'granted') {
    return true;
  }

  const nextStatus = await Camera.requestCameraPermission();

  return nextStatus === 'granted';
}

async function requestMicrophonePermission() {
  if (Platform.OS !== 'android') {
    return true;
  }

  return requestSpeechRecognitionPermission();
}
