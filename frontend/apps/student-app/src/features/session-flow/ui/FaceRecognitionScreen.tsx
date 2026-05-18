import { Feather } from '@expo/vector-icons';
import type { AudioSource } from 'expo-audio';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import type { Href } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Modal, Pressable, Text, View } from 'react-native';
import type { ViewStyle } from 'react-native';

import leftEarImage from '@/assets/images/ear_l.png';
import rightEarImage from '@/assets/images/ear_r.png';
import noseImage from '@/assets/images/nose.png';
import faceCheckMissingAudio from '@/assets/sounds/face-check/face-not-visible.mp3';
import faceCheckIntroAudio from '@/assets/sounds/face-check/intro.mp3';
import faceCheckSuccessAudio from '@/assets/sounds/face-check/success.mp3';
import { playAudioSourceWithCompletion } from '@/src/shared/audio';
import { AssetLoadingOverlay } from '@/src/shared/ui';
import { preloadMainPageAssets } from '@/src/widgets/mainpage/model/preloadMainPageAssets';

import { styles } from './FaceRecognitionScreen.styles';
import {
  MediaPipeCameraPreview,
  type CameraPreviewRotationDegrees,
} from './MediaPipeCameraPreview';
import { reconcileActiveTrainingSession } from '../model/activeTrainingSessionGuard';
import { preloadTrainingGameRouteAssets } from '../model/preloadTrainingGameAssets';
import { useSessionFlowStore } from '../model/store';
import { useFaceRecognitionGate } from '../model/useFaceRecognitionGate';

const NEXT_ROUTE = '/main' as Href;
const GAME_ROUTE_PREFIX = '/games/';
const DEFAULT_REMAINING_SECONDS = 4;
const DEFAULT_STATUS_TEXT = '얼굴을 화면에 맞춰주세요.';
const FACE_GUIDE_AUDIO_REPEAT_MS = 5200;
const FACE_GUIDE_IMAGE_IDS = ['right-ear', 'left-ear', 'nose'] as const;
// Temporarily hide the face-recognition skip button. Flip back to true to restore it.
const SHOW_FACE_SKIP_BUTTON = false;

type FaceGuideState = {
  centerX: number;
  centerY: number;
  facePresent: boolean;
  progress: number;
  remainingSeconds: number;
  size: number;
};

export function FaceRecognitionScreen() {
  const { returnTo } = useLocalSearchParams<{ returnTo?: string }>();
  const [cameraStatusText, setCameraStatusText] = useState(DEFAULT_STATUS_TEXT);
  const [isIntroAudioComplete, setIsIntroAudioComplete] = useState(false);
  const [isEnteringMainPage, setIsEnteringMainPage] = useState(false);
  const [isCameraPreviewReady, setIsCameraPreviewReady] = useState(false);
  const [hasCameraPermission, setHasCameraPermission] = useState(false);
  const [loadedFaceGuideImageIds, setLoadedFaceGuideImageIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [previewRotationDegrees, setPreviewRotationDegrees] =
    useState<CameraPreviewRotationDegrees>(0);
  const [faceGuide, setFaceGuide] = useState<FaceGuideState>({
    centerX: 0.5,
    centerY: 0.48,
    facePresent: false,
    progress: 0,
    remainingSeconds: DEFAULT_REMAINING_SECONDS,
    size: 370,
  });
  const { completeFaceRecognition, recognizeFace, status } = useFaceRecognitionGate({
    onCompleted: () => undefined,
  });
  const nextRoute = useMemo(() => toFaceCheckReturnRoute(returnTo), [returnTo]);
  const isRecognized = status === 'recognized';
  const audioCleanupRef = useRef<(() => void) | null>(null);
  const promptAudioCleanupRef = useRef<(() => void) | null>(null);
  const lastPromptAudioAtRef = useRef(0);
  const hasPlayedSuccessAudioRef = useRef(false);
  const areFaceGuideImagesReady = FACE_GUIDE_IMAGE_IDS.every((imageId) =>
    loadedFaceGuideImageIds.has(imageId),
  );
  const isFaceRecognitionViewReady = areFaceGuideImagesReady && isCameraPreviewReady;
  const shouldShowFaceRecognitionOverlay =
    hasCameraPermission && isFaceRecognitionViewReady;
  const shouldShowLoadingOverlay =
    hasCameraPermission && !isFaceRecognitionViewReady;

  const handleFaceGuideImageLoaded = useCallback((imageId: string) => {
    setLoadedFaceGuideImageIds((currentImageIds) => {
      if (currentImageIds.has(imageId)) {
        return currentImageIds;
      }

      const nextImageIds = new Set(currentImageIds);
      nextImageIds.add(imageId);

      return nextImageIds;
    });
  }, []);

  const handleCameraPreviewReady = useCallback(() => {
    setIsCameraPreviewReady(true);
  }, []);

  const handleCameraPermissionStateChange = useCallback((nextHasPermission: boolean) => {
    setHasCameraPermission(nextHasPermission);

    if (!nextHasPermission) {
      setIsCameraPreviewReady(false);
      setIsIntroAudioComplete(false);
    }
  }, []);

  const stopPromptAudio = useCallback(() => {
    promptAudioCleanupRef.current?.();
    promptAudioCleanupRef.current = null;
  }, []);

  const stopPrimaryAudio = useCallback(() => {
    audioCleanupRef.current?.();
    audioCleanupRef.current = null;
  }, []);

  const playPrimaryAudio = useCallback(
    (audioSource: AudioSource, warnLabel: string, onComplete?: () => void) => {
      stopPrimaryAudio();
      const { cleanup } = playAudioSourceWithCompletion(audioSource, {
        onComplete: () => {
          audioCleanupRef.current = null;
          onComplete?.();
        },
        warnLabel,
      });
      audioCleanupRef.current = cleanup;
    },
    [stopPrimaryAudio],
  );
  const selectedChildId = useSessionFlowStore(state => state.ageSession?.childId ?? null);
  const selectedTrainingAssignmentId = useSessionFlowStore(
    state => state.ageSession?.trainingAssignmentId ?? null,
  );
  const trainingSessionId = useSessionFlowStore(state => state.trainingFlow?.trainingSessionId ?? null);
  const trainingCompletedAt = useSessionFlowStore(state => state.trainingFlow?.completedAt ?? null);

  useEffect(() => {
    let isCancelled = false;

    const validateActiveSession = async () => {
      if (nextRoute === NEXT_ROUTE) {
        return;
      }

      if (!selectedChildId || !trainingSessionId || trainingCompletedAt) {
        return;
      }

      try {
        const result = await reconcileActiveTrainingSession({
          childId: selectedChildId,
          expectedTrainingAssignmentId: selectedTrainingAssignmentId,
          expectedTrainingSessionId: trainingSessionId,
        });

        if (isCancelled) {
          return;
        }

        if (result.status === 'missing') {
          router.replace('/session');
          return;
        }

        if (result.status === 'replaced') {
          router.replace('/main');
        }
      } catch (error) {
        console.warn('[student-app] failed to validate face-check training session', error);

        if (!isCancelled) {
          router.replace('/session');
        }
      }
    };

    void validateActiveSession();

    return () => {
      isCancelled = true;
    };
  }, [
    nextRoute,
    selectedChildId,
    selectedTrainingAssignmentId,
    trainingCompletedAt,
    trainingSessionId,
  ]);

  useEffect(() => {
    void preloadMainPageAssets();
  }, []);

  useEffect(() => {
    if (
      !hasCameraPermission ||
      !isFaceRecognitionViewReady ||
      isEnteringMainPage ||
      isRecognized
    ) {
      stopPrimaryAudio();
      stopPromptAudio();
      return;
    }

    playPrimaryAudio(faceCheckIntroAudio, 'face check intro audio', () => {
      setIsIntroAudioComplete(true);
    });

    return () => {
      stopPrimaryAudio();
      stopPromptAudio();
    };
  }, [
    hasCameraPermission,
    isEnteringMainPage,
    isFaceRecognitionViewReady,
    isRecognized,
    playPrimaryAudio,
    stopPrimaryAudio,
    stopPromptAudio,
  ]);

  useEffect(() => {
    if (!isRecognized || hasPlayedSuccessAudioRef.current) {
      return;
    }

    hasPlayedSuccessAudioRef.current = true;
    stopPromptAudio();
    playPrimaryAudio(faceCheckSuccessAudio, 'face check success audio');
  }, [isRecognized, playPrimaryAudio, stopPromptAudio]);

  useEffect(() => {
    if (
      !hasCameraPermission ||
      !isFaceRecognitionViewReady ||
      !isIntroAudioComplete ||
      isRecognized ||
      isEnteringMainPage
    ) {
      return;
    }

    const shouldGuideFace =
      !faceGuide.facePresent || shouldPlayMissingFaceAudio(cameraStatusText);

    if (!shouldGuideFace || promptAudioCleanupRef.current) {
      return;
    }

    const now = Date.now();
    if (now - lastPromptAudioAtRef.current < FACE_GUIDE_AUDIO_REPEAT_MS) {
      return;
    }

    lastPromptAudioAtRef.current = now;
    const { cleanup } = playAudioSourceWithCompletion(faceCheckMissingAudio, {
      onComplete: () => {
        promptAudioCleanupRef.current = null;
      },
      warnLabel: 'face check missing face audio',
    });
    promptAudioCleanupRef.current = cleanup;
  }, [
    cameraStatusText,
    faceGuide.facePresent,
    hasCameraPermission,
    isEnteringMainPage,
    isFaceRecognitionViewReady,
    isIntroAudioComplete,
    isRecognized,
  ]);

  const handleConfirm = useCallback(async () => {
    if (isEnteringMainPage) {
      return;
    }

    setIsEnteringMainPage(true);
    if (!isRecognized) {
      completeFaceRecognition();
    }

    if (nextRoute !== NEXT_ROUTE && selectedChildId && trainingSessionId && !trainingCompletedAt) {
      try {
        const result = await reconcileActiveTrainingSession({
          childId: selectedChildId,
          expectedTrainingAssignmentId: selectedTrainingAssignmentId,
          expectedTrainingSessionId: trainingSessionId,
        });

        if (result.status === 'missing') {
          router.replace('/session');
          return;
        }

        if (result.status === 'replaced') {
          router.replace('/main');
          return;
        }
      } catch (error) {
        console.warn('[student-app] failed to validate face-check training session before navigation', error);
        router.replace('/session');
        return;
      }
    }

    if (nextRoute === NEXT_ROUTE) {
      await preloadMainPageAssets();
    } else {
      await preloadTrainingGameRouteAssets(String(nextRoute));
    }
    router.replace(nextRoute);
  }, [
    completeFaceRecognition,
    isEnteringMainPage,
    isRecognized,
    nextRoute,
    selectedChildId,
    selectedTrainingAssignmentId,
    trainingCompletedAt,
    trainingSessionId,
  ]);
  const handleRotatePreview = useCallback(() => {
    setPreviewRotationDegrees((currentDegrees) => {
      switch (currentDegrees) {
        case 0:
          return 270;
        case 90:
          return 0;
        case 180:
          return 90;
        case 270:
          return 180;
      }
    });
  }, []);

  const displayRotationDegrees = previewRotationDegrees === 0 ? 0 : 360 - previewRotationDegrees;
  const guideLayout = useMemo(() => {
    const size = faceGuide.size;
    const width = size * 2.15;
    const height = size * 1.52;
    const guideOvalWidth = size * 1.08;
    const guideOvalHeight = size * 1.22;
    const circleLeft = (width - guideOvalWidth) / 2;
    const circleTop = -size * 0.04;

    return {
      circle: {
        height: guideOvalHeight,
        left: circleLeft,
        top: circleTop,
        width: guideOvalWidth,
      },
      guide: {
        height,
        left: '50%',
        opacity: faceGuide.facePresent ? 1 : 0.72,
        top: '48%',
        transform: [
          { translateX: -width / 2 },
          { translateY: -size / 2 },
        ],
        width,
      },
      leftEar: {
        height: size * 0.82,
        left: -size * 0.02,
        top: size * 0.16,
        width: size * 0.82,
      },
      nose: {
        height: size * 0.74,
        left: circleLeft + guideOvalWidth / 2 - size * 0.37 + 25,
        top: circleTop + guideOvalHeight / 2 - size * 0.37 + 85,
        width: size * 0.74,
      },
      rightEar: {
        height: size * 0.82,
        right: -size * 0.02,
        top: size * 0.16,
        width: size * 0.82,
      },
    };
  }, [faceGuide.facePresent, faceGuide.size]);
  const timerScale = Math.max(0.18, 1 - faceGuide.progress * 0.82);
  const remainingSeconds = isRecognized ? 0 : faceGuide.remainingSeconds;

  return (
    <View style={styles.screen}>
      <View style={styles.stage}>
        <View style={styles.cameraPreview}>
          <MediaPipeCameraPreview
            isRecognized={isRecognized}
            onFaceGuideChange={setFaceGuide}
            onPermissionStateChange={handleCameraPermissionStateChange}
            onPreviewReady={handleCameraPreviewReady}
            onRecognized={recognizeFace}
            onStatusTextChange={setCameraStatusText}
            previewRotationDegrees={previewRotationDegrees}
            showStatus={false}
          />
        </View>

        <View
          style={[
            styles.overlay,
            !shouldShowFaceRecognitionOverlay && styles.overlayHidden,
          ]}
          pointerEvents={shouldShowFaceRecognitionOverlay ? 'box-none' : 'none'}
        >
          <Pressable
            accessibilityLabel="카메라 화면 90도 회전"
            accessibilityRole="button"
            onPress={handleRotatePreview}
            style={({ pressed }) => [
              styles.rotateButton,
              pressed && styles.rotateButtonPressed,
            ]}
          >
            <Feather color="#ffffff" name="rotate-ccw" size={25} />
            <Text style={styles.rotateButtonText}>회전 {displayRotationDegrees}°</Text>
          </Pressable>

          {SHOW_FACE_SKIP_BUTTON ? (
            <Pressable
              accessibilityLabel="Skip face check"
              accessibilityRole="button"
              disabled={isEnteringMainPage}
              onPress={handleConfirm}
              style={({ pressed }) => [
                styles.skipButton,
                pressed && !isEnteringMainPage && styles.skipButtonPressed,
              ]}
            >
              <Text style={styles.skipButtonText}>Skip</Text>
            </Pressable>
          ) : null}

          <View style={styles.starLeft}>
            <Text style={styles.starText}>★</Text>
          </View>
          <View style={styles.starRight}>
            <Text style={styles.starText}>★</Text>
          </View>

          <View style={styles.timerBadge}>
            <View
              style={[
                styles.timerProgress,
                {
                  transform: [{ scale: timerScale }],
                },
              ]}
            />
            <View style={styles.timerRing}>
              <Text style={styles.timerText}>{remainingSeconds}초</Text>
            </View>
          </View>

          <View
            style={[
              styles.faceGuide,
              guideLayout.guide as ViewStyle,
              !isFaceRecognitionViewReady && styles.faceGuideHidden,
            ]}
          >
            <Image
              accessibilityIgnoresInvertColors
              cachePolicy="memory-disk"
              contentFit="contain"
              onError={() => handleFaceGuideImageLoaded('right-ear')}
              onLoad={() => handleFaceGuideImageLoaded('right-ear')}
              priority="high"
              source={rightEarImage}
              style={[styles.leftEar, guideLayout.leftEar]}
              transition={0}
            />
            <Image
              accessibilityIgnoresInvertColors
              cachePolicy="memory-disk"
              contentFit="contain"
              onError={() => handleFaceGuideImageLoaded('left-ear')}
              onLoad={() => handleFaceGuideImageLoaded('left-ear')}
              priority="high"
              source={leftEarImage}
              style={[styles.rightEar, guideLayout.rightEar]}
              transition={0}
            />
            <View style={[styles.faceCircle, guideLayout.circle]} />
            <Image
              accessibilityIgnoresInvertColors
              cachePolicy="memory-disk"
              contentFit="contain"
              onError={() => handleFaceGuideImageLoaded('nose')}
              onLoad={() => handleFaceGuideImageLoaded('nose')}
              priority="high"
              source={noseImage}
              style={[styles.trunkGuide, guideLayout.nose]}
              transition={0}
            />
          </View>

          <View style={styles.statusHintBox}>
            <Text style={styles.statusHintText}>
              {isRecognized ? '얼굴 인식이 완료됐어요!' : cameraStatusText}
            </Text>
          </View>

          <View style={styles.promptBox}>
            <Text style={styles.promptText}>
              {isRecognized ? '얼굴 인식이 완료됐어요!' : '얼굴을 화면에 맞춰주세요!'}
            </Text>
          </View>

        </View>
        {shouldShowLoadingOverlay ? (
          <>
            <View style={styles.loadingBlocker} />
            <AssetLoadingOverlay />
          </>
        ) : null}

        <Modal animationType="fade" transparent visible={isRecognized}>
          <View style={styles.modalBackdrop}>
            <View style={styles.completeModal}>
              <Text style={styles.modalTitle}>잘했어요!</Text>
              <Text style={styles.modalDescription}>게임하러 갈까요?</Text>
              <Pressable
                accessibilityRole="button"
                disabled={isEnteringMainPage}
                onPress={handleConfirm}
                style={({ pressed }) => [
                  styles.modalButton,
                  pressed && !isEnteringMainPage && styles.modalButtonPressed,
                ]}
              >
                <Text style={styles.modalButtonText}>시작하기</Text>
              </Pressable>
            </View>
          </View>
        </Modal>
      </View>
    </View>
  );
}

function toFaceCheckReturnRoute(returnTo: string | undefined): Href {
  if (returnTo?.startsWith(GAME_ROUTE_PREFIX)) {
    return returnTo as Href;
  }

  return NEXT_ROUTE;
}

function shouldPlayMissingFaceAudio(statusText: string) {
  return (
    statusText.includes('보이지') ||
    statusText.includes('가까이') ||
    statusText.includes('가운데') ||
    statusText.includes('정지') ||
    statusText.includes('정면')
  );
}
