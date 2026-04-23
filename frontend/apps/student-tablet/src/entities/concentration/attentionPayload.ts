import {
  ATTENTION_MODEL_VERSION,
  createAttentionSummaryPayload,
} from './attentionWindow';
import type {
  AttentionReviewQueuePayload,
  AttentionReviewReasonCode,
  AttentionSummaryPayload,
  AttentionWindowContext,
  AttentionWindowPayload,
  ConcentrationLevel,
  ProblemAttentionPayload,
  TrainingSessionAttentionPatchPayload,
  TrainingSessionGameAttentionPayload,
} from './types';

const clamp = (value: number, min: number, max: number): number =>
  Math.max(min, Math.min(max, value));

const attentionClassFromScore = (
  score: number | null,
): ConcentrationLevel | null => {
  if (score == null) {
    return null;
  }

  if (score >= 75) {
    return 'high';
  }
  if (score >= 45) {
    return 'medium';
  }
  return 'low';
};

const dominantState = (windows: AttentionWindowPayload[]) => {
  if (windows.length === 0) {
    return null;
  }

  const counts = windows.reduce(
    (acc, window) => ({
      ...acc,
      [window.attention_state]: acc[window.attention_state] + 1,
    }),
    { FOCUSED: 0, WANDERING: 0, DROWSY: 0, AWAY: 0 },
  );

  return (Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] ??
    null) as AttentionWindowPayload['attention_state'] | null;
};

const average = (values: number[]): number | null =>
  values.length === 0
    ? null
    : Math.round(values.reduce((sum, value) => sum + value, 0) / values.length);

export const createProblemAttentionPayload = (
  problemResultId: string,
  windows: AttentionWindowPayload[],
): ProblemAttentionPayload => {
  const summary = {
    windows: windows.map(window => ({
      window_started_at: window.window_started_at,
      window_ended_at: window.window_ended_at,
      engagement_score: window.engagement_score,
      attention_state: window.attention_state,
      reason_codes: window.reason_codes,
    })),
    reason_codes: Array.from(new Set(windows.flatMap(window => window.reason_codes))),
  };

  return {
    problem_result_id: problemResultId,
    eye_tracker_focus_score: null,
    camera_engagement_score: average(windows.map(window => window.engagement_score)),
    attention_state: dominantState(windows),
    gaze_center_ratio:
      windows.length === 0
        ? null
        : windows.reduce((sum, window) => sum + window.gaze_center_ratio, 0) /
          windows.length,
    face_detected_ratio:
      windows.length === 0
        ? null
        : windows.reduce((sum, window) => sum + window.face_detected_ratio, 0) /
          windows.length,
    low_ear_flag: windows.some(window => window.low_ear_duration_ms > 0),
    head_away_flag: windows.some(window => window.head_pose_away_duration_ms > 0),
    camera_attention_payload: JSON.stringify(summary),
  };
};

export const createTrainingSessionGameAttentionPayload = (
  sessionGameId: string,
  windows: AttentionWindowPayload[],
): TrainingSessionGameAttentionPayload => ({
  session_game_id: sessionGameId,
  camera_engagement_score: average(windows.map(window => window.engagement_score)),
  attention_state: dominantState(windows),
  focused_ratio:
    windows.length === 0
      ? null
      : windows.filter(window => window.attention_state === 'FOCUSED').length /
        windows.length,
  wandering_ratio:
    windows.length === 0
      ? null
      : windows.filter(window => window.attention_state === 'WANDERING').length /
        windows.length,
  drowsy_ratio:
    windows.length === 0
      ? null
      : windows.filter(window => window.attention_state === 'DROWSY').length /
        windows.length,
  away_ratio:
    windows.length === 0
      ? null
      : windows.filter(window => window.attention_state === 'AWAY').length /
        windows.length,
  camera_attention_payload: JSON.stringify({
    window_count: windows.length,
    reason_codes: Array.from(new Set(windows.flatMap(window => window.reason_codes))),
  }),
});

export const createTrainingSessionAttentionPatchPayload = ({
  context,
  windows,
  taskAttentionScore,
}: {
  context: AttentionWindowContext;
  windows: AttentionWindowPayload[];
  taskAttentionScore?: number | null;
}): TrainingSessionAttentionPatchPayload => {
  const cameraEngagementScore = average(windows.map(window => window.engagement_score));
  const finalAttentionScore =
    cameraEngagementScore == null
      ? null
      : taskAttentionScore == null
        ? cameraEngagementScore
        : Math.round(cameraEngagementScore * 0.5 + taskAttentionScore * 0.5);
  const reasonCodes = Array.from(
    new Set(
      windows.flatMap(window =>
        window.reason_codes.filter(
          (code): code is AttentionReviewReasonCode =>
            code === 'HIGH_AWAY_RATIO' ||
            code === 'SUSTAINED_DROWSY' ||
            code === 'SUSTAINED_WANDERING' ||
            code === 'LOW_FACE_DETECTION' ||
            code === 'MODEL_UNAVAILABLE' ||
            code === 'CAMERA_UNAVAILABLE',
        ),
      ),
    ),
  );

  return {
    training_session_id: context.trainingSessionId,
    camera_engagement_score: cameraEngagementScore,
    task_attention_score: taskAttentionScore ?? null,
    final_attention_score: finalAttentionScore,
    attention_class: attentionClassFromScore(finalAttentionScore),
    attention_confidence:
      windows.length === 0
        ? 0
        : clamp(
            windows.reduce((sum, window) => sum + window.face_detected_ratio, 0) /
              windows.length,
            0,
            1,
          ),
    attention_reason_codes: reasonCodes,
    attention_model_version: ATTENTION_MODEL_VERSION,
  };
};

export const createAttentionReviewQueuePayloads = ({
  context,
  summary,
}: {
  context: AttentionWindowContext;
  summary: AttentionSummaryPayload;
}): AttentionReviewQueuePayload[] =>
  summary.reason_codes.map(reasonCode => ({
    training_session_id: context.trainingSessionId,
    child_id: context.childId,
    reason_code: reasonCode,
    severity:
      reasonCode === 'MODEL_UNAVAILABLE' || reasonCode === 'CAMERA_UNAVAILABLE'
        ? 'high'
        : reasonCode === 'LOW_FACE_DETECTION' || reasonCode === 'SUSTAINED_DROWSY'
          ? 'medium'
          : 'low',
    source_table: 'training_session_attention_summaries',
    source_id: summary.scope_id,
    evidence_payload: JSON.stringify(summary),
    created_at: new Date().toISOString(),
  }));

export const createScopedSummary = createAttentionSummaryPayload;
