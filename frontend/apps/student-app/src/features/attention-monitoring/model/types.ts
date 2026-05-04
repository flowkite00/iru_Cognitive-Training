export type ChildId = string;
export type SessionId = string;

export type ConcentrationLevel = 'low' | 'medium' | 'high';

export type ConcentrationScore = {
  childId: ChildId;
  confidence?: number;
  level?: ConcentrationLevel;
  measuredAt: string;
  modelVersion?: string;
  sessionId: SessionId;
  value: number;
};

export type AttentionState = 'FOCUSED' | 'WANDERING' | 'DROWSY' | 'AWAY';

export type AttentionDisplayStatus =
  | 'focused'
  | 'distracted'
  | 'moving'
  | 'no_face'
  | 'too_far'
  | 'waiting'
  | 'error';

export type AttentionSummaryScope = 'SESSION' | 'GAME' | 'PROBLEM';

export type AttentionReviewReasonCode =
  | 'TOO_FAST_RESPONSE'
  | 'LOW_ACCURACY_DROP'
  | 'HIGH_AWAY_RATIO'
  | 'SUSTAINED_DROWSY'
  | 'SUSTAINED_WANDERING'
  | 'LOW_FACE_DETECTION'
  | 'CAMERA_UNAVAILABLE'
  | 'MODEL_UNAVAILABLE';

export type AttentionFrameReasonCode =
  | AttentionReviewReasonCode
  | 'NO_FACE'
  | 'LOW_EAR'
  | 'GAZE_AWAY'
  | 'HEAD_AWAY'
  | 'LOW_CONFIDENCE';

export type NormalizedLandmark = {
  x: number;
  y: number;
  z?: number;
};

export type HeadPose = {
  pitch?: number;
  yaw?: number;
  roll?: number;
};

export type HeadDelta = {
  pitch: number | null;
  yaw: number | null;
  roll: number | null;
};

export type FrameQualityMetrics = {
  blurScore?: number;
  brightnessMean?: number;
  brightnessStd?: number;
  opticalFlowMean?: number;
  opticalFlowStd?: number;
  landmarkJitterScore?: number;
  occlusionScore?: number;
};

export type MediaPipePluginStatus =
  | 'initializing'
  | 'ok'
  | 'disabled'
  | 'native-unavailable'
  | 'model-unavailable'
  | 'no-image'
  | 'error';

export type MediaPipeFace = {
  index?: number;
  landmarks: NormalizedLandmark[];
  blendshapes: Record<string, number>;
  facialTransformationMatrix: number[];
};

export type MediaPipeFaceResult = {
  status?: MediaPipePluginStatus;
  error?: string;
  timestampMs: number;
  inputTimestampMs?: number;
  accepted?: boolean;
  frameWidth?: number;
  frameHeight?: number;
  faceCount: number;
  facePresent: boolean;
  confidence: number;
  faces: MediaPipeFace[];
  landmarks: NormalizedLandmark[];
  landmarksCount: number;
  blendshapes: Record<string, number>;
  facialTransformationMatrix?: number[];
  pluginStatus: MediaPipePluginStatus;
  headEulerAngles?: HeadPose;
  frameQuality?: FrameQualityMetrics;
  boundingBox?: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
};

export type AttentionFeatureVector = {
  timestampMs: number;
  hasFace: boolean;
  faceConfidence: number;
  faceCentered: number;
  eyeOpen: number;
  gazeForward: number;
  headStable: number;
  motionStable: number;
};

export type AttentionScore = {
  timestampMs: number;
  score: number;
  confidence: number;
  state: AttentionState;
  reasons: string[];
};

export type AttentionFrameSample = {
  timestampMs: number;
  facePresent: boolean;
  faceCount: number;
  confidence: number;
  selectedFaceArea: number;
  frameWidth: number;
  frameHeight: number;
  landmarksCount: number;
  leftEAR: number | null;
  rightEAR: number | null;
  avgEAR: number | null;
  smoothedEAR: number | null;
  baselineEAR: number | null;
  earRatio: number | null;
  lowEAR: boolean;
  gazeDeviation: number | null;
  gazeCentered: boolean;
  gazeCenterScore: number;
  inputQualityScore: number;
  faceCenteredScore: number;
  faceDetectedScore: number;
  eyeOpenScore: number;
  headPose: HeadPose;
  headDelta: HeadDelta;
  headAway: boolean;
  headStableScore: number;
  motionStableScore: number;
  blurScore: number | null;
  brightnessMean: number | null;
  brightnessStd: number | null;
  opticalFlowMean: number | null;
  opticalFlowStd: number | null;
  landmarkJitterScore: number | null;
  occlusionScore: number | null;
  engagementScore: number;
  attentionState: AttentionState;
  reasonCodes: AttentionFrameReasonCode[];
  pluginStatus: MediaPipePluginStatus;
  error?: string;
  blendshapes: Record<string, number>;
};

export type AttentionWindowContext = {
  trainingSessionId: string;
  sessionGameId?: string | null;
  problemResultId?: string | null;
  childId: string;
  domainId?: string | null;
  gameId?: string | null;
  difficultyLevel?: number | null;
};

export type AttentionWindowPayload = {
  training_session_id: string;
  session_game_id: string | null;
  problem_result_id: string | null;
  child_id: string;
  domain_id: string | null;
  game_id: string | null;
  difficulty_level: number | null;
  window_started_at: string;
  window_ended_at: string;
  window_ms: number;
  sample_count: number;
  avg_ear: number | null;
  smoothed_ear: number | null;
  baseline_ear: number | null;
  ear_ratio: number | null;
  avg_gaze_deviation: number | null;
  gaze_center_ratio: number;
  face_detected_ratio: number;
  low_ear_duration_ms: number;
  head_pose_away_duration_ms: number;
  avg_input_quality_score: number;
  avg_blur_score: number | null;
  avg_optical_flow_mean: number | null;
  avg_landmark_jitter_score: number | null;
  avg_brightness_mean: number | null;
  avg_brightness_std: number | null;
  avg_occlusion_score: number | null;
  eye_open_score: number;
  gaze_center_score: number;
  face_present_score: number;
  engagement_score: number;
  attention_state: AttentionState;
  reason_codes: AttentionFrameReasonCode[];
  scoring_version: string;
  model_version: string;
  created_at: string;
};

export type AttentionSamplePayload = {
  training_session_id: string;
  session_game_id: string | null;
  problem_result_id: string | null;
  child_id: string;
  domain_id: string | null;
  game_id: string | null;
  difficulty_level: number | null;
  sampled_at: string;
  timestamp_ms: number;
  attention_state: AttentionState;
  runtime_status: string | null;
  display_status: AttentionDisplayStatus | null;
  inference_source: string | null;
  face_present: boolean;
  face_count: number;
  selected_face_area: number;
  face_centered_score: number;
  confidence: number;
  landmarks_count: number;
  avg_ear: number | null;
  smoothed_ear: number | null;
  baseline_ear: number | null;
  ear_ratio: number | null;
  gaze_deviation: number | null;
  gaze_center_score: number;
  gaze_centered: boolean;
  head_yaw: number | null;
  head_pitch: number | null;
  head_roll: number | null;
  head_delta_yaw: number | null;
  head_delta_pitch: number | null;
  head_delta_roll: number | null;
  head_away: boolean;
  head_stable_score: number;
  brightness_mean: number | null;
  brightness_std: number | null;
  frame_motion: number | null;
  blur_score: number | null;
  optical_flow_mean: number | null;
  optical_flow_std: number | null;
  landmark_jitter_score: number | null;
  occlusion_score: number | null;
  input_quality_score: number;
  eye_open_score: number;
  motion_stable_score: number;
  engagement_score: number;
  reason_codes: AttentionFrameReasonCode[];
  extra_payload: Record<string, unknown>;
  scoring_version: string;
  model_version: string;
  created_at: string;
};

export type AttentionSummaryPayload = {
  training_session_id: string;
  session_game_id: string | null;
  problem_result_id: string | null;
  child_id: string;
  domain_id: string | null;
  game_id: string | null;
  difficulty_level: number | null;
  scope_type: AttentionSummaryScope;
  scope_id: string | null;
  window_count: number;
  avg_engagement_score: number;
  focused_ratio: number;
  wandering_ratio: number;
  drowsy_ratio: number;
  away_ratio: number;
  avg_eye_open_score: number;
  avg_gaze_center_score: number;
  avg_face_present_score: number;
  max_away_duration_ms: number;
  total_away_duration_ms: number;
  calibration_ear: number | null;
  calibration_gaze_dev: number | null;
  reason_codes: AttentionReviewReasonCode[];
  scoring_version: string;
  model_version: string;
  created_at: string;
};

export type ProblemAttentionPayload = {
  problem_result_id: string;
  eye_tracker_focus_score: number | null;
  camera_engagement_score: number | null;
  attention_state: AttentionState | null;
  gaze_center_ratio: number | null;
  face_detected_ratio: number | null;
  low_ear_flag: boolean;
  head_away_flag: boolean;
  camera_attention_payload: string;
};

export type TrainingSessionAttentionPatchPayload = {
  training_session_id: string;
  camera_engagement_score: number | null;
  task_attention_score: number | null;
  final_attention_score: number | null;
  attention_class: ConcentrationLevel | null;
  attention_confidence: number;
  attention_reason_codes: AttentionReviewReasonCode[];
  attention_model_version: string;
};

export type TrainingSessionGameAttentionPayload = {
  session_game_id: string;
  camera_engagement_score: number | null;
  attention_state: AttentionState | null;
  focused_ratio: number | null;
  wandering_ratio: number | null;
  drowsy_ratio: number | null;
  away_ratio: number | null;
  camera_attention_payload: string;
};

export type AttentionReviewQueuePayload = {
  training_session_id: string;
  child_id: string;
  reason_code: AttentionReviewReasonCode;
  severity: 'low' | 'medium' | 'high';
  source_table: string;
  source_id: string | null;
  evidence_payload: string;
  created_at: string;
};
