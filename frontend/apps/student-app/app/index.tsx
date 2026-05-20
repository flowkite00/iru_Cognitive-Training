import { Redirect } from 'expo-router';
import type { Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { PermissionsAndroid, Platform } from 'react-native';
import { Camera } from 'react-native-vision-camera';

import { PrivacyConsentScreen } from '@/src/features/session-flow';
import { getActiveTrainingSession } from '@/src/features/session-flow/api';
import { flushPendingAttentionUploads } from '@/src/features/session-flow/model/attentionUploadQueue';
import { isSerialCodeExecutionModeMatched } from '@/src/features/session-flow/model/serialCode';
import {
  clearLearningSessionSelection,
  clearSessionFlow,
  enqueueStoredAttentionUploadPayload,
  hasPlayableBackendSessionGames,
  PRIVACY_CONSENT_VERSION,
  saveLearningSessionSelection,
  useSessionFlowStore,
} from '@/src/features/session-flow/model/store';

const AGE_ENTRY_ROUTE = '/age' as Href;
const MAIN_ROUTE = '/main' as Href;
const POST_LOGIN_ROUTE = '/reward' as Href;

export default function HomeScreen() {
  const hasActiveConsent = useSessionFlowStore(
    state => state.privacyConsent?.version === PRIVACY_CONSENT_VERSION,
  );
  const [permissionState, setPermissionState] = useState<'checking' | 'granted' | 'missing'>(
    'checking',
  );

  useEffect(() => {
    if (!hasActiveConsent) {
      return undefined;
    }

    let isCancelled = false;

    const checkPermissions = async () => {
      const hasPermissions = await hasRequiredStartupPermissions();

      if (!isCancelled) {
        setPermissionState(hasPermissions ? 'granted' : 'missing');
      }
    };

    void checkPermissions();

    return () => {
      isCancelled = true;
    };
  }, [hasActiveConsent]);

  if (!hasActiveConsent) {
    return <PrivacyConsentScreen />;
  }

  if (hasActiveConsent && permissionState === 'checking') {
    return null;
  }

  if (hasActiveConsent && permissionState === 'granted') {
    return <StartupRecoveryScreen />;
  }

  return <PrivacyConsentScreen />;
}

async function hasRequiredStartupPermissions() {
  if (Platform.OS === 'web') {
    return true;
  }

  const cameraStatus = await Camera.getCameraPermissionStatus();
  const hasCameraPermission = cameraStatus === 'granted';
  const hasMicrophonePermission = Platform.OS !== 'android'
    ? true
    : await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO);

  return hasCameraPermission && hasMicrophonePermission;
}

function StartupRecoveryScreen() {
  const [nextRoute, setNextRoute] = useState<Href | null>(null);
  const ageSession = useSessionFlowStore(state => state.ageSession);
  const localTrainingFlow = useSessionFlowStore(state => state.trainingFlow);
  const childId = ageSession?.childId ?? null;
  const executionMode = ageSession?.executionMode ?? null;
  const serialCode = ageSession?.serialCode ?? null;

  useEffect(() => {
    if (nextRoute != null) {
      return undefined;
    }

    let isCancelled = false;

    const recoverSession = async () => {
      enqueueStoredAttentionUploadPayload(null);
      void flushPendingAttentionUploads();

      const goTo = (route: Href) => {
        if (!isCancelled) {
          setNextRoute(route);
        }
      };

      if (
        ageSession &&
        !isSerialCodeExecutionModeMatched({
          executionMode,
          serialCode,
        })
      ) {
        clearSessionFlow();
        goTo(AGE_ENTRY_ROUTE);
        return;
      }

      if (!ageSession || !childId) {
        if (localTrainingFlow) {
          clearLearningSessionSelection();
        }
        goTo(AGE_ENTRY_ROUTE);
        return;
      }

      try {
        const activeSession = await getActiveTrainingSession(childId);

        if (isCancelled) {
          return;
        }

        if (
          activeSession != null &&
          activeSession.trainingAssignmentId === ageSession.trainingAssignmentId &&
          hasPlayableBackendSessionGames(activeSession)
        ) {
          saveLearningSessionSelection('A', activeSession);
          goTo(MAIN_ROUTE);
          return;
        }

        if (localTrainingFlow) {
          clearLearningSessionSelection();
        }

        goTo(activeSession ? AGE_ENTRY_ROUTE : POST_LOGIN_ROUTE);
      } catch (error) {
        console.warn('[student-app] failed to recover active training session on startup', error);

        if (localTrainingFlow) {
          goTo(MAIN_ROUTE);
          return;
        }

        goTo(POST_LOGIN_ROUTE);
      }
    };

    void recoverSession();

    return () => {
      isCancelled = true;
    };
  }, [
    ageSession,
    childId,
    executionMode,
    localTrainingFlow,
    nextRoute,
    serialCode,
  ]);

  if (nextRoute == null) {
    return null;
  }

  return <Redirect href={nextRoute} />;
}
