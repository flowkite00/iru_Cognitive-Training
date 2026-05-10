BEGIN;

CREATE TABLE IF NOT EXISTS public.experiment_backup_generated_problem_results AS
SELECT *
FROM public.training_session_problem_results
WHERE false;

CREATE TABLE IF NOT EXISTS public.experiment_backup_attention_windows AS
SELECT *
FROM public.training_session_attention_windows
WHERE false;

CREATE TABLE IF NOT EXISTS public.experiment_backup_attention_samples AS
SELECT *
FROM public.training_session_attention_samples
WHERE false;

INSERT INTO public.experiment_backup_generated_problem_results
SELECT pr.*
FROM public.training_session_problem_results pr
WHERE pr.game_id IN (1, 2, 4, 5, 6)
  AND pr.result_type <> 'SPLIT_SOURCE'
  AND jsonb_typeof(pr.result_payload -> 'trials') = 'array'
  AND NOT EXISTS (
      SELECT 1
      FROM public.experiment_backup_generated_problem_results backup
      WHERE backup.problem_result_id = pr.problem_result_id
  );

WITH source_trials AS (
    SELECT
        pr.*,
        trial.value AS trial_payload,
        COALESCE(NULLIF(trial.value ->> 'orderNo', '')::int, trial.ordinality::int) AS trial_order
    FROM public.training_session_problem_results pr
    CROSS JOIN LATERAL jsonb_array_elements(pr.result_payload -> 'trials')
        WITH ORDINALITY AS trial(value, ordinality)
    WHERE pr.game_id IN (1, 2, 4, 5, 6)
      AND pr.result_type <> 'SPLIT_SOURCE'
      AND jsonb_typeof(pr.result_payload -> 'trials') = 'array'
      AND NULLIF(trial.value ->> 'orderStartedAt', '') IS NOT NULL
      AND NULLIF(trial.value ->> 'orderSubmittedAt', '') IS NOT NULL
),
expanded_trials AS (
    SELECT
        source_trials.*,
        presented.presented_payload AS matched_presented_payload
    FROM source_trials
    LEFT JOIN LATERAL (
        SELECT presented_trial.value -> 'presentedPayload' AS presented_payload
        FROM jsonb_array_elements(
            CASE
                WHEN jsonb_typeof(source_trials.presented_payload -> 'trials') = 'array'
                    THEN source_trials.presented_payload -> 'trials'
                ELSE '[]'::jsonb
            END
        ) WITH ORDINALITY AS presented_trial(value, ordinality)
        WHERE COALESCE(
            NULLIF(presented_trial.value ->> 'orderNo', '')::int,
            presented_trial.ordinality::int
        ) = source_trials.trial_order
        LIMIT 1
    ) presented ON true
)
INSERT INTO public.training_session_problem_results (
    training_session_id,
    session_game_id,
    game_id,
    problem_id,
    result_type,
    order_no,
    presented_payload,
    selected_answer,
    is_correct,
    started_at,
    submitted_at,
    duration_ms,
    answer_change_count,
    result_payload,
    created_at
)
SELECT
    training_session_id,
    session_game_id,
    game_id,
    problem_id,
    COALESCE(NULLIF(trial_payload ->> 'resultType', ''), 'TRIAL') AS result_type,
    trial_order AS order_no,
    COALESCE(trial_payload -> 'presentedPayload', matched_presented_payload, '{}'::jsonb) AS presented_payload,
    NULLIF(trial_payload ->> 'selectedAnswer', '') AS selected_answer,
    CASE WHEN LOWER(trial_payload ->> 'isCorrect') = 'true' THEN 1 ELSE 0 END AS is_correct,
    CAST(NULLIF(trial_payload ->> 'orderStartedAt', '') AS timestamp) AS started_at,
    CAST(NULLIF(trial_payload ->> 'orderSubmittedAt', '') AS timestamp) AS submitted_at,
    NULLIF(trial_payload ->> 'durationMs', '')::int AS duration_ms,
    COALESCE(NULLIF(trial_payload ->> 'answerChangeCount', '')::int, 0) AS answer_change_count,
    (
        CASE
            WHEN jsonb_typeof(trial_payload -> 'resultPayload') = 'object'
                THEN trial_payload -> 'resultPayload'
            ELSE '{}'::jsonb
        END
        || jsonb_build_object(
            '_migration',
            jsonb_build_object(
                'splitFromProblemResultId',
                problem_result_id,
                'splitSourceResultType',
                result_type
            ),
            'trial',
            trial_payload
        )
    ) AS result_payload,
    created_at
FROM expanded_trials source
WHERE NOT EXISTS (
    SELECT 1
    FROM public.training_session_problem_results existing
    WHERE existing.result_payload -> '_migration' ->> 'splitFromProblemResultId' = source.problem_result_id::text
      AND existing.order_no = source.trial_order
);

UPDATE public.training_session_problem_results pr
SET result_type = 'SPLIT_SOURCE'
WHERE pr.game_id IN (1, 2, 4, 5, 6)
  AND pr.result_type <> 'SPLIT_SOURCE'
  AND jsonb_typeof(pr.result_payload -> 'trials') = 'array';

INSERT INTO public.experiment_backup_attention_windows
SELECT w.*
FROM public.training_session_attention_windows w
WHERE w.problem_result_id IS NULL
  AND EXISTS (
      SELECT 1
      FROM public.training_session_problem_results pr
      WHERE pr.training_session_id = w.training_session_id
        AND (w.session_game_id IS NULL OR pr.session_game_id = w.session_game_id)
        AND pr.result_type <> 'SPLIT_SOURCE'
        AND pr.started_at < w.window_ended_at
        AND pr.submitted_at > w.window_started_at
  )
  AND NOT EXISTS (
      SELECT 1
      FROM public.experiment_backup_attention_windows backup
      WHERE backup.training_session_id = w.training_session_id
        AND backup.session_game_id IS NOT DISTINCT FROM w.session_game_id
        AND backup.window_started_at = w.window_started_at
        AND backup.window_ended_at = w.window_ended_at
  );

INSERT INTO public.training_session_attention_windows (
    training_session_id, session_game_id, problem_result_id, child_id,
    domain_id, game_id, window_started_at, window_ended_at, window_ms,
    avg_ear, smoothed_ear, baseline_ear, ear_ratio,
    avg_gaze_deviation, gaze_center_ratio, face_detected_ratio,
    low_ear_duration_ms, head_pose_away_duration_ms,
    avg_input_quality_score, avg_blur_score, avg_optical_flow_mean,
    avg_landmark_jitter_score, avg_brightness_mean, avg_brightness_std,
    avg_occlusion_score, sample_count,
    eye_open_score, gaze_center_score, face_present_score,
    engagement_score, attention_state, scoring_version, model_version,
    created_at
)
SELECT
    w.training_session_id, w.session_game_id, pr.problem_result_id, w.child_id,
    w.domain_id, w.game_id, w.window_started_at, w.window_ended_at, w.window_ms,
    w.avg_ear, w.smoothed_ear, w.baseline_ear, w.ear_ratio,
    w.avg_gaze_deviation, w.gaze_center_ratio, w.face_detected_ratio,
    w.low_ear_duration_ms, w.head_pose_away_duration_ms,
    w.avg_input_quality_score, w.avg_blur_score, w.avg_optical_flow_mean,
    w.avg_landmark_jitter_score, w.avg_brightness_mean, w.avg_brightness_std,
    w.avg_occlusion_score, w.sample_count,
    w.eye_open_score, w.gaze_center_score, w.face_present_score,
    w.engagement_score, w.attention_state, w.scoring_version, w.model_version,
    w.created_at
FROM public.training_session_attention_windows w
INNER JOIN public.training_session_problem_results pr
    ON pr.training_session_id = w.training_session_id
   AND (w.session_game_id IS NULL OR pr.session_game_id = w.session_game_id)
   AND pr.result_type <> 'SPLIT_SOURCE'
   AND pr.started_at < w.window_ended_at
   AND pr.submitted_at > w.window_started_at
WHERE w.problem_result_id IS NULL
  AND NOT EXISTS (
      SELECT 1
      FROM public.training_session_attention_windows existing
      WHERE existing.training_session_id = w.training_session_id
        AND existing.session_game_id IS NOT DISTINCT FROM w.session_game_id
        AND existing.problem_result_id = pr.problem_result_id
        AND existing.window_started_at = w.window_started_at
        AND existing.window_ended_at = w.window_ended_at
  );

DELETE FROM public.training_session_attention_windows w
WHERE w.problem_result_id IS NULL
  AND EXISTS (
      SELECT 1
      FROM public.training_session_problem_results pr
      WHERE pr.training_session_id = w.training_session_id
        AND (w.session_game_id IS NULL OR pr.session_game_id = w.session_game_id)
        AND pr.result_type <> 'SPLIT_SOURCE'
        AND pr.started_at < w.window_ended_at
        AND pr.submitted_at > w.window_started_at
  );

INSERT INTO public.experiment_backup_attention_samples
SELECT s.*
FROM public.training_session_attention_samples s
WHERE s.problem_result_id IS NULL
  AND EXISTS (
      SELECT 1
      FROM public.training_session_problem_results pr
      WHERE pr.training_session_id = s.training_session_id
        AND (s.session_game_id IS NULL OR pr.session_game_id = s.session_game_id)
        AND pr.result_type <> 'SPLIT_SOURCE'
        AND pr.started_at < s.sampled_at + INTERVAL '500 milliseconds'
        AND pr.submitted_at > s.sampled_at
  )
  AND NOT EXISTS (
      SELECT 1
      FROM public.experiment_backup_attention_samples backup
      WHERE backup.training_session_id = s.training_session_id
        AND backup.session_game_id IS NOT DISTINCT FROM s.session_game_id
        AND backup.sampled_at = s.sampled_at
        AND backup.timestamp_ms IS NOT DISTINCT FROM s.timestamp_ms
  );

INSERT INTO public.training_session_attention_samples (
    training_session_id, session_game_id, problem_result_id, child_id,
    domain_id, game_id, sampled_at, timestamp_ms,
    attention_state, runtime_status, display_status, inference_source,
    face_present, face_count, selected_face_area, face_centered_score,
    confidence, landmarks_count, avg_ear, smoothed_ear, baseline_ear,
    ear_ratio, gaze_deviation, gaze_center_score, gaze_centered,
    head_yaw, head_pitch, head_roll, head_delta_yaw, head_delta_pitch,
    head_delta_roll, head_away, head_stable_score, brightness_mean,
    brightness_std, frame_motion, blur_score, optical_flow_mean,
    optical_flow_std, landmark_jitter_score, occlusion_score,
    input_quality_score, eye_open_score, motion_stable_score,
    engagement_score, reason_codes, extra_payload, scoring_version,
    model_version, created_at
)
SELECT
    s.training_session_id, s.session_game_id, pr.problem_result_id, s.child_id,
    s.domain_id, s.game_id, s.sampled_at, s.timestamp_ms,
    s.attention_state, s.runtime_status, s.display_status, s.inference_source,
    s.face_present, s.face_count, s.selected_face_area, s.face_centered_score,
    s.confidence, s.landmarks_count, s.avg_ear, s.smoothed_ear, s.baseline_ear,
    s.ear_ratio, s.gaze_deviation, s.gaze_center_score, s.gaze_centered,
    s.head_yaw, s.head_pitch, s.head_roll, s.head_delta_yaw, s.head_delta_pitch,
    s.head_delta_roll, s.head_away, s.head_stable_score, s.brightness_mean,
    s.brightness_std, s.frame_motion, s.blur_score, s.optical_flow_mean,
    s.optical_flow_std, s.landmark_jitter_score, s.occlusion_score,
    s.input_quality_score, s.eye_open_score, s.motion_stable_score,
    s.engagement_score, s.reason_codes, s.extra_payload, s.scoring_version,
    s.model_version, s.created_at
FROM public.training_session_attention_samples s
INNER JOIN public.training_session_problem_results pr
    ON pr.training_session_id = s.training_session_id
   AND (s.session_game_id IS NULL OR pr.session_game_id = s.session_game_id)
   AND pr.result_type <> 'SPLIT_SOURCE'
   AND pr.started_at < s.sampled_at + INTERVAL '500 milliseconds'
   AND pr.submitted_at > s.sampled_at
WHERE s.problem_result_id IS NULL
  AND NOT EXISTS (
      SELECT 1
      FROM public.training_session_attention_samples existing
      WHERE existing.training_session_id = s.training_session_id
        AND existing.session_game_id IS NOT DISTINCT FROM s.session_game_id
        AND existing.problem_result_id = pr.problem_result_id
        AND existing.sampled_at = s.sampled_at
        AND existing.timestamp_ms IS NOT DISTINCT FROM s.timestamp_ms
  );

DELETE FROM public.training_session_attention_samples s
WHERE s.problem_result_id IS NULL
  AND EXISTS (
      SELECT 1
      FROM public.training_session_problem_results pr
      WHERE pr.training_session_id = s.training_session_id
        AND (s.session_game_id IS NULL OR pr.session_game_id = s.session_game_id)
        AND pr.result_type <> 'SPLIT_SOURCE'
        AND pr.started_at < s.sampled_at + INTERVAL '500 milliseconds'
        AND pr.submitted_at > s.sampled_at
  );

COMMIT;
