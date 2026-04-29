import type {
  AttentionFeatureVector,
  AttentionScore,
  AttentionState,
} from './types';

const round = (value: number): number => Math.round(value * 1000) / 1000;

export const scoreAttention = (
  features: AttentionFeatureVector,
): AttentionScore => {
  if (!features.hasFace) {
    return {
      timestampMs: features.timestampMs,
      score: 0,
      confidence: 0,
      state: 'AWAY',
      reasons: ['No face detected'],
    };
  }

  const score =
    features.faceCentered * 0.18 +
    features.eyeOpen * 0.18 +
    features.gazeForward * 0.34 +
    features.headStable * 0.18 +
    features.motionStable * 0.12;
  const confidence = features.faceConfidence;
  const state: AttentionState =
    confidence < 0.45
      ? 'WANDERING'
      : features.eyeOpen < 0.3
        ? 'DROWSY'
        : score >= 0.68
          ? 'FOCUSED'
          : 'WANDERING';

  const reasons = [
    features.gazeForward < 0.5 ? 'Gaze away' : undefined,
    features.eyeOpen < 0.35 ? 'Eyes likely closed' : undefined,
    features.faceCentered < 0.45 ? 'Face off center' : undefined,
    features.headStable < 0.45 ? 'Head pose unstable' : undefined,
  ].filter((reason): reason is string => Boolean(reason));

  return {
    timestampMs: features.timestampMs,
    score: round(score),
    confidence: round(confidence),
    state,
    reasons,
  };
};
