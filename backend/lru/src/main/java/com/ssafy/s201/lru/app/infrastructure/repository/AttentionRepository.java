package com.ssafy.s201.lru.app.infrastructure.repository;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.ssafy.s201.lru.app.presentation.dto.AttentionBatchRequest;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

@Repository
public class AttentionRepository {

    private static final ObjectMapper JSON_MAPPER = new ObjectMapper();
    private static final Logger LOGGER = LoggerFactory.getLogger(AttentionRepository.class);

    private final NamedParameterJdbcTemplate jdbcTemplate;

    public AttentionRepository(NamedParameterJdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @Transactional
    public SaveResult saveBatch(String trainingSessionId, AttentionBatchRequest request) {
        int savedWindows = saveWindows(trainingSessionId, safeList(request.windows()));
        int savedSummaries = saveSummaries(trainingSessionId, safeList(request.summaries()));
        int savedSamples = saveSamplesSafely(trainingSessionId, safeList(request.samples()));

        return new SaveResult(savedSamples, savedWindows, savedSummaries);
    }

    private int saveSamplesSafely(String trainingSessionId, List<Map<String, Object>> samples) {
        try {
            return saveSamples(trainingSessionId, samples);
        } catch (RuntimeException exception) {
            LOGGER.warn(
                    "failed to save attention samples; windows and summaries were saved. trainingSessionId={}, sampleCount={}",
                    trainingSessionId,
                    samples.size(),
                    exception
            );
            return 0;
        }
    }

    private int saveSamples(String trainingSessionId, List<Map<String, Object>> samples) {
        if (samples.isEmpty()) {
            return 0;
        }

        String sql = """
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
                VALUES (
                    :trainingSessionId, :sessionGameId, :problemResultId, :childId,
                    :domainId, :gameId, CAST(:sampledAt AS timestamp),
                    :timestampMs, :attentionState, :runtimeStatus, :displayStatus,
                    :inferenceSource, :facePresent, :faceCount, :selectedFaceArea,
                    :faceCenteredScore, :confidence, :landmarksCount, :avgEar,
                    :smoothedEar, :baselineEar, :earRatio, :gazeDeviation,
                    :gazeCenterScore, :gazeCentered, :headYaw, :headPitch, :headRoll,
                    :headDeltaYaw, :headDeltaPitch, :headDeltaRoll, :headAway,
                    :headStableScore, :brightnessMean, :brightnessStd, :frameMotion,
                    :blurScore, :opticalFlowMean, :opticalFlowStd,
                    :landmarkJitterScore, :occlusionScore, :inputQualityScore,
                    :eyeOpenScore, :motionStableScore, :engagementScore,
                    CAST(:reasonCodes AS jsonb), CAST(:extraPayload AS jsonb),
                    :scoringVersion, :modelVersion, CAST(:createdAt AS timestamp)
                )
                """;

        List<Map<String, Object>> expandedSamples = expandSamplesByProblemResult(trainingSessionId, samples);
        Map<String, Integer> problemResultIdCache = new HashMap<>();
        MapSqlParameterSource[] batchParameters = expandedSamples.stream()
                .map(sample -> sampleParameters(trainingSessionId, sample, problemResultIdCache))
                .toArray(MapSqlParameterSource[]::new);
        int[] updatedRows = jdbcTemplate.batchUpdate(sql, batchParameters);

        int saved = 0;
        for (int updatedRowCount : updatedRows) {
            saved += updatedRowCount;
        }
        return saved;
    }

    private int saveWindows(String trainingSessionId, List<Map<String, Object>> windows) {
        String sql = """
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
                VALUES (
                    :trainingSessionId, :sessionGameId, :problemResultId, :childId,
                    :domainId, :gameId, CAST(:windowStartedAt AS timestamp),
                    CAST(:windowEndedAt AS timestamp), :windowMs,
                    :avgEar, :smoothedEar, :baselineEar, :earRatio,
                    :avgGazeDeviation, :gazeCenterRatio, :faceDetectedRatio,
                    :lowEarDurationMs, :headPoseAwayDurationMs,
                    :avgInputQualityScore, :avgBlurScore, :avgOpticalFlowMean,
                    :avgLandmarkJitterScore, :avgBrightnessMean, :avgBrightnessStd,
                    :avgOcclusionScore, :sampleCount,
                    :eyeOpenScore, :gazeCenterScore, :facePresentScore,
                    :engagementScore, :attentionState, :scoringVersion, :modelVersion,
                    CAST(:createdAt AS timestamp)
                )
                """;

        int saved = 0;
        Map<String, Integer> problemResultIdCache = new HashMap<>();
        for (Map<String, Object> window : expandWindowsByProblemResult(trainingSessionId, windows)) {
            jdbcTemplate.update(sql, windowParameters(trainingSessionId, window, problemResultIdCache));
            saved += 1;
        }
        return saved;
    }

    private int saveSummaries(String trainingSessionId, List<Map<String, Object>> summaries) {
        String sql = """
                INSERT INTO public.training_session_attention_summaries (
                    training_session_id, session_game_id, problem_result_id, child_id,
                    domain_id, game_id, scope_type, avg_engagement_score,
                    focused_ratio, wandering_ratio, drowsy_ratio, away_ratio,
                    avg_eye_open_score, avg_gaze_center_score, avg_face_present_score,
                    max_away_duration_ms, total_away_duration_ms,
                    calibration_ear, calibration_gaze_dev, created_at, updated_at
                )
                VALUES (
                    :trainingSessionId, :sessionGameId, :problemResultId, :childId,
                    :domainId, :gameId, :scopeType, :avgEngagementScore,
                    :focusedRatio, :wanderingRatio, :drowsyRatio, :awayRatio,
                    :avgEyeOpenScore, :avgGazeCenterScore, :avgFacePresentScore,
                    :maxAwayDurationMs, :totalAwayDurationMs,
                    :calibrationEar, :calibrationGazeDev,
                    CAST(:createdAt AS timestamp), CAST(:createdAt AS timestamp)
                )
                """;

        int saved = 0;
        Map<String, Integer> problemResultIdCache = new HashMap<>();
        for (Map<String, Object> summary : summaries) {
            jdbcTemplate.update(sql, summaryParameters(trainingSessionId, summary, problemResultIdCache));
            saved += 1;
        }
        return saved;
    }

    private MapSqlParameterSource windowParameters(
            String trainingSessionId,
            Map<String, Object> window,
            Map<String, Integer> problemResultIdCache
    ) {
        return baseParameters(trainingSessionId, window, problemResultIdCache)
                .addValue("domainId", integer(window, "domain_id"))
                .addValue("gameId", integer(window, "game_id"))
                .addValue("windowStartedAt", text(window, "window_started_at"))
                .addValue("windowEndedAt", text(window, "window_ended_at"))
                .addValue("windowMs", integer(window, "window_ms"))
                .addValue("avgEar", decimal(window, "avg_ear"))
                .addValue("smoothedEar", decimal(window, "smoothed_ear"))
                .addValue("baselineEar", decimal(window, "baseline_ear"))
                .addValue("earRatio", decimal(window, "ear_ratio"))
                .addValue("avgGazeDeviation", decimal(window, "avg_gaze_deviation"))
                .addValue("gazeCenterRatio", decimal(window, "gaze_center_ratio"))
                .addValue("faceDetectedRatio", decimal(window, "face_detected_ratio"))
                .addValue("lowEarDurationMs", integer(window, "low_ear_duration_ms"))
                .addValue("headPoseAwayDurationMs", integer(window, "head_pose_away_duration_ms"))
                .addValue("avgInputQualityScore", decimal(window, "avg_input_quality_score"))
                .addValue("avgBlurScore", decimal(window, "avg_blur_score"))
                .addValue("avgOpticalFlowMean", decimal(window, "avg_optical_flow_mean"))
                .addValue("avgLandmarkJitterScore", decimal(window, "avg_landmark_jitter_score"))
                .addValue("avgBrightnessMean", decimal(window, "avg_brightness_mean"))
                .addValue("avgBrightnessStd", decimal(window, "avg_brightness_std"))
                .addValue("avgOcclusionScore", decimal(window, "avg_occlusion_score"))
                .addValue("sampleCount", integer(window, "sample_count"))
                .addValue("eyeOpenScore", decimal(window, "eye_open_score"))
                .addValue("gazeCenterScore", decimal(window, "gaze_center_score"))
                .addValue("facePresentScore", decimal(window, "face_present_score"))
                .addValue("engagementScore", integer(window, "engagement_score"))
                .addValue("attentionState", text(window, "attention_state"))
                .addValue("scoringVersion", text(window, "scoring_version"))
                .addValue("modelVersion", text(window, "model_version"))
                .addValue("createdAt", text(window, "created_at"));
    }

    private MapSqlParameterSource sampleParameters(
            String trainingSessionId,
            Map<String, Object> sample,
            Map<String, Integer> problemResultIdCache
    ) {
        return baseParameters(trainingSessionId, sample, problemResultIdCache)
                .addValue("domainId", integer(sample, "domain_id"))
                .addValue("gameId", integer(sample, "game_id"))
                .addValue("sampledAt", text(sample, "sampled_at"))
                .addValue("timestampMs", longNumber(sample, "timestamp_ms"))
                .addValue("attentionState", text(sample, "attention_state"))
                .addValue("runtimeStatus", text(sample, "runtime_status"))
                .addValue("displayStatus", text(sample, "display_status"))
                .addValue("inferenceSource", text(sample, "inference_source"))
                .addValue("facePresent", bool(sample, "face_present"))
                .addValue("faceCount", integer(sample, "face_count"))
                .addValue("selectedFaceArea", decimal(sample, "selected_face_area"))
                .addValue("faceCenteredScore", decimal(sample, "face_centered_score"))
                .addValue("confidence", decimal(sample, "confidence"))
                .addValue("landmarksCount", integer(sample, "landmarks_count"))
                .addValue("avgEar", decimal(sample, "avg_ear"))
                .addValue("smoothedEar", decimal(sample, "smoothed_ear"))
                .addValue("baselineEar", decimal(sample, "baseline_ear"))
                .addValue("earRatio", decimal(sample, "ear_ratio"))
                .addValue("gazeDeviation", decimal(sample, "gaze_deviation"))
                .addValue("gazeCenterScore", decimal(sample, "gaze_center_score"))
                .addValue("gazeCentered", bool(sample, "gaze_centered"))
                .addValue("headYaw", decimal(sample, "head_yaw"))
                .addValue("headPitch", decimal(sample, "head_pitch"))
                .addValue("headRoll", decimal(sample, "head_roll"))
                .addValue("headDeltaYaw", decimal(sample, "head_delta_yaw"))
                .addValue("headDeltaPitch", decimal(sample, "head_delta_pitch"))
                .addValue("headDeltaRoll", decimal(sample, "head_delta_roll"))
                .addValue("headAway", bool(sample, "head_away"))
                .addValue("headStableScore", decimal(sample, "head_stable_score"))
                .addValue("brightnessMean", decimal(sample, "brightness_mean"))
                .addValue("brightnessStd", decimal(sample, "brightness_std"))
                .addValue("frameMotion", decimal(sample, "frame_motion"))
                .addValue("blurScore", decimal(sample, "blur_score"))
                .addValue("opticalFlowMean", decimal(sample, "optical_flow_mean"))
                .addValue("opticalFlowStd", decimal(sample, "optical_flow_std"))
                .addValue("landmarkJitterScore", decimal(sample, "landmark_jitter_score"))
                .addValue("occlusionScore", decimal(sample, "occlusion_score"))
                .addValue("inputQualityScore", decimal(sample, "input_quality_score"))
                .addValue("eyeOpenScore", decimal(sample, "eye_open_score"))
                .addValue("motionStableScore", decimal(sample, "motion_stable_score"))
                .addValue("engagementScore", integer(sample, "engagement_score"))
                .addValue("reasonCodes", jsonText(sample, "reason_codes"))
                .addValue("extraPayload", jsonText(sample, "extra_payload"))
                .addValue("scoringVersion", text(sample, "scoring_version"))
                .addValue("modelVersion", text(sample, "model_version"))
                .addValue("createdAt", text(sample, "created_at"));
    }

    private MapSqlParameterSource summaryParameters(
            String trainingSessionId,
            Map<String, Object> summary,
            Map<String, Integer> problemResultIdCache
    ) {
        return baseParameters(trainingSessionId, summary, problemResultIdCache)
                .addValue("domainId", integer(summary, "domain_id"))
                .addValue("gameId", integer(summary, "game_id"))
                .addValue("scopeType", text(summary, "scope_type"))
                .addValue("avgEngagementScore", decimal(summary, "avg_engagement_score"))
                .addValue("focusedRatio", decimal(summary, "focused_ratio"))
                .addValue("wanderingRatio", decimal(summary, "wandering_ratio"))
                .addValue("drowsyRatio", decimal(summary, "drowsy_ratio"))
                .addValue("awayRatio", decimal(summary, "away_ratio"))
                .addValue("avgEyeOpenScore", decimal(summary, "avg_eye_open_score"))
                .addValue("avgGazeCenterScore", decimal(summary, "avg_gaze_center_score"))
                .addValue("avgFacePresentScore", decimal(summary, "avg_face_present_score"))
                .addValue("maxAwayDurationMs", integer(summary, "max_away_duration_ms"))
                .addValue("totalAwayDurationMs", integer(summary, "total_away_duration_ms"))
                .addValue("calibrationEar", decimal(summary, "calibration_ear"))
                .addValue("calibrationGazeDev", decimal(summary, "calibration_gaze_dev"))
                .addValue("createdAt", text(summary, "created_at"));
    }

    private MapSqlParameterSource baseParameters(
            String trainingSessionId,
            Map<String, Object> payload,
            Map<String, Integer> problemResultIdCache
    ) {
        return new MapSqlParameterSource()
                .addValue("trainingSessionId", integer(trainingSessionId))
                .addValue("sessionGameId", integer(payload, "session_game_id"))
                .addValue("problemResultId", resolveProblemResultId(trainingSessionId, payload, problemResultIdCache))
                .addValue("childId", integer(payload, "child_id"));
    }

    private Integer resolveProblemResultId(
            String trainingSessionId,
            Map<String, Object> payload,
            Map<String, Integer> problemResultIdCache
    ) {
        Integer explicitProblemResultId = integer(payload, "problem_result_id");
        if (explicitProblemResultId != null) {
            return explicitProblemResultId;
        }

        Integer resultOrderNo = integer(payload, "result_order_no");
        Integer sessionGameId = integer(payload, "session_game_id");
        if (resultOrderNo == null || sessionGameId == null) {
            return null;
        }

        String cacheKey = sessionGameId + ":" + resultOrderNo;
        if (problemResultIdCache.containsKey(cacheKey)) {
            return problemResultIdCache.get(cacheKey);
        }

        String sql = """
                SELECT problem_result_id
                FROM public.training_session_problem_results
                WHERE training_session_id = :trainingSessionId
                  AND session_game_id = :sessionGameId
                  AND order_no = :resultOrderNo
                ORDER BY
                    CASE WHEN result_type = 'TRIAL' THEN 0 ELSE 1 END,
                    created_at DESC,
                    problem_result_id DESC
                LIMIT 1
                """;

        List<Integer> ids = jdbcTemplate.query(
                sql,
                new MapSqlParameterSource()
                        .addValue("trainingSessionId", integer(trainingSessionId))
                        .addValue("sessionGameId", sessionGameId)
                        .addValue("resultOrderNo", resultOrderNo),
                (rs, rowNum) -> rs.getInt("problem_result_id")
        );
        Integer problemResultId = ids.stream().findFirst().orElse(null);
        problemResultIdCache.put(cacheKey, problemResultId);
        return problemResultId;
    }

    private List<Map<String, Object>> expandWindowsByProblemResult(
            String trainingSessionId,
            List<Map<String, Object>> windows
    ) {
        return windows.stream()
                .flatMap(window -> {
                    if (integer(window, "problem_result_id") != null || integer(window, "result_order_no") != null) {
                        return List.of(window).stream();
                    }
                    return attachProblemResultIds(
                            window,
                            findProblemResultIdsForWindow(
                                    trainingSessionId,
                                    integer(window, "session_game_id"),
                                    text(window, "window_started_at"),
                                    text(window, "window_ended_at")
                            )
                    ).stream();
                })
                .toList();
    }

    private List<Map<String, Object>> expandSamplesByProblemResult(
            String trainingSessionId,
            List<Map<String, Object>> samples
    ) {
        return samples.stream()
                .flatMap(sample -> {
                    if (integer(sample, "problem_result_id") != null || integer(sample, "result_order_no") != null) {
                        return List.of(sample).stream();
                    }
                    return attachProblemResultIds(
                            sample,
                            findProblemResultIdsForSample(
                                    trainingSessionId,
                                    integer(sample, "session_game_id"),
                                    text(sample, "sampled_at")
                            )
                    ).stream();
                })
                .toList();
    }

    private List<Map<String, Object>> attachProblemResultIds(
            Map<String, Object> payload,
            List<Integer> problemResultIds
    ) {
        if (integer(payload, "problem_result_id") != null || problemResultIds.isEmpty()) {
            return List.of(payload);
        }

        return problemResultIds.stream()
                .map(problemResultId -> {
                    Map<String, Object> copy = new HashMap<>(payload);
                    copy.put("problem_result_id", problemResultId);
                    return copy;
                })
                .toList();
    }

    private List<Integer> findProblemResultIdsForWindow(
            String trainingSessionId,
            Integer sessionGameId,
            String windowStartedAt,
            String windowEndedAt
    ) {
        if (windowStartedAt == null || windowEndedAt == null) {
            return List.of();
        }

        String sql = """
                SELECT problem_result_id
                FROM public.training_session_problem_results
                WHERE training_session_id = :trainingSessionId
                  AND (:sessionGameId IS NULL OR session_game_id = :sessionGameId)
                  AND started_at < CAST(:windowEndedAt AS timestamp)
                  AND submitted_at > CAST(:windowStartedAt AS timestamp)
                ORDER BY started_at ASC, problem_result_id ASC
                """;

        return jdbcTemplate.query(
                sql,
                new MapSqlParameterSource()
                        .addValue("trainingSessionId", integer(trainingSessionId))
                        .addValue("sessionGameId", sessionGameId)
                        .addValue("windowStartedAt", windowStartedAt)
                        .addValue("windowEndedAt", windowEndedAt),
                (rs, rowNum) -> rs.getInt("problem_result_id")
        );
    }

    private List<Integer> findProblemResultIdsForSample(
            String trainingSessionId,
            Integer sessionGameId,
            String sampledAt
    ) {
        if (sampledAt == null) {
            return List.of();
        }

        String sql = """
                SELECT problem_result_id
                FROM public.training_session_problem_results
                WHERE training_session_id = :trainingSessionId
                  AND (:sessionGameId IS NULL OR session_game_id = :sessionGameId)
                  AND started_at < CAST(:sampledAt AS timestamp) + INTERVAL '500 milliseconds'
                  AND submitted_at > CAST(:sampledAt AS timestamp)
                ORDER BY started_at ASC, problem_result_id ASC
                """;

        return jdbcTemplate.query(
                sql,
                new MapSqlParameterSource()
                        .addValue("trainingSessionId", integer(trainingSessionId))
                        .addValue("sessionGameId", sessionGameId)
                        .addValue("sampledAt", sampledAt),
                (rs, rowNum) -> rs.getInt("problem_result_id")
        );
    }

    private List<Map<String, Object>> safeList(List<Map<String, Object>> payloads) {
        return payloads == null
                ? List.of()
                : payloads.stream().filter(Objects::nonNull).toList();
    }

    private String text(Map<String, Object> payload, String key) {
        Object value = payload.get(key);
        return value == null ? null : String.valueOf(value);
    }

    private Integer integer(Map<String, Object> payload, String key) {
        return integer(payload.get(key));
    }

    private Integer integer(String value) {
        return integer((Object) value);
    }

    private Integer integer(Object value) {
        if (value instanceof Number number) {
            return number.intValue();
        }
        if (value instanceof String text && !text.isBlank()) {
            return Integer.valueOf(text);
        }
        return null;
    }

    private Long longNumber(Map<String, Object> payload, String key) {
        Object value = payload.get(key);
        if (value instanceof Number number) {
            return number.longValue();
        }
        if (value instanceof String text && !text.isBlank()) {
            return Long.valueOf(text);
        }
        return null;
    }

    private Double decimal(Map<String, Object> payload, String key) {
        Object value = payload.get(key);
        if (value instanceof Number number) {
            return number.doubleValue();
        }
        if (value instanceof String text && !text.isBlank()) {
            return Double.valueOf(text);
        }
        return null;
    }

    private Boolean bool(Map<String, Object> payload, String key) {
        Object value = payload.get(key);
        if (value instanceof Boolean bool) {
            return bool;
        }
        if (value instanceof Number number) {
            return number.intValue() != 0;
        }
        if (value instanceof String text && !text.isBlank()) {
            return Boolean.valueOf(text);
        }
        return null;
    }

    private String jsonText(Map<String, Object> payload, String key) {
        Object value = payload.get(key);
        if (value == null) {
            return null;
        }
        if (value instanceof String text) {
            return text;
        }
        try {
            return JSON_MAPPER.writeValueAsString(value);
        } catch (JsonProcessingException exception) {
            throw new IllegalArgumentException("Invalid JSON payload field: " + key, exception);
        }
    }

    public record SaveResult(int savedSamples, int savedWindows, int savedSummaries) {
    }
}
